import { useCallback, useEffect, useMemo, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import AdminLayout from '../components/AdminLayout'
import { createDevice, deleteDevice, fetchDevices, updateDevice } from '../lib/devices'
import { copyText, deviceDownloadUrl, deviceLatestUrl } from '../lib/urls'
import {
  IconCheck,
  IconClose,
  IconCopy,
  IconDownload,
  IconEdit,
  IconLoader,
  IconTrash,
} from '../components/Icons'
import './Devices.css'
import './Admin.css'

const DEVICE_ID_HINT = 'Chữ thường, số và dấu gạch ngang (vd: bytrakit-access-control)'

function formatDate(iso) {
  if (!iso) return '—'
  try {
    return new Date(iso).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' })
  } catch {
    return iso
  }
}

function canManageDeviceRow(row, user, isAdmin, canEditFirmware) {
  if (!canEditFirmware || !user) return false
  if (isAdmin) return true
  return row.ownerId === user.id
}

export default function Devices() {
  const { user, ready, isAdmin, canEditFirmware } = useAuth()
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [copied, setCopied] = useState('')
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')

  const [modal, setModal] = useState(null)
  const [editRow, setEditRow] = useState(null)
  const [form, setForm] = useState({ deviceId: '', name: '', description: '', isActive: true })
  const [formErr, setFormErr] = useState('')
  const [formBusy, setFormBusy] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      setItems(await fetchDevices())
    } catch {
      setErr('Không tải được danh sách thiết bị.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (!user) return
    load()
  }, [user, load])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return items
    return items.filter(
      (d) =>
        d.deviceId.toLowerCase().includes(q) ||
        (d.name || '').toLowerCase().includes(q) ||
        (d.description || '').toLowerCase().includes(q) ||
        (d.ownerEmail || '').toLowerCase().includes(q),
    )
  }, [items, search])

  function openCreate() {
    setModal('create')
    setForm({ deviceId: '', name: '', description: '', isActive: true })
    setFormErr('')
  }

  function openEdit(row) {
    setModal('edit')
    setForm({
      deviceId: row.deviceId,
      name: row.name || '',
      description: row.description || '',
      isActive: row.isActive !== false,
    })
    setFormErr('')
    setEditRow(row)
  }

  function closeModal() {
    setModal(null)
    setEditRow(null)
    setFormErr('')
  }

  async function onSubmit(e) {
    e.preventDefault()
    setFormErr('')
    setFormBusy(true)
    try {
      if (modal === 'create') {
        await createDevice({
          deviceId: form.deviceId.trim(),
          name: form.name.trim(),
          description: form.description.trim(),
        })
        setMsg('Đã tạo Device ID mới.')
      } else if (editRow) {
        await updateDevice(editRow.id, {
          name: form.name.trim(),
          description: form.description.trim(),
          isActive: form.isActive,
        })
        setMsg('Đã cập nhật thiết bị.')
      }
      closeModal()
      await load()
    } catch (e2) {
      setFormErr(e2.message || 'Thao tác thất bại.')
    } finally {
      setFormBusy(false)
    }
  }

  async function onDelete(row) {
    if (!window.confirm(`Xóa Device ID "${row.deviceId}"? Chỉ xóa được khi không còn firmware.`)) return
    setErr('')
    try {
      await deleteDevice(row.id)
      setMsg('Đã xóa thiết bị.')
      await load()
    } catch (e2) {
      setErr(e2.message || 'Không xóa được thiết bị.')
    }
  }

  async function handleCopy(key, type) {
    const url = type === 'latest' ? deviceLatestUrl(key) : deviceDownloadUrl(key)
    const ok = await copyText(url)
    if (ok) {
      setCopied(`${key}-${type}`)
      setTimeout(() => setCopied(''), 2000)
    }
  }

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
      title="Device ID"
      subtitle="Đăng ký và quản lý mã thiết bị dùng cho OTA ESP32"
      actions={
        canEditFirmware ? (
          <button type="button" className="btn btn-primary" onClick={openCreate}>
            + Tạo Device ID
          </button>
        ) : null
      }
    >
      {(msg || err) && (
        <div className="flash-messages devices-flash">
          {msg && (
            <p className="alert alert-success" onAnimationEnd={() => setMsg('')}>
              {msg}
            </p>
          )}
          {err && <p className="alert alert-error">{err}</p>}
        </div>
      )}

      <div className="devices-toolbar">
        <input
          type="search"
          placeholder="Tìm Device ID, tên, mô tả…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="devices-search"
        />
        <span className="muted">{filtered.length} thiết bị</span>
      </div>

      {loading ? (
        <div className="state-box">
          <IconLoader size={28} />
        </div>
      ) : !filtered.length ? (
        <div className="state-box state-empty devices-empty">
          <p className="muted">
            {items.length ? 'Không khớp kết quả tìm kiếm.' : 'Chưa có Device ID nào.'}
          </p>
          {canEditFirmware && !items.length && (
            <button type="button" className="btn btn-primary" onClick={openCreate}>
              Tạo Device ID đầu tiên
            </button>
          )}
        </div>
      ) : (
        <div className="devices-grid">
          {filtered.map((d) => {
            const latestUrl = deviceLatestUrl(d.deviceId)
            const downloadUrl = deviceDownloadUrl(d.deviceId)
            const isCopiedLatest = copied === `${d.deviceId}-latest`
            const isCopiedDl = copied === `${d.deviceId}-download`
            const manageable = canManageDeviceRow(d, user, isAdmin, canEditFirmware)

            return (
              <article key={d.id} className={`device-card ${d.isActive === false ? 'inactive' : ''}`}>
                <div className="device-card-top">
                  <div>
                    <div className="device-title-row">
                      <h3>{d.deviceId}</h3>
                      <span className={`device-status ${d.isActive !== false ? 'on' : 'off'}`}>
                        {d.isActive !== false ? 'Hoạt động' : 'Tạm tắt'}
                      </span>
                    </div>
                    {d.name && d.name !== d.deviceId && <span className="muted device-display-name">{d.name}</span>}
                  </div>
                  {d.latestVersion && <span className="version-badge">v{d.latestVersion}</span>}
                </div>

                {d.description && <p className="device-desc muted">{d.description}</p>}

                <dl className="device-meta">
                  <div>
                    <dt>Firmware</dt>
                    <dd>{d.firmwareCount || 0} bản</dd>
                  </div>
                  <div>
                    <dt>Cập nhật</dt>
                    <dd>{formatDate(d.latestFirmwareAt)}</dd>
                  </div>
                  {isAdmin && d.ownerEmail && (
                    <div className="full">
                      <dt>Chủ sở hữu</dt>
                      <dd>{d.ownerName || d.ownerEmail}</dd>
                    </div>
                  )}
                </dl>

                <div className="device-url-block">
                  <span className="device-url-label">Latest (ESP32 check)</span>
                  <div className="device-url">
                    <code>{latestUrl}</code>
                  </div>
                </div>

                <div className="device-actions">
                  <a className="btn btn-outline btn-sm" href={downloadUrl}>
                    <IconDownload size={14} />
                    Tải .bin
                  </a>
                  <button
                    type="button"
                    className={`btn btn-outline btn-sm ${isCopiedLatest ? 'copied' : ''}`}
                    onClick={() => handleCopy(d.deviceId, 'latest')}
                  >
                    {isCopiedLatest ? <IconCheck size={14} /> : <IconCopy size={14} />}
                    Copy latest
                  </button>
                  <button
                    type="button"
                    className={`btn btn-outline btn-sm ${isCopiedDl ? 'copied' : ''}`}
                    onClick={() => handleCopy(d.deviceId, 'download')}
                  >
                    {isCopiedDl ? <IconCheck size={14} /> : <IconCopy size={14} />}
                    Copy download
                  </button>
                  {manageable && (
                    <>
                      <button type="button" className="btn btn-outline btn-sm btn-icon" onClick={() => openEdit(d)} title="Sửa">
                        <IconEdit size={14} />
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger btn-sm btn-icon"
                        onClick={() => onDelete(d)}
                        title="Xóa"
                      >
                        <IconTrash size={14} />
                      </button>
                    </>
                  )}
                </div>
              </article>
            )
          })}
        </div>
      )}

      {modal && (
        <div className="modal-backdrop" onClick={closeModal} role="presentation">
          <div className="modal device-modal" onClick={(e) => e.stopPropagation()} role="dialog">
            <div className="modal-head">
              <h2>{modal === 'create' ? 'Tạo Device ID' : 'Sửa thiết bị'}</h2>
              <button type="button" className="btn btn-outline btn-icon" onClick={closeModal} aria-label="Đóng">
                <IconClose size={16} />
              </button>
            </div>
            <p className="modal-sub muted">
              {modal === 'create'
                ? 'Device ID dùng trong firmware ESP32 (OTA_DEVICE_ID) và khi upload firmware.'
                : `Device ID: ${form.deviceId}`}
            </p>
            <form onSubmit={onSubmit} className="form">
              {modal === 'create' && (
                <label className="field">
                  <span>Device ID</span>
                  <input
                    placeholder="bytrakit-access-control"
                    value={form.deviceId}
                    onChange={(e) => setForm({ ...form, deviceId: e.target.value.toLowerCase() })}
                    required
                    autoFocus
                    pattern="[a-z0-9]+(-[a-z0-9]+)*"
                    title={DEVICE_ID_HINT}
                  />
                  <span className="field-hint muted">{DEVICE_ID_HINT}</span>
                </label>
              )}
              <label className="field">
                <span>Tên hiển thị</span>
                <input
                  placeholder="BytraKit Access Control"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
              </label>
              <label className="field">
                <span>Mô tả (tuỳ chọn)</span>
                <textarea
                  placeholder="ESP32 tại cửa ra vào, model v1…"
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  rows={2}
                />
              </label>
              {modal === 'edit' && (
                <label className="field field-checkbox">
                  <input
                    type="checkbox"
                    checked={form.isActive}
                    onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                  />
                  <span>Cho phép upload firmware cho thiết bị này</span>
                </label>
              )}
              {formErr && <p className="alert alert-error">{formErr}</p>}
              <div className="modal-actions">
                <button type="button" className="btn btn-ghost" onClick={closeModal}>
                  Huỷ
                </button>
                <button type="submit" className="btn btn-primary" disabled={formBusy}>
                  {formBusy ? 'Đang lưu…' : modal === 'create' ? 'Tạo thiết bị' : 'Lưu thay đổi'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminLayout>
  )
}
