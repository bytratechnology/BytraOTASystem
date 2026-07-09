import { Link, NavLink } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { UserAvatar } from '../pages/ProfileLayout'
import './AdminLayout.css'

const NAV = [
  { to: '/dashboard', label: 'Tổng quan', icon: '◫' },
  { to: '/admin', label: 'Firmware', icon: '⬡', end: false },
  { to: '/devices', label: 'Device ID', icon: '◎' },
  { to: '/activity', label: 'Nhật ký', icon: '☰' },
]

export default function AdminLayout({ title, subtitle, children, actions }) {
  const { user, isAdmin } = useAuth()

  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <div className="admin-sidebar-head">
          <span className="brand-mark sm">B</span>
          <div>
            <strong>Console</strong>
            <span className="muted">Bytra OTA</span>
          </div>
        </div>
        <nav className="admin-sidebar-nav">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end !== false}
              className={({ isActive }) => (isActive ? 'admin-nav-link active' : 'admin-nav-link')}
            >
              <span className="admin-nav-icon">{item.icon}</span>
              {item.label}
            </NavLink>
          ))}
          {isAdmin && (
            <NavLink to="/profile/users" className={({ isActive }) => (isActive ? 'admin-nav-link active' : 'admin-nav-link')}>
              <span className="admin-nav-icon">⚙</span>
              Phân quyền
            </NavLink>
          )}
        </nav>
        <div className="admin-sidebar-foot">
          <UserAvatar user={user} size="md" />
          <div className="admin-sidebar-user">
            <strong>{user?.displayName || user?.email}</strong>
            <span className="muted">{user?.roleLabel}</span>
          </div>
          <Link to="/profile" className="admin-foot-link">
            Hồ sơ →
          </Link>
        </div>
      </aside>
      <div className="admin-main">
        <header className="admin-page-head">
          <div>
            <h1>{title}</h1>
            {subtitle && <p className="muted">{subtitle}</p>}
          </div>
          {actions && <div className="admin-page-actions">{actions}</div>}
        </header>
        {children}
      </div>
    </div>
  )
}
