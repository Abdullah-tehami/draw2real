"""
Draw2Real — application backend.

Auth, model library, file storage. No GPU, no heavy deps.

Runs in two places without changing the code:
  * on the laptop  — data sits next to this file, exactly as before
  * on the RunPod pod — set DRAW2REAL_DATA=/workspace/appdata and the
    database, the library files and the JWT secret all live on the volume,
    so they survive a pod stop, restart or migration.

    python app.py          ->  http://0.0.0.0:8001
"""
import os
import sqlite3
import secrets
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Optional

import bcrypt
import jwt
import httpx
import uvicorn
from fastapi import FastAPI, Depends, HTTPException, UploadFile, File, Form, Header
from fastapi.responses import FileResponse, JSONResponse
from fastapi.middleware.cors import CORSMiddleware

# ------------------------------------------------------------------
# paths
#
# DATA is where everything that must survive lives.  Unset, it is the
# folder holding this file, which is the laptop behaviour.  On the pod
# start.sh sets DRAW2REAL_DATA=/workspace/appdata — the network volume —
# because anything on container disk is wiped when the pod stops.
# ------------------------------------------------------------------
ROOT = Path(__file__).parent
DATA = Path(os.environ.get("DRAW2REAL_DATA", ROOT))
DATA.mkdir(parents=True, exist_ok=True)

DB_PATH = DATA / "draw2real.db"
STORAGE = DATA / "storage"
MODELS_D = STORAGE / "models"      # <uuid>.glb
THUMBS_D = STORAGE / "thumbs"      # <uuid>.png
SOURCE_D = STORAGE / "sources"     # <uuid>.png  (the reference image)

for d in (MODELS_D, THUMBS_D, SOURCE_D):
    d.mkdir(parents=True, exist_ok=True)

CATEGORIES = ["Characters", "Animals", "Weapons", "Objects"]

# When set, every import is fetched from this address instead of the one the
# browser sends.  On the pod that is http://localhost:8000 — the inference
# server is in the same container, so the GLB never leaves the machine
# instead of going out to the public proxy and back in again.
GPU_URL_OVERRIDE = os.environ.get("GPU_URL", "").strip()

# 8001 on the laptop.  On RunPod it has to be something else: their own nginx
# is already bound to 8001 inside the container (pid 88, started before
# anything of ours), so uvicorn cannot have it and exits.  start.sh passes
# APP_PORT=3000 there.
APP_PORT = int(os.environ.get("APP_PORT", "8001"))

# JWT secret persisted to disk, otherwise every restart logs everyone out
SECRET_FILE = DATA / ".jwt_secret"
if not SECRET_FILE.exists():
    SECRET_FILE.write_text(secrets.token_hex(32))
JWT_SECRET = SECRET_FILE.read_text().strip()
JWT_ALGO = "HS256"
TOKEN_DAYS = 7

# ------------------------------------------------------------------
# database
# ------------------------------------------------------------------
SCHEMA = """
CREATE TABLE IF NOT EXISTS users (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    username      TEXT    NOT NULL UNIQUE,
    email         TEXT    NOT NULL UNIQUE,
    password_hash TEXT    NOT NULL,          -- bcrypt, never plaintext
    created_at    TEXT    NOT NULL
);

CREATE TABLE IF NOT EXISTS models (
    id            TEXT    PRIMARY KEY,       -- uuid, also the filename stem
    user_id       INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name          TEXT    NOT NULL,
    description   TEXT    DEFAULT '',
    category      TEXT    NOT NULL,
    mode          TEXT    NOT NULL,          -- image | sketch | prompt
    prompt        TEXT    DEFAULT '',

    glb_path      TEXT    NOT NULL,
    thumb_path    TEXT,
    source_path   TEXT,

    faces         INTEGER DEFAULT 0,
    verts         INTEGER DEFAULT 0,
    texture_size  TEXT    DEFAULT '',
    file_size     INTEGER DEFAULT 0,         -- bytes

    views         INTEGER DEFAULT 0,
    is_public     INTEGER DEFAULT 1,
    created_at    TEXT    NOT NULL
);

CREATE TABLE IF NOT EXISTS likes (
    user_id    INTEGER NOT NULL REFERENCES users(id)  ON DELETE CASCADE,
    model_id   TEXT    NOT NULL REFERENCES models(id) ON DELETE CASCADE,
    created_at TEXT    NOT NULL,
    PRIMARY KEY (user_id, model_id)
);

CREATE INDEX IF NOT EXISTS idx_models_category ON models(category);
CREATE INDEX IF NOT EXISTS idx_models_created  ON models(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_models_user     ON models(user_id);
"""


