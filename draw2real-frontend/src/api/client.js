// ============================================================
// App backend client — auth + model library.
// (The GPU pipeline is called directly from UploadSection.)
// ============================================================
import { APP_API_URL, API_URL } from '../config'

const TOKEN_KEY = 'd2r_token'

export const getToken = () => localStorage.getItem(TOKEN_KEY)
export const setToken = (t) => localStorage.setItem(TOKEN_KEY, t)
export const clearToken = () => localStorage.removeItem(TOKEN_KEY)

function authHeaders() {
  const t = getToken()
  return t ? { Authorization: `Bearer ${t}` } : {}
}

async function handle(res) {
  let body = null
  try { body = await res.json() } catch { /* empty or non-JSON */ }
  if (!res.ok) {
    throw new Error(body?.detail || `Request failed (${res.status})`)
  }
  return body
}

/** Absolute URL for a path the backend returned (e.g. /api/files/...). */
export const fileUrl = (path) => (path ? `${APP_API_URL}${path}` : null)

// ---------------------------- auth --------------------------------
export async function register({ username, email, password }) {
  const fd = new FormData()
  fd.append('username', username)
  fd.append('email', email)
  fd.append('password', password)
  const data = await handle(await fetch(`${APP_API_URL}/api/auth/register`, {
    method: 'POST', body: fd,
  }))
  setToken(data.token)
  return data.user
}

export async function login({ identifier, password }) {
  const fd = new FormData()
  fd.append('identifier', identifier)     // username OR email
  fd.append('password', password)
  const data = await handle(await fetch(`${APP_API_URL}/api/auth/login`, {
    method: 'POST', body: fd,
  }))
  setToken(data.token)
  return data.user
}

export function logout() {
  clearToken()
}

export async function fetchMe() {
  if (!getToken()) return null
  try {
    const data = await handle(await fetch(`${APP_API_URL}/api/auth/me`, {
      headers: authHeaders(),
    }))
    return data.user
  } catch {
    clearToken()                           // expired or invalid
    return null
  }
}

// --------------------------- models -------------------------------
export async function listModels({ category = 'All', q = '', sort = 'recent',
                                   author = '', limit = 50, offset = 0 } = {}) {
  const params = new URLSearchParams({ category, sort, limit, offset })
  if (q) params.set('q', q)
  if (author) params.set('author', author)
  return handle(await fetch(`${APP_API_URL}/api/models?${params}`, {
    headers: authHeaders(),
  }))
}

export async function getModel(id) {
  return handle(await fetch(`${APP_API_URL}/api/models/${id}`, {
    headers: authHeaders(),
  }))
}

export async function getCategories() {
  return handle(await fetch(`${APP_API_URL}/api/categories`))
}

export async function toggleLike(id) {
  return handle(await fetch(`${APP_API_URL}/api/models/${id}/like`, {
    method: 'POST', headers: authHeaders(),
  }))
}

export async function deleteModel(id) {
  return handle(await fetch(`${APP_API_URL}/api/models/${id}`, {
    method: 'DELETE', headers: authHeaders(),
  }))
}

/**
 * Save a freshly generated model into the library.
 *
 * The app backend pulls the GLB from the inference server itself — the
 * browser never re-uploads the bytes, and the GPU box never needs to reach
 * this laptop.
 *
 * `thumbnailBlob` comes from ModelViewer's snapshot capture.
 */
export async function importModel({
  jobId, name, category = 'Objects', description = '',
  mode = 'image', prompt = '',
  faces = 0, verts = 0, textureSize = '',
  thumbnailBlob = null, sourceImageBlob = null,
}) {
  const fd = new FormData()
  fd.append('job_id', jobId)
  fd.append('gpu_url', API_URL)
  fd.append('name', name)
  fd.append('category', category)
  fd.append('description', description)
  fd.append('mode', mode)
  fd.append('prompt', prompt)
  fd.append('faces', faces)
  fd.append('verts', verts)
  fd.append('texture_size', textureSize)
  if (thumbnailBlob)   fd.append('thumbnail', thumbnailBlob, 'thumb.png')
  if (sourceImageBlob) fd.append('source_image', sourceImageBlob, 'source.png')

  return handle(await fetch(`${APP_API_URL}/api/models/import`, {
    method: 'POST', body: fd, headers: authHeaders(),
  }))
}