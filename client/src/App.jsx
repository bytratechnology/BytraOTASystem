import { Routes, Route, NavLink } from 'react-router-dom'
import { useAuth } from './context/AuthContext'
import Home from './pages/Home'
import Admin from './pages/Admin'
import Dashboard from './pages/Dashboard'
import Devices from './pages/Devices'
import Activity from './pages/Activity'
import Profile from './pages/Profile'
import ProfileInfo from './pages/ProfileInfo'
import ProfilePassword from './pages/ProfilePassword'
import ProfileUsers from './pages/ProfileUsers'
import Footer from './components/Footer'
import { resolveAssetUrl } from './lib/users'
import './App.css'

function NavAvatar({ user }) {
  const url = resolveAssetUrl(user?.avatarUrl)
  const initial = (user?.displayName || user?.email || '?').charAt(0).toUpperCase()
  if (url) return <img src={url} alt="" className="nav-avatar-img" />
  return <span className="nav-avatar-fallback">{initial}</span>
}

export default function App() {
  const { user } = useAuth()

  return (
    <div className="app">
      <header className="header">
        <div className="header-inner">
          <NavLink to="/" className="brand">
            <span className="brand-mark">B</span>
            <span className="brand-text">
              Bytra OTA
              <small>Firmware Platform</small>
            </span>
          </NavLink>
          <nav className="nav">
            <NavLink to="/" end className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}>
              Trang chủ
            </NavLink>
            {user ? (
              <>
                <NavLink to="/dashboard" className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}>
                  Console
                </NavLink>
                <NavLink to="/profile" className={({ isActive }) => (isActive ? 'nav-link nav-profile active' : 'nav-link nav-profile')}>
                  <NavAvatar user={user} />
                  <span className="nav-profile-label">Tài khoản</span>
                </NavLink>
              </>
            ) : (
              <NavLink to="/admin" className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}>
                Đăng nhập
              </NavLink>
            )}
          </nav>
        </div>
      </header>
      <main className="main main-wide">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/admin" element={<Admin />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/devices" element={<Devices />} />
          <Route path="/activity" element={<Activity />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/profile/info" element={<ProfileInfo />} />
          <Route path="/profile/password" element={<ProfilePassword />} />
          <Route path="/profile/users" element={<ProfileUsers />} />
        </Routes>
      </main>
      <Footer />
    </div>
  )
}
