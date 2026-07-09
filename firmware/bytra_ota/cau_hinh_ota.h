#ifndef CAU_HINH_OTA_H
#define CAU_HINH_OTA_H

// WiFi
#define WIFI_SSID     "OcTieu"
#define WIFI_PASSWORD "Myquyenn@@4615@@"

// Server Bytra OTA (IP máy chạy npm run dev / VPS)
#define OTA_SERVER_HOST "192.168.1.249"
#define OTA_SERVER_PORT 5000

// Trùng mã device khi upload trên web
#define OTA_DEVICE_ID "bytrakit-access-control"

#define OTA_META_PATH     "/api/firmware/latest?device=" OTA_DEVICE_ID
#define OTA_DOWNLOAD_PATH "/api/firmware/download?device=" OTA_DEVICE_ID

// Chỉ hiển thị trên OLED — version thật do server tự tăng khi upload
#define FIRMWARE_VERSION "1.0.0"

#endif
