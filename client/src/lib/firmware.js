import { api, getToken } from './api.js'

const API_BASE = import.meta.env.VITE_API_URL ?? ''

export async function fetchFirmwares({ device, deleted = false } = {}) {
  const params = new URLSearchParams()
  if (device) params.set('device', device)
  if (deleted) params.set('deleted', 'true')
  const qs = params.toString()
  return api(`/api/firmware${qs ? `?${qs}` : ''}`)
}

export async function fetchFirmware(id) {
  return api(`/api/firmware/${id}`)
}

export async function updateFirmware(id, { version, releaseNotes, projectName }) {
  return api(`/api/firmware/${id}`, {
    method: 'PATCH',
    body: JSON.stringify({ version, releaseNotes, projectName }),
  })
}

/** Xóa mềm — chuyển vào thùng rác */
export async function deleteFirmware(id) {
  return api(`/api/firmware/${id}`, { method: 'DELETE' })
}

/** Khôi phục từ thùng rác */
export async function restoreFirmware(id) {
  return api(`/api/firmware/${id}/restore`, { method: 'POST' })
}

/** Xóa vĩnh viễn (chỉ bản trong thùng rác) */
export async function permanentDeleteFirmware(id) {
  return api(`/api/firmware/${id}/permanent`, { method: 'DELETE' })
}

/** Version tự tăng trên server — không cần gửi version */
export async function uploadFirmware({ projectKey, file, releaseNotes, projectName, version }) {
  const form = new FormData()
  form.append('projectKey', projectKey)
  form.append('projectName', projectName || projectKey)
  if (releaseNotes) form.append('releaseNotes', releaseNotes)
  if (version) form.append('version', version)
  form.append('file', file)

  const token = getToken()
  const headers = {}
  if (token) headers.Authorization = `Bearer ${token}`

  const res = await fetch(`${API_BASE}/api/firmware`, { method: 'POST', headers, body: form })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.message || 'Upload thất bại')
  return data
}
