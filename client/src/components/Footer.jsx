export default function Footer() {
  return (
    <footer className="footer">
      <div className="footer-inner">
        <div className="footer-brand">
          <span className="brand-mark sm">B</span>
          <div>
            <strong>Bytra OTA Firmware</strong>
            <p>Nền tảng quản lý &amp; phân phối firmware cho thiết bị IoT ESP32</p>
          </div>
        </div>
        <div className="footer-links">
          <a href="https://bytra.academy" target="_blank" rel="noreferrer">
            Bytra Academy
          </a>
          <span className="footer-dot">·</span>
          <a href="https://unsplash.com" target="_blank" rel="noreferrer">
            Ảnh: Unsplash
          </a>
        </div>
        <p className="footer-copy">© {new Date().getFullYear()} Bytra. Phát triển cho Bytra Kit Access Control.</p>
      </div>
    </footer>
  )
}
