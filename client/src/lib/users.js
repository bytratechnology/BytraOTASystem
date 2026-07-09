import { api, getToken } from './api.js'

const API_BASE = import.meta.env.VITE_API_URL ?? ''

export function resolveAssetUrl(path) {
  if (!path) return null
  if (path.startsWith('http')) return path
  if (API_BASE) return `${API_BASE.replace(/\/$/, '')}${path}`
  if (typeof window !== 'undefined' && import.meta.env.DEV) {
    return `http://${window.location.hostname || 'localhost'}:5000${path}`
  }
  return path
}

export async function fetchMyProfile() {
  return api('/api/users/me')
}

export async function updateMyProfile({ displayName, phone, bio }) {
  return api('/api/users/me', {
    method: 'PATCH',
    body: JSON.stringify({ displayName, phone, bio }),
  })
}

export async function changePassword({ currentPassword, newPassword }) {
  return api('/api/users/me/password', {
    method: 'PUT',
    body: JSON.stringify({ currentPassword, newPassword }),
  })
}

export async function uploadAvatar(file) {
  const form = new FormData()
  form.append('avatar', file)
  const token = getToken()
  const headers = {}
  if (token) headers.Authorization = `Bearer ${token}`
  const res = await fetch(`${API_BASE}/api/users/me/avatar`, { method: 'POST', headers, body: form })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.message || 'Upload avatar thất bại')
  return data
}

export async function removeAvatar() {
  return api('/api/users/me/avatar', { method: 'DELETE' })
}

export async function fetchUsers() {
  return api('/api/users')
}

export async function updateUser(id, payload) {
  return api(`/api/users/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  })
}

export const ROLE_OPTIONS = [
  { value: 'admin', label: 'Quản trị viên', desc: 'Xem & quản lý firmware của mọi tài khoản, phân quyền user' },
  { value: 'editor', label: 'Biên tập viên', desc: 'Upload và quản lý firmware của chính mình' },
  { value: 'viewer', label: 'Chỉ xem', desc: 'Xem firmware của mình, không upload/sửa/xóa' },
]
