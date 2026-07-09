import { Link, NavLink } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { resolveAssetUrl } from '../lib/users'
import './Profile.css'

export function UserAvatar({ user, size = 'lg' }) {
  const url = resolveAssetUrl(user?.avatarUrl)
  const initial = (user?.displayName || user?.email || '?').charAt(0).toUpperCase()

  if (url) {
    return <img src={url} alt="" className={`profile-avatar-img ${size}`} />
  }
  return <span className={`profile-avatar-fallback ${size}`}>{initial}</span>
}

export default function ProfileLayout({ title, children }) {
  const { user, isAdmin } = useAuth()

  return (
    <div className="page-profile layout">
      <aside className="profile-sidebar">
        <div className="profile-sidebar-user">
          <UserAvatar user={user} size="md" />
          <div>
            <strong>{user?.displayName || user?.email}</strong>
            <span className="muted">{user?.roleLabel}</span>
          </div>
        </div>
        <nav className="profile-nav">
          <NavLink to="/profile" end className={({ isActive }) => (isActive ? 'profile-nav-link active' : 'profile-nav-link')}>
            Tổng quan
          </NavLink>
          <NavLink to="/profile/info" className={({ isActive }) => (isActive ? 'profile-nav-link active' : 'profile-nav-link')}>
            Thông tin cá nhân
          </NavLink>
          <NavLink to="/profile/password" className={({ isActive }) => (isActive ? 'profile-nav-link active' : 'profile-nav-link')}>
            Đổi mật khẩu
          </NavLink>
          {isAdmin && (
            <NavLink to="/profile/users" className={({ isActive }) => (isActive ? 'profile-nav-link active' : 'profile-nav-link')}>
              Phân quyền
            </NavLink>
          )}
        </nav>
        <Link to="/admin" className="profile-back">
          ← Bảng quản trị
        </Link>
      </aside>
      <div className="profile-main">
        <h1 className="profile-page-title">{title}</h1>
        {children}
      </div>
    </div>
  )
}
