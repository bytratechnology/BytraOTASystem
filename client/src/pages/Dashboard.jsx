import { useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import AdminLayout from '../components/AdminLayout'
import { fetchDashboardStats } from '../lib/dashboard'
import { formatSize } from '../lib/urls'
import { IconLoader } from '../components/Icons'
import './Dashboard.css'

function StatCard({ label, value, hint, accent }) {
  return (
    <article className={`dash-stat ${accent || ''}`}>
      <span className="dash-stat-value">{value}</span>
      <span className="dash-stat-label">{label}</span>
      {hint && <span className="dash-stat-hint">{hint}</span>}
    </article>
  )
}

export default function Dashboard() {
  const { user, ready, isAdmin, canEditFirmware } = useAuth()
  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!user) return
    fetchDashboardStats()
      .then(setStats)
      .catch((e) => setError(e.message || 'Lỗi tải thống kê'))
      .finally(() => setLoading(false))
  }, [user])

  if (!ready) {
    return (
      <div className="state-box">
        <IconLoader size={28} />
      </div>
    )
  }
  if (!user) return <Navigate to="/admin" replace />

  return (
    <AdminLayout
      title="Tổng quan"
      subtitle={isAdmin ? 'Thống kê toàn hệ thống OTA' : 'Thống kê firmware của tài khoản bạn'}
      actions={
        canEditFirmware ? (
          <Link to="/admin" className="btn btn-primary btn-sm">
            + Upload firmware
          </Link>
        ) : null
      }
    >
      {loading && (
        <div className="state-box">
          <IconLoader size={28} />
        </div>
      )}
      {error && <p className="alert alert-error">{error}</p>}

      {stats && (
        <>
          <div className="dash-stats">
            <StatCard label="Bản firmware" value={stats.firmwareCount} hint={`${stats.uploads7d} upload / 7 ngày`} accent="accent-teal" />
            <StatCard label="Thiết bị (Device ID)" value={stats.deviceCount} accent="accent-purple" />
            <StatCard label="Dung lượng" value={formatSize(stats.totalSize)} accent="accent-blue" />
            <StatCard label="Thùng rác" value={stats.trashCount} accent="accent-muted" />
            {isAdmin && stats.usersCount != null && (
              <StatCard label="Người dùng" value={stats.usersCount} accent="accent-gold" />
            )}
          </div>

          <div className="dash-grid">
            <section className="dash-panel">
              <div className="dash-panel-head">
                <h2>Thiết bị gần đây</h2>
                <Link to="/devices" className="link-btn">
                  Xem tất cả →
                </Link>
              </div>
              {!stats.devices?.length ? (
                <p className="muted empty-dash">Chưa có thiết bị. Upload firmware để bắt đầu.</p>
              ) : (
                <ul className="dash-device-list">
                  {stats.devices.slice(0, 6).map((d) => (
                    <li key={d.projectKey}>
                      <div>
                        <strong>{d.projectKey}</strong>
                        <span className="muted">v{d.version}</span>
                      </div>
                      <span className="muted">{formatSize(d.size)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="dash-panel">
              <div className="dash-panel-head">
                <h2>Hoạt động gần đây</h2>
                <Link to="/activity" className="link-btn">
                  Nhật ký đầy đủ →
                </Link>
              </div>
              {!stats.recentActivity?.length ? (
                <p className="muted empty-dash">Chưa có hoạt động nào.</p>
              ) : (
                <ul className="dash-activity-list">
                  {stats.recentActivity.map((a) => (
                    <li key={a.id}>
                      <span className={`act-dot act-${a.action}`} />
                      <div>
                        <strong>{a.actionLabel}</strong>
                        <span className="muted block">
                          {a.projectKey && `${a.projectKey} · v${a.version} · `}
                          {a.userName || a.userEmail}
                        </span>
                      </div>
                      <time className="muted">{formatTime(a.createdAt)}</time>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          <section className="dash-ota-info">
            <h2>ESP32 OTA — không đổi</h2>
            <p className="muted">
              Thiết bị vẫn dùng Nút 1 kiểm tra → Nút 2 nạp. API:{' '}
              <code>/api/firmware/latest?device=...</code> và <code>/api/firmware/download?device=...</code>
            </p>
          </section>
        </>
      )}
    </AdminLayout>
  )
}

function formatTime(iso) {
  try {
    return new Date(iso).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' })
  } catch {
    return iso
  }
}
