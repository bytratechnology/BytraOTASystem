import { useEffect, useMemo, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import AdminLayout from '../components/AdminLayout'
import { fetchActivityLog } from '../lib/dashboard'
import { IconLoader } from '../components/Icons'
import './Activity.css'

const FILTERS = [
  { id: 'all', label: 'Tất cả' },
  { id: 'upload', label: 'Upload' },
  { id: 'update', label: 'Cập nhật' },
  { id: 'soft_delete', label: 'Xóa mềm' },
  { id: 'restore', label: 'Khôi phục' },
  { id: 'permanent_delete', label: 'Xóa vĩnh viễn' },
  { id: 'device_create', label: 'Tạo Device ID' },
  { id: 'device_update', label: 'Cập nhật thiết bị' },
  { id: 'device_delete', label: 'Xóa Device ID' },
]

export default function Activity() {
  const { user, ready, isAdmin } = useAuth()
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState('all')

  useEffect(() => {
    if (!user) return
    fetchActivityLog(80)
      .then(setItems)
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [user])

  const filtered = useMemo(() => {
    if (filter === 'all') return items
    return items.filter((a) => a.action === filter)
  }, [items, filter])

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
      title="Nhật ký hoạt động"
      subtitle={isAdmin ? 'Toàn bộ thao tác trên hệ thống' : 'Hoạt động trên firmware của bạn'}
    >
      <div className="activity-filters">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            className={`filter-chip ${filter === f.id ? 'active' : ''}`}
            onClick={() => setFilter(f.id)}
          >
            {f.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="state-box">
          <IconLoader size={28} />
        </div>
      ) : !filtered.length ? (
        <div className="state-box">
          <p className="muted">Chưa có hoạt động nào.</p>
        </div>
      ) : (
        <ul className="activity-timeline">
          {filtered.map((a) => (
            <li key={a.id} className={`activity-item act-${a.action}`}>
              <div className="activity-marker" />
              <div className="activity-body">
                <div className="activity-top">
                  <strong>{a.actionLabel}</strong>
                  <time>{formatTime(a.createdAt)}</time>
                </div>
                <p className="activity-detail">
                  {a.projectKey && (
                    <>
                      <span className="tag">{a.projectKey}</span>
                      {a.version && <span className="tag version">v{a.version}</span>}
                    </>
                  )}
                  {a.detail && <span className="muted"> · {a.detail}</span>}
                </p>
                <span className="activity-user muted">{a.userName || a.userEmail || 'Hệ thống'}</span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </AdminLayout>
  )
}

function formatTime(iso) {
  try {
    return new Date(iso).toLocaleString('vi-VN', { dateStyle: 'medium', timeStyle: 'short' })
  } catch {
    return iso
  }
}
