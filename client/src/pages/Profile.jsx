import { Link, Navigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { UserAvatar } from './ProfileLayout'
import './Profile.css'

export default function ProfileHome() {
  const { user, ready } = useAuth()

  if (!ready) {
    return (
      <div className="state-box">
        <span>Đang tải…</span>
      </div>
    )
  }

  if (!user) {
    return <Navigate to="/admin" replace />
  }

  return (
    <div className="page-profile">
      <div className="profile-hero">
        <UserAvatar user={user} size="xl" />
        <div className="profile-hero-text">
          <h1>{user.displayName || user.email}</h1>
          <p className="muted">{user.email}</p>
          <span className={`role-pill role-${user.role}`}>{user.roleLabel || user.role}</span>
        </div>
      </div>

      <div className="profile-cards">
        <Link to="/profile/info" className="profile-card-link">
          <div className="profile-card">
            <h2>Thông tin cá nhân</h2>
            <p>Họ tên, số điện thoại, giới thiệu và ảnh đại diện</p>
          </div>
        </Link>
        <Link to="/profile/password" className="profile-card-link">
          <div className="profile-card">
            <h2>Đổi mật khẩu</h2>
            <p>Cập nhật mật khẩu đăng nhập an toàn</p>
          </div>
        </Link>
        {user.role === 'admin' && (
          <Link to="/profile/users" className="profile-card-link">
            <div className="profile-card">
              <h2>Phân quyền người dùng</h2>
              <p>Quản lý vai trò và trạng thái tài khoản</p>
            </div>
          </Link>
        )}
      </div>
    </div>
  )
}
