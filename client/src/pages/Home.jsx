import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { fetchFirmwares } from '../lib/firmware'
import { copyText, deviceDownloadUrl, formatSize } from '../lib/urls'
import { IconChip, IconCheck, IconCopy, IconDownload, IconLoader } from '../components/Icons'
import UnsplashImage from '../components/UnsplashImage'
import { IMAGES } from '../lib/images'
import './Home.css'

const STEPS = [
  {
    img: IMAGES.steps.upload.src,
    alt: IMAGES.steps.upload.alt,
    title: '1. Upload firmware',
    desc: 'Đăng nhập quản trị, chọn file .bin và Device ID. Version tự tăng trên server.',
  },
  {
    img: IMAGES.steps.device.src,
    alt: IMAGES.steps.device.alt,
    title: '2. Thiết bị kiểm tra',
    desc: 'ESP32 kết nối WiFi, nhấn Nút 1 để kiểm tra bản firmware mới trên server.',
  },
  {
    img: IMAGES.steps.ota.src,
    alt: IMAGES.steps.ota.alt,
    title: '3. Nạp OTA an toàn',
    desc: 'Nhấn Nút 2 để tải và flash. Thiết bị tự khởi động lại với firmware mới.',
  },
]

export default function Home() {
  const { user, isAdmin } = useAuth()
  const [items, setItems] = useState([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [copied, setCopied] = useState('')

  useEffect(() => {
    fetchFirmwares()
      .then(setItems)
      .catch((e) => setError(e.message || 'Lỗi tải danh sách'))
      .finally(() => setLoading(false))
  }, [])

  const stats = useMemo(() => {
    const devices = new Set(items.map((r) => r.projectKey))
    const totalSize = items.reduce((s, r) => s + (r.size || 0), 0)
    return {
      count: items.length,
      devices: devices.size,
      totalSize,
    }
  }, [items])

  async function handleCopy(url, id) {
    const ok = await copyText(url)
    if (ok) {
      setCopied(id)
      setTimeout(() => setCopied(''), 2000)
    }
  }

  return (
    <div className="page-home">
      <section className="hero">
        <div className="hero-content">
          <span className="badge">ESP32 · Over-The-Air Update</span>
          <h1>
            Quản lý firmware
            <span className="gradient-text"> chuyên nghiệp</span>
          </h1>
          <p className="hero-lead">
            Upload, phân phối và cập nhật firmware cho Bytra Kit Access Control qua WiFi — không cần cáp USB.
          </p>
          <div className="hero-actions">
            <Link to="/admin" className="btn btn-primary">
              Upload firmware
            </Link>
            <a href="#catalog" className="btn btn-ghost">
              Xem danh sách
            </a>
          </div>
        </div>
        <div className="hero-visual">
          <UnsplashImage
            src={IMAGES.hero.src}
            alt={IMAGES.hero.alt}
            className="hero-photo"
            loading="eager"
            credit={IMAGES.hero.credit}
            creditUrl={IMAGES.hero.creditUrl}
          />
        </div>
      </section>

      <section className="stats-row">
        <article className="stat-card">
          <span className="stat-value">{loading ? '—' : stats.count}</span>
          <span className="stat-label">Bản firmware</span>
        </article>
        <article className="stat-card">
          <span className="stat-value">{loading ? '—' : stats.devices}</span>
          <span className="stat-label">Thiết bị</span>
        </article>
        <article className="stat-card">
          <span className="stat-value">{loading ? '—' : formatSize(stats.totalSize)}</span>
          <span className="stat-label">Tổng dung lượng</span>
        </article>
      </section>

      <section className="section">
        <div className="section-head">
          <h2>Quy trình OTA</h2>
          <p>3 bước đơn giản từ upload đến cập nhật thiết bị</p>
        </div>
        <div className="features-grid">
          {STEPS.map((step) => (
            <article key={step.title} className="feature-card">
              <div className="feature-photo">
                <img src={step.img} alt={step.alt} loading="lazy" decoding="async" />
              </div>
              <div className="feature-body">
                <h3>{step.title}</h3>
                <p>{step.desc}</p>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="section catalog-banner">
        <div className="catalog-banner-img">
          <img src={IMAGES.catalog.src} alt={IMAGES.catalog.alt} loading="lazy" decoding="async" />
          <div className="catalog-banner-overlay" />
        </div>
        <div className="catalog-banner-text">
          <h2>Kho firmware tập trung</h2>
          <p>Quản lý mọi phiên bản .bin cho ESP32 — OTA qua WiFi, không cần cắm cáp.</p>
        </div>
      </section>

      <section className="section" id="catalog">
        <div className="section-head">
          <h2>Danh sách firmware</h2>
          <p>
            {user
              ? isAdmin
                ? 'Quản trị viên — xem tất cả firmware trên hệ thống'
                : 'Firmware của tài khoản bạn — tải xuống hoặc copy URL cho thiết bị'
              : 'Catalog công khai — đăng nhập để quản lý firmware riêng của bạn'}
          </p>
        </div>

        {loading && (
          <div className="state-box">
            <IconLoader size={28} />
            <span>Đang tải danh sách…</span>
          </div>
        )}

        {!loading && error && (
          <div className="state-box state-error">
            <p>{error}</p>
          </div>
        )}

        {!loading && !error && !items.length && (
          <div className="state-box state-empty">
            <IconChip size={32} />
            <p>Chưa có firmware nào.</p>
            <Link to="/admin" className="btn btn-primary btn-sm">
              Upload bản đầu tiên
            </Link>
          </div>
        )}

        {!loading && !error && items.length > 0 && (
          <div className="firmware-grid">
            {items.map((row) => {
              const url = deviceDownloadUrl(row.projectKey)
              const isCopied = copied === row.id
              return (
                <article key={row.id} className="firmware-card">
                  <div className="firmware-card-top">
                    <div className="device-icon">
                      <IconChip size={22} />
                    </div>
                    <div className="firmware-meta">
                      <h3>{row.projectKey}</h3>
                      <span className="version-badge">v{row.version}</span>
                    </div>
                  </div>
                  <dl className="firmware-details">
                    <div>
                      <dt>File</dt>
                      <dd>{row.fileName || 'firmware.bin'}</dd>
                    </div>
                    <div>
                      <dt>Kích thước</dt>
                      <dd>{formatSize(row.size)}</dd>
                    </div>
                    {row.releaseNotes && (
                      <div className="full">
                        <dt>Ghi chú</dt>
                        <dd>{row.releaseNotes}</dd>
                      </div>
                    )}
                  </dl>
                  <div className="firmware-actions">
                    <a className="btn btn-outline btn-sm" href={url}>
                      <IconDownload size={16} />
                      Tải .bin
                    </a>
                    <button
                      type="button"
                      className={`btn btn-outline btn-sm ${isCopied ? 'copied' : ''}`}
                      onClick={() => handleCopy(url, row.id)}
                    >
                      {isCopied ? <IconCheck size={16} /> : <IconCopy size={16} />}
                      {isCopied ? 'Đã copy' : 'Copy URL'}
                    </button>
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </section>
    </div>
  )
}
