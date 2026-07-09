import { useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { changePassword } from '../lib/users'
import ProfileLayout from './ProfileLayout'
import './Profile.css'

export default function ProfilePassword() {
  const { user, ready } = useAuth()
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  if (!ready) return <div className="state-box"><span>Đang tải…</span></div>
  if (!user) return <Navigate to="/admin" replace />

  async function onSubmit(e) {
    e.preventDefault()
    setErr('')
    setMsg('')
    if (newPassword !== confirmPassword) {
      setErr('Mật khẩu mới không khớp.')
      return
    }
    if (newPassword.length < 8) {
      setErr('Mật khẩu mới tối thiểu 8 ký tự.')
      return
    }
    setBusy(true)
    try {
      await changePassword({ currentPassword, newPassword })
      setMsg('Đã đổi mật khẩu thành công.')
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
    } catch (e2) {
      setErr(e2.message || 'Đổi mật khẩu thất bại')
    } finally {
      setBusy(false)
    }
  }

  return (
    <ProfileLayout title="Đổi mật khẩu">
      <section className="profile-panel narrow">
        <p className="panel-desc muted">Nhập mật khẩu hiện tại và mật khẩu mới (tối thiểu 8 ký tự).</p>
        <form onSubmit={onSubmit} className="form">
          <label className="field">
            <span>Mật khẩu hiện tại</span>
            <input type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} required autoComplete="current-password" />
          </label>
          <label className="field">
            <span>Mật khẩu mới</span>
            <input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required minLength={8} autoComplete="new-password" />
          </label>
          <label className="field">
            <span>Xác nhận mật khẩu mới</span>
            <input type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required minLength={8} autoComplete="new-password" />
          </label>
          {err && <p className="alert alert-error">{err}</p>}
          {msg && <p className="alert alert-success">{msg}</p>}
          <div className="form-actions">
            <Link to="/profile" className="btn btn-ghost">
              Quay lại
            </Link>
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {busy ? 'Đang đổi…' : 'Đổi mật khẩu'}
            </button>
          </div>
        </form>
      </section>
    </ProfileLayout>
  )
}
