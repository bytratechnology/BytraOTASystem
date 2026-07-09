const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '')

function base() {
  if (API_BASE) return API_BASE
  if (typeof window !== 'undefined' && import.meta.env.DEV) {
    return `http://${window.location.hostname || 'localhost'}:5000`
  }
  return typeof window !== 'undefined' ? window.location.origin : ''
}

export function deviceDownloadUrl(projectKey) {
  return `${base()}/api/firmware/download?device=${encodeURIComponent(projectKey)}`
}

export function deviceLatestUrl(projectKey) {
  return `${base()}/api/firmware/latest?device=${encodeURIComponent(projectKey)}`
}

export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    return false
  }
}

export function formatSize(bytes) {
  if (!bytes) return '—'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}
