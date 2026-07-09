import { api } from './api.js'

export async function fetchDevices({ active } = {}) {
  const params = new URLSearchParams()
  if (active) params.set('active', 'true')
  const qs = params.toString()
  return api(`/api/devices${qs ? `?${qs}` : ''}`)
}

export async function createDevice({ deviceId, name, description }) {
  return api('/api/devices', {
    method: 'POST',
    body: JSON.stringify({ deviceId, name, description }),
  })
}

export async function updateDevice(id, { name, description, isActive }) {
  return api(`/api/devices/${id}`, {
    method: 'PATCH',
    body: JSON.stringify({ name, description, isActive }),
  })
}

export async function deleteDevice(id) {
  return api(`/api/devices/${id}`, { method: 'DELETE' })
}
