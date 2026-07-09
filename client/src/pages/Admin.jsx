import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import {
  deleteFirmware,
  fetchFirmwares,
  permanentDeleteFirmware,
  restoreFirmware,
  updateFirmware,
  uploadFirmware,
} from '../lib/firmware'
import { fetchDevices } from '../lib/devices'
import { formatSize } from '../lib/urls'
import { IconClose, IconEdit, IconLoader, IconRestore, IconTrash, IconUpload } from '../components/Icons'
import AdminLayout from '../components/AdminLayout'
import { IMAGES } from '../lib/images'
import './Admin.css'

function formatDate(iso) {
  if (!iso) return '—'
  try {
    return new Date(iso).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' })
  } catch {
    return iso
  }
}

function canManageRow(row, user, isAdmin, canEditFirmware) {
  if (!canEditFirmware || !user) return false
  if (isAdmin) return true
  return row.ownerId === user.id
}

export default function Admin() {
  const { user, ready, login, register, logout, canEditFirmware, isAdmin } = useAuth()
  const [mode, setMode] = useState('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [authError, setAuthError] = useState('')
  const [allowRegister, setAllowRegister] = useState(true)

  const [projectKey, setProjectKey] = useState('')
  const [devices, setDevices] = useState([])
  const [devicesLoading, setDevicesLoading] = useState(false)
  const [releaseNotes, setReleaseNotes] = useState('')
  const [file, setFile] = useState(null)
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const [items, setItems] = useState([])
  const [trashItems, setTrashItems] = useState([])
  const [tab, setTab] = useState('active')
  const [dragOver, setDragOver] = useState(false)
  const [editRow, setEditRow] = useState(null)
  const [editForm, setEditForm] = useState({ version: '', releaseNotes: '', projectName: '' })
  const [editErr, setEditErr] = useState('')
  const [editBusy, setEditBusy] = useState(false)
  const [search, setSearch] = useState('')
  const fileRef = useRef(null)

  async function loadActive() {
    setItems(await fetchFirmwares())
  }

  async function loadTrash() {
    setTrashItems(await fetchFirmwares({ deleted: true }))
  }

  async function loadDevices() {
    if (!canEditFirmware) return
    setDevicesLoading(true)
    try {
      setDevices(await fetchDevices({ active: true }))
    } catch {
      setDevices([])
    } finally {
      setDevicesLoading(false)
    }
  }

  async function loadAll() {
    try {
      await loadActive()
      if (canEditFirmware) {
        await loadTrash()
        await loadDevices()
      }
    } catch {
      /* ignore */
    }
  }

  useEffect(() => {
    if (!user) {
      fetch('/api/auth/config')
        .then((r) => r.json())
        .then((d) => setAllowRegister(Boolean(d.allowRegister)))
        .catch(() => setAllowRegister(false))
    }
  }, [user])

  useEffect(() => {
    if (user) loadAll()
  }, [user, canEditFirmware])

  async function onAuth(e) {
    e.preventDefault()
    setAuthError('')
    try {
      if (mode === 'login') await login(email, password)
      else await register(email, password)
    } catch (e2) {
      setAuthError(e2.message || 'Lỗi')
    }
  }

  function pickFile(f) {
    if (f && f.name.endsWith('.bin')) setFile(f)
    else if (f) setErr('Chỉ chấp nhận file .bin')
  }

  function onDrop(e) {
    e.preventDefault()
    setDragOver(false)
    pickFile(e.dataTransfer.files?.[0])
  }

  async function onUpload(e) {
    e.preventDefault()
    setErr('')
    setMsg('')
    if (!projectKey || !file) {
      setErr('Chọn Device ID và file .bin')
      return
    }
    setBusy(true)
    try {
      const created = await uploadFirmware({
        projectKey,
        file,
        releaseNotes: releaseNotes.trim(),
      })
      setMsg(`Upload thành công — version: v${created.version}`)
      setFile(null)
      setProjectKey('')
      setReleaseNotes('')
      if (fileRef.current) fileRef.current.value = ''
      await loadAll()
    } catch (e2) {
      setErr(e2.message || 'Upload lỗi')
    } finally {
      setBusy(false)
    }
  }

  function openEdit(row) {
    setEditRow(row)
    setEditForm({
      version: row.version || '',
      releaseNotes: row.releaseNotes || row.note || '',
      projectName: row.projectName || row.projectKey || '',
    })
    setEditErr('')
  }

  function closeEdit() {
    setEditRow(null)
    setEditErr('')
  }

  async function onSaveEdit(e) {
    e.preventDefault()
    if (!editRow) return
    setEditBusy(true)
    setEditErr('')
    try {
      await updateFirmware(editRow.id, editForm)
      closeEdit()
      setMsg(`Đã cập nhật v${editForm.version}`)
      await loadAll()
    } catch (e2) {
      setEditErr(e2.message || 'Cập nhật lỗi')
    } finally {
      setEditBusy(false)
    }
  }

  async function onSoftDelete(id) {
    if (!window.confirm('Chuyển bản firmware này vào thùng rác?')) return
    try {
      await deleteFirmware(id)
      setMsg('Đã chuyển vào thùng rác')
      await loadAll()
    } catch (e2) {
      setErr(e2.message || 'Xóa lỗi')
    }
  }

  async function onRestore(id) {
    try {
      await restoreFirmware(id)
      setMsg('Đã khôi phục firmware')
      await loadAll()
    } catch (e2) {
      setErr(e2.message || 'Khôi phục lỗi')
    }
  }

  async function onPermanentDelete(id) {
    if (!window.confirm('Xóa vĩnh viễn? File .bin sẽ bị xóa khỏi server, không thể hoàn tác.')) return
    try {
      await permanentDeleteFirmware(id)
      setMsg('Đã xóa vĩnh viễn')
      await loadAll()
    } catch (e2) {
      setErr(e2.message || 'Xóa vĩnh viễn lỗi')
    }
  }

  const list = tab === 'active' ? items : trashItems
  const q = search.trim().toLowerCase()
  const filteredList = q
    ? list.filter(
        (r) =>
          r.projectKey.toLowerCase().includes(q) ||
          (r.fileName || '').toLowerCase().includes(q) ||
          (r.version || '').toLowerCase().includes(q) ||
          (r.ownerEmail || '').toLowerCase().includes(q),
      )
    : list

  if (!ready) {
    return (
      <div className="state-box">
        <IconLoader size={28} />
        <span>Đang tải…</span>
      </div>
    )
  }

  if (!user) {
    return (
      <div className="page-admin auth-page">
        <div className="auth-panel auth-visual" style={{ backgroundImage: `url(${IMAGES.auth.src})` }}>
          <div className="auth-visual-overlay" />
          <div className="auth-visual-content">
            <h2>Bytra OTA Platform</h2>
            <p>Quản trị viên đăng nhập để upload và quản lý firmware cho thiết bị ESP32.</p>
            <ul className="auth-features">
              <li>Version tự tăng mỗi lần upload</li>
              <li>CRUD đầy đủ + xóa mềm / khôi phục</li>
              <li>Thiết bị tải qua WiFi OTA</li>
            </ul>
            <a className="auth-photo-credit" href={IMAGES.auth.creditUrl} target="_blank" rel="noreferrer">
              Ảnh: {IMAGES.auth.credit}
            </a>
          </div>
        </div>
        <div className="auth-panel auth-form-panel">
          <div className="auth-form-head">
            <h1>{mode === 'login' ? 'Đăng nhập' : 'Tạo tài khoản'}</h1>
            <p>
              {mode === 'login'
                ? 'Truy cập bảng quản trị firmware'
                : 'Tài khoản mới mặc định vai trò Biên tập viên'}
            </p>
          </div>
          <form onSubmit={onAuth} className="form">
            <label className="field">
              <span>Email</span>
              <input type="email" placeholder="admin@bytra.vn" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </label>
            <label className="field">
              <span>Mật khẩu</span>
              <input
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={mode === 'register' ? 8 : 1}
              />
            </label>
            {authError && <p className="alert alert-error">{authError}</p>}
            <button type="submit" className="btn btn-primary btn-block">
              {mode === 'login' ? 'Đăng nhập' : 'Đăng ký'}
            </button>
          </form>
          <button
            type="button"
            className="link-btn"
            onClick={() => {
              if (mode === 'login' && !allowRegister) return
              setMode(mode === 'login' ? 'register' : 'login')
              setAuthError('')
            }}
          >
            {mode === 'login'
              ? allowRegister
                ? 'Chưa có tài khoản? Đăng ký'
                : 'Đăng ký đã tắt — liên hệ quản trị viên'
              : 'Đã có tài khoản? Đăng nhập'}
          </button>
          {mode === 'login' && !allowRegister && (
            <p className="auth-register-hint muted">Chỉ quản trị viên mới tạo được tài khoản mới khi đăng ký công khai bị tắt.</p>
          )}
          <Link to="/" className="back-link">
            ← Về trang chủ
          </Link>
        </div>
      </div>
    )
  }

  return (
    <AdminLayout
      title="Quản lý firmware"
      subtitle={
        isAdmin
          ? 'Upload và CRUD firmware — admin xem tất cả tài khoản'
          : canEditFirmware
            ? 'Chỉ firmware do bạn upload'
            : 'Chế độ chỉ xem'
      }
    >
      {(msg || err) && (
        <div className="flash-messages">
          {msg && <p className="alert alert-success">{msg}</p>}
          {err && <p className="alert alert-error">{err}</p>}
        </div>
      )}

      <div className={`dashboard-grid ${canEditFirmware ? '' : 'single-col'}`}>
        {canEditFirmware && (
        <section className="panel upload-panel">
          <div className="panel-head">
            <IconUpload size={20} />
            <h2>Tạo firmware mới</h2>
          </div>
          <p className="panel-desc">
            Chọn Device ID đã đăng ký. Version tự tăng theo từng thiết bị.{' '}
            <Link to="/devices">Quản lý Device ID →</Link>
          </p>

          <form onSubmit={onUpload} className="form">
            <label className="field">
              <span>Device ID</span>
              {devicesLoading ? (
                <div className="select-loading muted">
                  <IconLoader size={16} /> Đang tải danh sách…
                </div>
              ) : devices.length ? (
                <select value={projectKey} onChange={(e) => setProjectKey(e.target.value)} required>
                  <option value="">— Chọn thiết bị —</option>
                  {devices.map((d) => (
                    <option key={d.id} value={d.deviceId}>
                      {d.deviceId}
                      {d.name && d.name !== d.deviceId ? ` · ${d.name}` : ''}
                    </option>
                  ))}
                </select>
              ) : (
                <div className="device-select-empty">
                  <p className="muted">Chưa có Device ID. Tạo thiết bị trước khi upload.</p>
                  <Link to="/devices" className="btn btn-outline btn-sm">
                    Tạo Device ID
                  </Link>
                </div>
              )}
            </label>
            <label className="field">
              <span>Ghi chú phiên bản (tuỳ chọn)</span>
              <textarea
                placeholder="Sửa lỗi nút OTA, cập nhật LED…"
                value={releaseNotes}
                onChange={(e) => setReleaseNotes(e.target.value)}
                rows={2}
              />
            </label>

            <div
              className={`dropzone ${dragOver ? 'drag-over' : ''} ${file ? 'has-file' : ''}`}
              onDragOver={(e) => {
                e.preventDefault()
                setDragOver(true)
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={onDrop}
              onClick={() => fileRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => e.key === 'Enter' && fileRef.current?.click()}
            >
              <input ref={fileRef} type="file" accept=".bin" hidden onChange={(e) => pickFile(e.target.files?.[0] || null)} />
              <IconUpload size={32} />
              {file ? (
                <>
                  <strong>{file.name}</strong>
                  <span className="muted">{formatSize(file.size)}</span>
                </>
              ) : (
                <>
                  <strong>Kéo thả file .bin vào đây</strong>
                  <span className="muted">hoặc click để chọn file</span>
                </>
              )}
            </div>

            <button type="submit" className="btn btn-primary btn-block" disabled={busy || !devices.length}>
              {busy ? (
                <>
                  <IconLoader size={18} /> Đang upload…
                </>
              ) : (
                'Upload firmware'
              )}
            </button>
          </form>
        </section>
        )}

        <section className="panel list-panel">
          <div className="panel-head">
            <h2>{isAdmin ? 'Quản lý phiên bản (tất cả)' : 'Firmware của tôi'}</h2>
            <span className="count-badge">{tab === 'active' ? items.length : trashItems.length}</span>
          </div>

          {canEditFirmware && (
          <div className="tab-bar">
            <button type="button" className={`tab ${tab === 'active' ? 'active' : ''}`} onClick={() => setTab('active')}>
              Đang hoạt động ({items.length})
            </button>
            <button type="button" className={`tab ${tab === 'trash' ? 'active' : ''}`} onClick={() => setTab('trash')}>
              Thùng rác ({trashItems.length})
            </button>
          </div>
          )}

          <input
            type="search"
            className="firmware-search"
            placeholder="Tìm Device ID, file, version…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          {!filteredList.length ? (
            <div className="empty-list">
              <p className="muted">
                {tab === 'active' ? 'Chưa có firmware. Upload bản đầu tiên bên trái.' : 'Thùng rác trống.'}
              </p>
            </div>
          ) : (
            <ul className="admin-list">
              {filteredList.map((row) => (
                <li key={row.id} className={`admin-item ${tab === 'trash' ? 'is-deleted' : ''}`}>
                  <div className="admin-item-info">
                    <div className="admin-item-top">
                      <strong>{row.projectKey}</strong>
                      <span className="version-badge sm">v{row.version}</span>
                    </div>
                    <span className="muted file-name">{row.fileName} · {formatSize(row.size)}</span>
                    {row.releaseNotes && <span className="muted note-preview">{row.releaseNotes}</span>}
                    {isAdmin && row.ownerEmail && (
                      <span className="muted owner-line">Chủ sở hữu: {row.ownerName || row.ownerEmail}</span>
                    )}
                    <span className="muted date-line">
                      {tab === 'trash' ? `Xóa: ${formatDate(row.deletedAt)}` : `Tạo: ${formatDate(row.createdAt)}`}
                    </span>
                  </div>
                  {canManageRow(row, user, isAdmin, canEditFirmware) && (
                  <div className="admin-item-actions">
                    {tab === 'active' ? (
                      <>
                        <button type="button" className="btn btn-outline btn-icon" onClick={() => openEdit(row)} title="Sửa">
                          <IconEdit size={16} />
                        </button>
                        <button type="button" className="btn btn-danger btn-icon" onClick={() => onSoftDelete(row.id)} title="Xóa mềm">
                          <IconTrash size={16} />
                        </button>
                      </>
                    ) : (
                      <>
                        <button type="button" className="btn btn-outline btn-icon" onClick={() => onRestore(row.id)} title="Khôi phục">
                          <IconRestore size={16} />
                        </button>
                        <button type="button" className="btn btn-danger btn-icon" onClick={() => onPermanentDelete(row.id)} title="Xóa vĩnh viễn">
                          <IconTrash size={16} />
                        </button>
                      </>
                    )}
                  </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {editRow && (
        <div className="modal-backdrop" onClick={closeEdit} role="presentation">
          <div className="modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-labelledby="edit-title">
            <div className="modal-head">
              <h2 id="edit-title">Sửa firmware</h2>
              <button type="button" className="btn btn-outline btn-icon" onClick={closeEdit} aria-label="Đóng">
                <IconClose size={16} />
              </button>
            </div>
            <p className="modal-sub muted">
              {editRow.projectKey} · {editRow.fileName}
            </p>
            <form onSubmit={onSaveEdit} className="form">
              <label className="field">
                <span>Version</span>
                <input value={editForm.version} onChange={(e) => setEditForm({ ...editForm, version: e.target.value })} required />
              </label>
              <label className="field">
                <span>Tên hiển thị</span>
                <input value={editForm.projectName} onChange={(e) => setEditForm({ ...editForm, projectName: e.target.value })} />
              </label>
              <label className="field">
                <span>Ghi chú phiên bản</span>
                <textarea
                  value={editForm.releaseNotes}
                  onChange={(e) => setEditForm({ ...editForm, releaseNotes: e.target.value })}
                  rows={3}
                />
              </label>
              {editErr && <p className="alert alert-error">{editErr}</p>}
              <div className="modal-actions">
                <button type="button" className="btn btn-ghost" onClick={closeEdit}>
                  Huỷ
                </button>
                <button type="submit" className="btn btn-primary" disabled={editBusy}>
                  {editBusy ? 'Đang lưu…' : 'Lưu thay đổi'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminLayout>
  )
}
