# Bytra OTA System

Nền tảng quản lý firmware OTA cho ESP32 — upload firmware qua web, thiết bị tự cập nhật qua WiFi.

## Tính năng

- Đăng ký / đăng nhập, phân quyền (admin, editor, viewer)
- Quản lý **Device ID** — registry thiết bị trước khi upload
- Upload firmware `.bin`, version tự tăng theo device
- CRUD firmware, xóa mềm / khôi phục / xóa vĩnh viễn
- Dashboard, nhật ký hoạt động, hồ sơ người dùng
- API OTA cho ESP32: `GET /api/firmware/latest?device=` và `GET /api/firmware/download?device=`

## Cấu trúc

```
├── client/          # React + Vite (console quản trị)
├── server/          # Express + MongoDB
└── firmware/bytra_ota/   # Sketch ESP32 OTA
```

## Chạy local

```bash
npm install
cp server/.env.example server/.env   # chỉnh MONGODB_URI, JWT_SECRET
npm run dev
```

- Client: http://localhost:5173  
- API: http://localhost:5000  

## Biến môi trường (`server/.env`)

| Biến | Mô tả |
|------|--------|
| `MONGODB_URI` | Chuỗi kết nối MongoDB |
| `JWT_SECRET` | Secret ký JWT |
| `PORT` | Cổng API (mặc định 5000) |
| `ALLOW_REGISTER` | `true` để cho phép đăng ký công khai |

## ESP32

Cấu hình `OTA_SERVER_HOST` và `OTA_DEVICE_ID` trong `firmware/bytra_ota/cau_hinh_ota.h` — Device ID phải khớp với registry trên server.

## License

Private — Bytra Technology
