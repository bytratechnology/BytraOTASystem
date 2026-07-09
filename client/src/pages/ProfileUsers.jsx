import { useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { fetchUsers, resolveAssetUrl, ROLE_OPTIONS, updateUser } from '../lib/users'
import { IconLoader } from '../components/Icons'
import ProfileLayout from './ProfileLayout'
import './Profile.css'

function MiniAvatar({ user }) {
  const url = resolveAssetUrl(user.avatarUrl)
  const initial = (user.displayName || user.email || '?').charAt(0).toUpperCase()
  if (url) return <img src={url} alt="" className="mini-avatar" />
  return <span className="mini-avatar fallback">{initial}</span>
}

export default function ProfileUsers() {
  const { user, ready, isAdmin } = useAuth()
  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(true)
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')
  const [busyId, setBusyId] = useState('')

  async function load() {
    setLoading(true)
    try {
      setUsers(await fetchUsers())
    } catch (e) {
      setErr(e.message || 'Không tải được danh sách')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (isAdmin) load()
  }, [isAdmin])

  if (!ready) {
    return (
      <div className="state-box">
        <IconLoader size={28} />
      </div>
    )
  }
  if (!user) return <Navigate to="/admin" replace />
  if (!isAdmin) return <Navigate to="/profile" replace />

  async function onUpdateRole(id, role) {
    setBusyId(id)
    setErr('')
    setMsg('')
    try {
      await updateUser(id, { role })
      setMsg('Đã cập nhật quyền.')
      await load()
    } catch (e) {
      setErr(e.message || 'Cập nhật thất bại')
    } finally {
      setBusyId('')
    }
  }

  async function onToggleActive(id, isActive) {
    setBusyId(id)
    setErr('')
    setMsg('')
    try {
      await updateUser(id, { isActive: !isActive })
      setMsg(isActive ? 'Đã vô hiệu hóa tài khoản.' : 'Đã kích hoạt tài khoản.')
      await load()
    } catch (e) {
      setErr(e.message || 'Cập nhật thất bại')
    } finally {
      setBusyId('')
    }
  }

  return (
    <ProfileLayout title="Phân quyền người dùng">
      <section className="profile-panel">
        <p className="panel-desc muted">Quản lý vai trò và trạng thái tài khoản trong hệ thống OTA.</p>

        <div className="role-legend">
          {ROLE_OPTIONS.map((r) => (
            <div key={r.value} className="role-legend-item">
              <span className={`role-pill sm role-${r.value}`}>{r.label}</span>
              <span className="muted">{r.desc}</span>
            </div>
          ))}
        </div>

        {err && <p className="alert alert-error">{err}</p>}
        {msg && <p className="alert alert-success">{msg}</p>}

        {loading ? (
          <div className="state-box">
            <IconLoader size={28} />
          </div>
        ) : (
          <ul className="users-admin-list">
            {users.map((u) => {
              const isSelf = u.id === user.id
              const disabled = busyId === u.id
              return (
                <li key={u.id} className={`users-admin-item ${!u.isActive ? 'inactive' : ''}`}>
                  <div className="users-admin-main">
                    <MiniAvatar user={u} />
                    <div>
                      <strong>{u.displayName || u.email}</strong>
                      <span className="muted block">{u.email}</span>
                      {isSelf && <span className="self-badge">Tài khoản của bạn</span>}
                    </div>
                  </div>
                  <div className="users-admin-controls">
                    <select
                      value={u.role}
                      disabled={disabled || isSelf}
                      onChange={(e) => onUpdateRole(u.id, e.target.value)}
                      className="role-select"
                    >
                      {ROLE_OPTIONS.map((r) => (
                        <option key={r.value} value={r.value}>
                          {r.label}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      className={`btn btn-sm ${u.isActive ? 'btn-danger' : 'btn-outline'}`}
                      disabled={disabled || isSelf}
                      onClick={() => onToggleActive(u.id, u.isActive)}
                    >
                      {u.isActive ? 'Vô hiệu hóa' : 'Kích hoạt'}
                    </button>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </ProfileLayout>
  )
}
