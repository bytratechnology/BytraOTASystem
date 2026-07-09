import path from 'path'
import { fileURLToPath } from 'url'
import dotenv from 'dotenv'
import express from 'express'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
dotenv.config({ path: path.join(__dirname, '.env') })
import cors from 'cors'
import mongoose from 'mongoose'
import authRoutes from './routes/auth.js'
import firmwareRoutes from './routes/firmware.js'
import userRoutes from './routes/users.js'
import dashboardRoutes from './routes/dashboard.js'
import deviceRoutes from './routes/devices.js'
import User from './models/User.js'
import Firmware from './models/Firmware.js'
import Device from './models/Device.js'

const app = express()
const PORT = Number(process.env.PORT) || 5000
const MONGODB_URI = process.env.MONGODB_URI
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN

if (!MONGODB_URI) {
  console.error('Thiếu MONGODB_URI trong .env')
  process.exit(1)
}
if (!process.env.JWT_SECRET) {
  console.error('Thiếu JWT_SECRET trong .env')
  process.exit(1)
}

app.use(
  cors({
    origin: CLIENT_ORIGIN || true,
    credentials: true,
  }),
)
app.use(express.json())

app.get('/api/health', (_req, res) => {
  res.json({ ok: true })
})

app.get('/api/config', (_req, res) => {
  res.json({
    ok: true,
    port: PORT,
    ota: {
      latestPath: '/api/firmware/latest?device={deviceId}',
      downloadPath: '/api/firmware/download?device={deviceId}',
    },
  })
})

app.use('/api/auth', authRoutes)
app.use('/api/users', userRoutes)
app.use('/api/dashboard', dashboardRoutes)
app.use('/api/devices', deviceRoutes)
app.use('/api/firmware', firmwareRoutes)

mongoose
  .connect(MONGODB_URI)
  .then(async () => {
    const adminCount = await User.countDocuments({ role: 'admin' })
    if (adminCount === 0) {
      const first = await User.findOne().sort({ createdAt: 1 })
      if (first) {
        first.role = 'admin'
        await first.save()
        console.log('Đã gán quyền admin cho tài khoản đầu tiên:', first.email)
      }
    }
    await User.updateMany({ role: { $exists: false } }, { $set: { role: 'editor' } })

    const orphanFw = await Firmware.countDocuments({
      $or: [{ ownerId: null }, { ownerId: { $exists: false } }],
    })
    if (orphanFw > 0) {
      const owner = await User.findOne({ role: 'admin' }).sort({ createdAt: 1 })
      if (owner) {
        await Firmware.updateMany(
          { $or: [{ ownerId: null }, { ownerId: { $exists: false } }] },
          { $set: { ownerId: owner._id } },
        )
        console.log(`Đã gán ${orphanFw} firmware cũ cho admin:`, owner.email)
      }
    }

    // Đồng bộ Device ID từ firmware cũ
    const fwGroups = await Firmware.aggregate([
      { $match: { projectKey: { $exists: true, $ne: '' } } },
      { $sort: { createdAt: -1 } },
      {
        $group: {
          _id: '$projectKey',
          ownerId: { $first: '$ownerId' },
          projectName: { $first: '$projectName' },
        },
      },
    ])
    for (const g of fwGroups) {
      const deviceId = String(g._id).trim().toLowerCase()
      if (!deviceId) continue
      const exists = await Device.findOne({ deviceId }).lean()
      if (!exists && g.ownerId) {
        await Device.create({
          deviceId,
          name: g.projectName || deviceId,
          ownerId: g.ownerId,
        })
        console.log('Đã tạo Device ID từ firmware cũ:', deviceId)
      }
    }

    const server = app.listen(PORT, '0.0.0.0', () => {
      console.log(`API http://0.0.0.0:${PORT} (LAN: http://<IP-may>:${PORT})`)
    })
    server.on('error', (err) => {
      if (err.code === 'EADDRINUSE') {
        console.error(
          `\n❌ Port ${PORT} đang được dùng bởi process khác.`,
          `\n   → Chỉ chạy MỘT lần: npm run dev (thư mục gốc project)`,
          `\n   → Tắt terminal npm run dev thừa, hoặc chạy: lsof -i :${PORT}  rồi kill <PID>\n`,
        )
        process.exit(1)
      }
      throw err
    })
  })
  .catch((err) => {
    console.error('MongoDB:', err.message)
    process.exit(1)
  })
