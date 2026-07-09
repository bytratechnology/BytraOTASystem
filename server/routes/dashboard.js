import { Router } from 'express'
import Firmware from '../models/Firmware.js'
import ActivityLog from '../models/ActivityLog.js'
import Device from '../models/Device.js'
import User from '../models/User.js'
import { requireAuth } from '../middleware/auth.js'
import { getActor, listFilter } from '../lib/firmwareAccess.js'
import { ACTION_LABELS } from '../lib/activityLog.js'

const router = Router()

function activeOnly(extra = {}) {
  return { deletedAt: null, ...extra }
}

function deletedOnly(extra = {}) {
  return { deletedAt: { $ne: null }, ...extra }
}

/** Thống kê tổng quan */
router.get('/stats', requireAuth, async (req, res) => {
  try {
    const actor = await getActor(req)
    const scope = listFilter(actor)
    const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)

    const [activeRows, trashCount, usersCount, deviceRows] = await Promise.all([
      Firmware.find(activeOnly(scope)).lean(),
      Firmware.countDocuments(deletedOnly(scope)),
      actor?.role === 'admin' ? User.countDocuments({ isActive: { $ne: false } }) : Promise.resolve(null),
      Device.find({ ...scope, isActive: { $ne: false } }).lean(),
    ])

    const deviceSet = new Set(deviceRows.map((d) => d.deviceId))
    let totalSize = 0
    const byDevice = new Map()

    for (const row of activeRows) {
      totalSize += row.size || 0
      const cur = byDevice.get(row.projectKey)
      if (!cur || new Date(row.createdAt) > new Date(cur.createdAt)) {
        byDevice.set(row.projectKey, row)
      }
    }

    const uploads7d = activeRows.filter((r) => new Date(r.createdAt) >= weekAgo).length

    const activityFilter = actor?.role === 'admin' ? {} : { userId: actor?.id }
    const recentActivity = await ActivityLog.find(activityFilter)
      .sort({ createdAt: -1 })
      .limit(8)
      .lean()

    return res.json({
      firmwareCount: activeRows.length,
      deviceCount: deviceSet.size,
      totalSize,
      trashCount,
      uploads7d,
      usersCount,
      devices: [...byDevice.entries()].map(([projectKey, latest]) => ({
        projectKey,
        projectName: latest.projectName || projectKey,
        version: latest.version,
        size: latest.size || 0,
        updatedAt: latest.createdAt,
      })),
      recentActivity: recentActivity.map(formatActivity),
    })
  } catch (err) {
    console.error(err)
    return res.status(500).json({ message: 'Không lấy được thống kê.' })
  }
})

/** Nhật ký hoạt động */
router.get('/activity', requireAuth, async (req, res) => {
  try {
    const actor = await getActor(req)
    const limit = Math.min(Number(req.query.limit) || 50, 100)
    const filter = actor?.role === 'admin' ? {} : { userId: actor?.id }

    const rows = await ActivityLog.find(filter).sort({ createdAt: -1 }).limit(limit).lean()
    return res.json(rows.map(formatActivity))
  } catch (err) {
    console.error(err)
    return res.status(500).json({ message: 'Không lấy được nhật ký.' })
  }
})

function formatActivity(row) {
  return {
    id: row._id.toString(),
    action: row.action,
    actionLabel: ACTION_LABELS[row.action] || row.action,
    userEmail: row.userEmail,
    userName: row.userName,
    projectKey: row.projectKey,
    version: row.version,
    detail: row.detail,
    createdAt: row.createdAt?.toISOString?.() ?? row.createdAt,
  }
}

export default router
