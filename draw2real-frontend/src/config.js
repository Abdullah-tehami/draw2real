// ============================================================
// BACKEND CONFIG
// ============================================================
// Two separate backends, deliberately.
//
//   API_URL      GPU inference pipeline (Kaggle via ngrok, later RunPod).
//                Ephemeral, expensive, only up while generating.
//                Changes every Kaggle session — update .env.
//
//   APP_API_URL  App backend: auth, library, file storage.
//                Runs on this laptop, always on, no GPU, free.
// ============================================================

export const API_URL =
  import.meta.env.VITE_API_BASE || "http://localhost:8000";

export const APP_API_URL =
  import.meta.env.VITE_APP_API || "http://localhost:8001";