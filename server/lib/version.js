import Firmware from '../models/Firmware.js'

function parseSemver(v) {
  const m = String(v || '')
    .trim()
    .match(/^(\d+)\.(\d+)\.(\d+)$/)
  if (!m) return null
  return { major: +m[1], minor: +m[2], patch: +m[3] }
}

/** Tự tăng patch theo device + chủ sở hữu */
export async function nextVersionForDevice(projectKey, ownerId) {
  const filter = { projectKey, deletedAt: null }
  if (ownerId) filter.ownerId = ownerId

  const latest = await Firmware.findOne(filter).sort({ createdAt: -1 }).lean()
  if (!latest?.version) return '1.0.0'

  const parts = parseSemver(latest.version)
  if (!parts) {
    const count = await Firmware.countDocuments(filter)
    return `1.0.${count}`
  }
  return `${parts.major}.${parts.minor}.${parts.patch + 1}`
}