async def db():
    """
    One connection per request.

    Must be an *async* generator: a sync dependency is resolved in FastAPI's
    threadpool, so the connection would be created on a worker thread and then
    used on the event loop thread — which SQLite refuses.
    """
    conn = sqlite3.connect(DB_PATH, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    try:
        yield conn
        conn.commit()
    finally:
        conn.close()


def init_db():
    conn = sqlite3.connect(DB_PATH)
    conn.executescript(SCHEMA)
    conn.commit()
    conn.close()
    print(f"[db] ready at {DB_PATH}")


def now() -> str:
    return datetime.now(timezone.utc).isoformat()


# ------------------------------------------------------------------
# auth helpers
# ------------------------------------------------------------------
def hash_password(raw: str) -> str:
    return bcrypt.hashpw(raw.encode(), bcrypt.gensalt()).decode()


def verify_password(raw: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(raw.encode(), hashed.encode())
    except Exception:
        return False


def make_token(user_id: int) -> str:
    payload = {
        "sub": str(user_id),
        "exp": datetime.now(timezone.utc) + timedelta(days=TOKEN_DAYS),
        "iat": datetime.now(timezone.utc),
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGO)


def user_from_header(authorization: Optional[str], conn) -> Optional[sqlite3.Row]:
    """Decode 'Authorization: Bearer <token>'. Returns None if absent/invalid."""
    if not authorization or not authorization.lower().startswith("bearer "):
        return None
    token = authorization.split(" ", 1)[1].strip()
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGO])
    except jwt.PyJWTError:
        return None
    row = conn.execute("SELECT * FROM users WHERE id = ?",
                       (payload["sub"],)).fetchone()
    return row


def current_user(authorization: Optional[str] = Header(None), conn=Depends(db)):
    """Required auth."""
    user = user_from_header(authorization, conn)
    if not user:
        raise HTTPException(401, "Not authenticated")
    return user


def optional_user(authorization: Optional[str] = Header(None), conn=Depends(db)):
    """Auth if present, anonymous otherwise — used for browse endpoints."""
    return user_from_header(authorization, conn)


def public_user(row) -> dict:
    return {"id": row["id"], "username": row["username"], "email": row["email"]}


# ------------------------------------------------------------------
# app
# ------------------------------------------------------------------
app = FastAPI(title="Draw2Real App Backend")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], allow_credentials=True,
    allow_methods=["*"], allow_headers=["*"],
)

init_db()


# ---------------------------- auth --------------------------------
@app.post("/api/auth/register")
async def register(
    username: str = Form(...),
    email: str = Form(...),
    password: str = Form(...),
    conn=Depends(db),
):
    username, email = username.strip(), email.strip().lower()

    if len(username) < 3:
        raise HTTPException(400, "Username must be at least 3 characters")
    if "@" not in email or "." not in email:
        raise HTTPException(400, "Enter a valid email address")
    if len(password) < 8:
        raise HTTPException(400, "Password must be at least 8 characters")

    clash = conn.execute(
        "SELECT id FROM users WHERE username = ? OR email = ?", (
            username, email)
    ).fetchone()
    if clash:
        raise HTTPException(
            409, "That username or email is already registered")

    cur = conn.execute(
        "INSERT INTO users (username, email, password_hash, created_at) VALUES (?,?,?,?)",
        (username, email, hash_password(password), now()),
    )
    conn.commit()
    uid = cur.lastrowid
    row = conn.execute("SELECT * FROM users WHERE id = ?", (uid,)).fetchone()
    return {"token": make_token(uid), "user": public_user(row)}


