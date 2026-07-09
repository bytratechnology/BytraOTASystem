import { useEffect, useRef, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { removeAvatar, updateMyProfile, uploadAvatar } from '../lib/users'
import { IconLoader } from '../components/Icons'
import ProfileLayout, { UserAvatar } from './ProfileLayout'
import './Profile.css'

export default function ProfileInfo() {
  const { user, ready, refreshUser } = useAuth()
  const [form, setForm] = useState({ displayName: '', phone: '', bio: '' })
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const [avatarBusy, setAvatarBusy] = useState(false)
  const fileRef = useRef(null)

  useEffect(() => {
    if (user) {
      setForm({
        displayName: user.displayName || '',
        phone: user.phone || '',
        bio: user.bio || '',
      })
    }
  }, [user])

  if (!ready) {
    return (
      <div className="state-box">
        <IconLoader size={28} />
      </div>
    )
  }
  if (!user) return <Navigate to="/admin" replace />

  async function onSave(e) {
    e.preventDefault()
    setBusy(true)
    setErr('')
    setMsg('')
    try {
      const data = await updateMyProfile(form)
      await refreshUser()
      setMsg('Đã lưu thông tin.')
      if (data.user) {
        setForm({
          displayName: data.user.displayName || '',
          phone: data.user.phone || '',
          bio: data.user.bio || '',
        })
      }
    } catch (e2) {
      setErr(e2.message || 'Lỗi lưu')
    } finally {
      setBusy(false)
    }
  }

  async function onAvatarChange(e) {
    const file = e.target.files?.[0]
    if (!file) return
    if (file.size > 5 * 1024 * 1024) {
      setErr('Ảnh tối đa 5MB.')
      if (fileRef.current) fileRef.current.value = ''
      return
    }
    setAvatarBusy(true)
    setErr('')
    try {
      await uploadAvatar(file)
      await refreshUser()
      setMsg('Đã cập nhật ảnh đại diện.')
    } catch (e2) {
      setErr(e2.message || 'Upload avatar lỗi')
    } finally {
      setAvatarBusy(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  async function onRemoveAvatar() {
    if (!window.confirm('Xóa ảnh đại diện?')) return
    setAvatarBusy(true)
    try {
      await removeAvatar()
      await refreshUser()
      setMsg('Đã xóa ảnh đại diện.')
    } catch (e2) {
      setErr(e2.message || 'Lỗi xóa avatar')
    } finally {
      setAvatarBusy(false)
    }
  }

  return (
    <ProfileLayout title="Thông tin cá nhân">
      <section className="profile-panel">
        <h2>Ảnh đại diện</h2>
        <div className="avatar-editor">
          <UserAvatar user={user} size="xl" />
          <div className="avatar-actions">
            <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif" hidden onChange={onAvatarChange} />
            <button type="button" className="btn btn-outline btn-sm" disabled={avatarBusy} onClick={() => fileRef.current?.click()}>
              {avatarBusy ? 'Đang tải…' : 'Chọn ảnh mới'}
            </button>
            {user.hasAvatar && (
              <button type="button" className="btn btn-ghost btn-sm" disabled={avatarBusy} onClick={onRemoveAvatar}>
                Xóa ảnh
              </button>
            )}
            <p className="muted avatar-hint">JPG, PNG, WebP, GIF — tối đa 5MB</p>
          </div>
        </div>
      </section>

      <section className="profile-panel">
        <h2>Thông tin liên hệ</h2>
        <form onSubmit={onSave} className="form">
          <label className="field">
            <span>Email</span>
            <input value={user.email} disabled className="disabled" />
          </label>
          <label className="field">
            <span>Họ tên hiển thị</span>
            <input
              value={form.displayName}
              onChange={(e) => setForm({ ...form, displayName: e.target.value })}
              placeholder="Nguyễn Văn A"
              maxLength={80}
            />
          </label>
          <label className="field">
            <span>Số điện thoại</span>
            <input
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              placeholder="0901234567"
              maxLength={20}
            />
          </label>
          <label className="field">
            <span>Giới thiệu</span>
            <textarea
              value={form.bio}
              onChange={(e) => setForm({ ...form, bio: e.target.value })}
              placeholder="Vai trò, dự án đang phụ trách…"
              rows={4}
              maxLength={500}
            />
          </label>
          {err && <p className="alert alert-error">{err}</p>}
          {msg && <p className="alert alert-success">{msg}</p>}
          <div className="form-actions">
            <Link to="/profile" className="btn btn-ghost">
              Quay lại
            </Link>
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {busy ? 'Đang lưu…' : 'Lưu thay đổi'}
            </button>
          </div>
        </form>
      </section>
    </ProfileLayout>
  )
}
