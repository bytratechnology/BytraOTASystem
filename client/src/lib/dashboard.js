import { api } from './api.js'

export async function fetchDashboardStats() {
  return api('/api/dashboard/stats')
}

export async function fetchActivityLog(limit = 50) {
  return api(`/api/dashboard/activity?limit=${limit}`)
}