@app.post("/api/auth/login")
async def login(
    identifier: str = Form(...),          # username OR email
    password: str = Form(...),
    conn=Depends(db),
):
    ident = identifier.strip()
    row = conn.execute(
        "SELECT * FROM users WHERE username = ? OR email = ?", (ident, ident.lower(
        ))
    ).fetchone()

    # same message either way — don't reveal which accounts exist
    if not row or not verify_password(password, row["password_hash"]):
        raise HTTPException(401, "Incorrect username or password")

    return {"token": make_token(row["id"]), "user": public_user(row)}


@app.get("/api/auth/me")
async def me(user=Depends(current_user)):
    return {"user": public_user(user)}


# --------------------------- models -------------------------------
def serialise(row, liked: bool = False) -> dict:
    return {
        "id": row["id"],
        "name": row["name"],
        "description": row["description"],
        "category": row["category"],
        "mode": row["mode"],
        "prompt": row["prompt"],
        "author": row["username"],
        "author_id": row["user_id"],
        "faces": row["faces"],
        "verts": row["verts"],
        "texture_size": row["texture_size"],
        "file_size": row["file_size"],
        "views": row["views"],
        "likes": row["like_count"],
        "liked": liked,
        "created_at": row["created_at"],
        "glb_url": f"/api/files/model/{row['id']}.glb",
        "thumb_url": f"/api/files/thumb/{row['id']}.png" if row["thumb_path"] else None,
        "source_url": f"/api/files/source/{row['id']}.png" if row["source_path"] else None,
    }


BASE_SELECT = """
SELECT m.*, u.username,
       (SELECT COUNT(*) FROM likes l WHERE l.model_id = m.id) AS like_count
FROM models m
JOIN users u ON u.id = m.user_id
"""


@app.get("/api/models")
async def list_models(
    category: Optional[str] = None,
    q: Optional[str] = None,
    author: Optional[str] = None,
    sort: str = "recent",                 # recent | popular | views
    limit: int = 50,
    offset: int = 0,
    conn=Depends(db),
    user=Depends(optional_user),
):
    where, params = ["m.is_public = 1"], []

    if category and category.lower() != "all":
        where.append("m.category = ?")
        params.append(category)

    if q:
        where.append(
            "(m.name LIKE ? OR m.description LIKE ? OR m.prompt LIKE ?)")
        params += [f"%{q}%"] * 3

    if author:
        where.append("u.username = ?")
        params.append(author)

    order = {
        "recent":  "m.created_at DESC",
        "popular": "like_count DESC, m.created_at DESC",
        "views":   "m.views DESC, m.created_at DESC",
    }.get(sort, "m.created_at DESC")

    sql = f"{BASE_SELECT} WHERE {' AND '.join(where)} ORDER BY {order} LIMIT ? OFFSET ?"
    rows = conn.execute(sql, params + [min(limit, 200), offset]).fetchall()

    liked_ids = set()
    if user and rows:
        marks = ",".join("?" * len(rows))
        liked_ids = {
            r["model_id"] for r in conn.execute(
                f"SELECT model_id FROM likes WHERE user_id = ? AND model_id IN ({marks})",
                [user["id"]] + [r["id"] for r in rows],
            ).fetchall()
        }

    total = conn.execute(
        f"SELECT COUNT(*) c FROM models m JOIN users u ON u.id = m.user_id "
        f"WHERE {' AND '.join(where)}", params
    ).fetchone()["c"]

    return {
        "total": total,
        "models": [serialise(r, r["id"] in liked_ids) for r in rows],
    }


@app.get("/api/categories")
async def categories(conn=Depends(db)):
    counts = {
        r["category"]: r["c"] for r in conn.execute(
            "SELECT category, COUNT(*) c FROM models WHERE is_public = 1 GROUP BY category"
        ).fetchall()
    }
    total = sum(counts.values())
    return {
        "categories": [{"name": "All", "count": total}] +
                      [{"name": c, "count": counts.get(
                          c, 0)} for c in CATEGORIES]
    }


@app.get("/api/models/{model_id}")
async def get_model(model_id: str, conn=Depends(db), user=Depends(optional_user)):
    row = conn.execute(f"{BASE_SELECT} WHERE m.id = ?", (model_id,)).fetchone()
    if not row:
        raise HTTPException(404, "Model not found")

    conn.execute(
        "UPDATE models SET views = views + 1 WHERE id = ?", (model_id,))
    conn.commit()

    liked = False
    if user:
        liked = conn.execute(
            "SELECT 1 FROM likes WHERE user_id = ? AND model_id = ?",
            (user["id"], model_id),
        ).fetchone() is not None

    data = serialise(row, liked)
    data["views"] = row["views"] + 1
    return data


@app.post("/api/models/import")
async def import_model(
    job_id: str = Form(...),
    gpu_url: str = Form(...),            # e.g. the ngrok / RunPod base URL
    name: str = Form(...),
    category: str = Form("Objects"),
    description: str = Form(""),
    mode: str = Form("image"),
    prompt: str = Form(""),
    faces: int = Form(0),
    verts: int = Form(0),
    texture_size: str = Form(""),
    thumbnail: Optional[UploadFile] = File(None),
    source_image: Optional[UploadFile] = File(None),
    conn=Depends(db),
    user=Depends(current_user),
):
    """
    Pull a finished GLB off the inference server and file it in the library.

    The app backend fetches it directly rather than having the browser
    round-trip the bytes, and rather than the GPU box pushing — the laptop
    isn't publicly reachable, but ngrok/RunPod is.
    """
    if category not in CATEGORIES:
        category = "Objects"

    model_id = str(uuid.uuid4())
    base = GPU_URL_OVERRIDE or gpu_url
    src = f"{base.rstrip('/')}/api/download/{job_id}"

    try:
        async with httpx.AsyncClient(timeout=120.0, follow_redirects=True) as client:
            resp = await client.get(src, headers={"ngrok-skip-browser-warning": "true"})
            resp.raise_for_status()
            blob = resp.content
    except Exception as e:
        raise HTTPException(
            502, f"Could not fetch the model from the inference server: {e}")

    if not blob or len(blob) < 1000:
        raise HTTPException(502, "The inference server returned an empty file")

    glb_path = MODELS_D / f"{model_id}.glb"
    glb_path.write_bytes(blob)

    thumb_name = None
    if thumbnail is not None:
        (THUMBS_D / f"{model_id}.png").write_bytes(await thumbnail.read())
        thumb_name = f"{model_id}.png"

    source_name = None
    if source_image is not None:
        (SOURCE_D / f"{model_id}.png").write_bytes(await source_image.read())
        source_name = f"{model_id}.png"

    # Store FILENAMES, not absolute paths.  An absolute path is only true on
    # the machine that wrote it, so a database copied from the laptop to the
    # pod would carry dead D:\ paths.  Every reader rebuilds the path from
    # MODELS_D / THUMBS_D / SOURCE_D instead.
    conn.execute(
        """INSERT INTO models
           (id, user_id, name, description, category, mode, prompt,
            glb_path, thumb_path, source_path,
            faces, verts, texture_size, file_size, created_at)
           VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
        (model_id, user["id"], name.strip(), description.strip(), category, mode, prompt,
         f"{model_id}.glb", thumb_name, source_name,
         faces, verts, texture_size, len(blob), now()),
    )
    conn.commit()

    row = conn.execute(f"{BASE_SELECT} WHERE m.id = ?", (model_id,)).fetchone()
    print(
        f"[import] {model_id}  {name}  {len(blob)/1e6:.1f} MB  by {user['username']}")
    return serialise(row)


@app.post("/api/models/{model_id}/like")
async def toggle_like(model_id: str, conn=Depends(db), user=Depends(current_user)):
    exists = conn.execute(
        "SELECT 1 FROM likes WHERE user_id = ? AND model_id = ?", (
            user["id"], model_id)
    ).fetchone()

    if exists:
        conn.execute("DELETE FROM likes WHERE user_id = ? AND model_id = ?",
                     (user["id"], model_id))
        liked = False
    else:
        conn.execute("INSERT INTO likes (user_id, model_id, created_at) VALUES (?,?,?)",
                     (user["id"], model_id, now()))
        liked = True
    conn.commit()

    count = conn.execute("SELECT COUNT(*) c FROM likes WHERE model_id = ?",
                         (model_id,)).fetchone()["c"]
    return {"liked": liked, "likes": count}


@app.delete("/api/models/{model_id}")
async def delete_model(model_id: str, conn=Depends(db), user=Depends(current_user)):
    row = conn.execute("SELECT * FROM models WHERE id = ?",
                       (model_id,)).fetchone()
    if not row:
        raise HTTPException(404, "Model not found")
    if row["user_id"] != user["id"]:
        raise HTTPException(403, "You can only delete your own models")

    # Rebuild each path from the folder and the id rather than trusting what
    # is in the row.  Rows written before this change hold an absolute path
    # from whichever machine created them, and unlinking that on a different
    # machine silently does nothing — leaving the file behind forever.
    for folder, ext in ((MODELS_D, ".glb"), (THUMBS_D, ".png"), (SOURCE_D, ".png")):
        (folder / f"{model_id}{ext}").unlink(missing_ok=True)

    conn.execute("DELETE FROM models WHERE id = ?", (model_id,))
    conn.commit()
    return {"deleted": model_id}


# ---------------------------- files -------------------------------
@app.get("/api/files/model/{filename}")
async def serve_model(filename: str):
    # .name blocks path traversal
    path = MODELS_D / Path(filename).name
    if not path.exists():
        raise HTTPException(404, "File not found")
    return FileResponse(path, media_type="model/gltf-binary", filename=filename)


@app.get("/api/files/thumb/{filename}")
async def serve_thumb(filename: str):
    path = THUMBS_D / Path(filename).name
    if not path.exists():
        raise HTTPException(404, "File not found")
    return FileResponse(path, media_type="image/png")


@app.get("/api/files/source/{filename}")
async def serve_source(filename: str):
    path = SOURCE_D / Path(filename).name
    if not path.exists():
        raise HTTPException(404, "File not found")
    return FileResponse(path, media_type="image/png")


# ---------------------------- health ------------------------------
@app.get("/api/health")
async def health(conn=Depends(db)):
    users = conn.execute("SELECT COUNT(*) c FROM users").fetchone()["c"]
    models = conn.execute("SELECT COUNT(*) c FROM models").fetchone()["c"]
    size = sum(f.stat().st_size for f in MODELS_D.glob("*.glb"))
    return {
        "status": "ok",
        "database": str(DB_PATH),
        "data_dir": str(DATA),
        "gpu_url_override": GPU_URL_OVERRIDE or None,
        "users": users,
        "models": models,
        "storage_mb": round(size / 1e6, 1),
        "categories": CATEGORIES,
    }


if __name__ == "__main__":
    print("=" * 56)
    print(f"  Draw2Real app backend  ->  http://0.0.0.0:{APP_PORT}")
    print(f"  data:    {DATA}")
    print(f"  db:      {DB_PATH}")
    print(f"  storage: {STORAGE}")
    if GPU_URL_OVERRIDE:
        print(f"  gpu:     {GPU_URL_OVERRIDE}  (override)")
    print("=" * 56)
    uvicorn.run(app, host="0.0.0.0", port=APP_PORT)