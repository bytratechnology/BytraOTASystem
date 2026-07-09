/**
 * Bytra Kit — Bai OTA (kiem tra + tu nap firmware)
 *
 * Nut 1: kiem tra version tren server
 * Nut 2: tai .bin + nap OTA (HTTPUpdate)
 * Nut 3: reset trang thai OLED/LED
 *
 * Can:
 *  - cau_hinh_ota.h (WiFi, host, port, device, version)
 *  - khoi_tao_bytra_kit_access_control.h (pin LED/nut/OLED — lay tu kit)
 *  - Thu vien: ArduinoJson 7, Adafruit SH110X/GFX, ESP32 core (HTTPUpdate)
 */

#include <Arduino.h>
#include <WiFi.h>
#include <HTTPClient.h>
#include <HTTPUpdate.h>
#include <ArduinoJson.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SH110X.h>

#include "khoi_tao_bytra_kit_access_control.h"
#include "cau_hinh_ota.h"

Adafruit_SH1106G display(128, 64, &Wire, -1);

bool can_oled = false;
bool san_sang_nap = false;  // Nut 1 OK -> Nut 2 duoc nap
String ota_status = "Cho OTA...";
String remote_version = "-";
String remote_note = "";

String meta_url() {
  return String("http://") + OTA_SERVER_HOST + ":" + OTA_SERVER_PORT + OTA_META_PATH;
}

String download_url() {
  return String("http://") + OTA_SERVER_HOST + ":" + OTA_SERVER_PORT + OTA_DOWNLOAD_PATH;
}

String loi_http_text(int code) {
  if (code == -1) return "Server tu choi";
  if (code == -4) return "Mat WiFi";
  if (code == -5) return "Mat ket noi";
  if (code == -11) return "Timeout (-11)";
  if (code > 0) return "HTTP " + String(code);
  return "Loi " + String(code);
}

/** GET co retry — timeout dai cho MongoDB lan dau */
int http_get_retry(const char* path, String& outBody, int lanThu = 3) {
  const uint32_t timeoutMs = 30000;

  for (int i = 0; i < lanThu; i++) {
    if (WiFi.status() != WL_CONNECTED) {
      return -4;
    }

    WiFiClient client;
    client.setTimeout(timeoutMs / 1000);

    HTTPClient http;
    if (!http.begin(client, OTA_SERVER_HOST, OTA_SERVER_PORT, path)) {
      return -7;
    }
    http.setTimeout(timeoutMs);
    http.setReuse(false);
    http.addHeader("Connection", "close");

    Serial.printf("GET http://%s:%d%s (lan %d)\n", OTA_SERVER_HOST, OTA_SERVER_PORT, path, i + 1);

    int code = http.GET();
    if (code == 200) {
      outBody = http.getString();
      http.end();
      return 200;
    }

    Serial.printf("  -> %d (%s)\n", code, loi_http_text(code).c_str());
    http.end();

    if (code == 404) {
      return code;
    }
    delay(1500);
  }
  return -11;
}

bool doc_nut_nhan_co_chong_doi(uint8_t pin) {
  if (digitalRead(pin) == LOW) {
    delay(20);
    if (digitalRead(pin) == LOW) {
      while (digitalRead(pin) == LOW) {
      }
      delay(20);
      return true;
    }
  }
  return false;
}

void ve_oled() {
  if (!can_oled) {
    return;
  }

  display.clearDisplay();
  display.setTextColor(SH110X_WHITE);
  display.setTextSize(1);

  display.fillRect(0, 0, 128, 12, SH110X_WHITE);
  display.setTextColor(SH110X_BLACK);
  display.setCursor(20, 2);
  display.print("Bytra OTA");
  display.setTextColor(SH110X_WHITE);

  display.setCursor(0, 16);
  display.printf("WiFi:%s", WiFi.status() == WL_CONNECTED ? "OK" : "LOI");
  display.setCursor(64, 16);
  display.printf("v%s", FIRMWARE_VERSION);

  display.setCursor(0, 28);
  display.printf("Server:%s", OTA_SERVER_HOST);
  display.setCursor(0, 38);
  display.printf("Moi :%s", remote_version.c_str());
  display.setCursor(0, 48);
  display.print(ota_status.substring(0, 21));
  display.setCursor(0, 58);
  display.print("N1:check N2:update");

  display.display();
}

bool ket_noi_wifi() {
  WiFi.mode(WIFI_STA);
  WiFi.setAutoReconnect(true);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);

  Serial.print("Dang ket noi WiFi");
  ota_status = "Ket noi WiFi...";
  ve_oled();

  for (int i = 0; i < 40 && WiFi.status() != WL_CONNECTED; i++) {
    delay(500);
    Serial.print(".");
  }
  Serial.println();

  if (WiFi.status() != WL_CONNECTED) {
    ota_status = "WiFi LOI";
    return false;
  }

  Serial.print("WiFi OK - IP: ");
  Serial.println(WiFi.localIP());
  ota_status = "WiFi OK";
  return true;
}

/** Nut 1: hoi server — khong so sanh version, luon cho Nut 2 nap neu co FW */
bool kiem_tra_firmware_moi() {
  san_sang_nap = false;

  if (WiFi.status() != WL_CONNECTED && !ket_noi_wifi()) {
    ota_status = "Chua co WiFi";
    return false;
  }

  ota_status = "Checking...";
  ve_oled();

  String payload;
  int code = http_get_retry(OTA_META_PATH, payload, 3);

  if (code != 200) {
    ota_status = loi_http_text(code);
    if (code == -11) {
      ota_status = "Timeout - kiem IP";
    }
    if (code == 404) {
      ota_status = "Chua upload FW";
    }
    Serial.println("Meta that bai. Kiem:");
    Serial.println("  1) npm run dev dang chay");
    Serial.println("  2) OTA_SERVER_HOST dung IP may (ipconfig getifaddr en0)");
    Serial.println("  3) Mac cho phep Node vao mang (Firewall)");
    return false;
  }

  Serial.println(payload);

  JsonDocument doc;
  DeserializationError err = deserializeJson(doc, payload);
  if (err) {
    ota_status = "JSON loi";
    return false;
  }

  remote_version = String(doc["version"] | "-");
  remote_version.trim();
  remote_note = String(doc["note"] | doc["releaseNotes"] | "");
  bool available = doc["available"] | false;

  if (!available || remote_version == "-" || remote_version.length() == 0) {
    ota_status = "Khong co FW";
    return false;
  }

  san_sang_nap = true;
  ota_status = "Bam N2 nap";
  digitalWrite(PIN_LED_YELLOW, HIGH);
  Serial.printf("Server v%s (local v%s)\n", remote_version.c_str(), FIRMWARE_VERSION);
  return true;
}

void tien_trinh_ota(size_t da_tai, size_t tong) {
  if (tong == 0) {
    return;
  }
  int phan_tram = (int)((da_tai * 100) / tong);
  ota_status = "Tai " + String(phan_tram) + "%";
  if (phan_tram % 5 == 0) {
    ve_oled();
    Serial.printf("OTA %d%% (%u/%u)\n", phan_tram, (unsigned)da_tai, (unsigned)tong);
  }
}

/** Tai .bin tu /download?device=... roi nap flash + reboot */
bool cap_nhat_ota() {
  if (WiFi.status() != WL_CONNECTED) {
    ota_status = "Chua co WiFi";
    return false;
  }

  ota_status = "Dang OTA...";
  digitalWrite(PIN_LED_YELLOW, HIGH);
  digitalWrite(PIN_LED_GREEN, LOW);
  digitalWrite(PIN_LED_RED, LOW);
  ve_oled();

  WiFiClient client;
  client.setTimeout(120);
  httpUpdate.rebootOnUpdate(true);
  httpUpdate.onProgress(tien_trinh_ota);

  String url = download_url();
  Serial.println("Download: " + url);

  httpUpdate.setFollowRedirects(HTTPC_FORCE_FOLLOW_REDIRECTS);
  t_httpUpdate_return ret = httpUpdate.update(client, url);

  switch (ret) {
  case HTTP_UPDATE_FAILED:
    ota_status = "OTA that bai";
    digitalWrite(PIN_LED_RED, HIGH);
    digitalWrite(PIN_LED_YELLOW, LOW);
    Serial.printf("Error (%d): %s\n", httpUpdate.getLastError(),
                  httpUpdate.getLastErrorString().c_str());
    return false;

  case HTTP_UPDATE_NO_UPDATES:
    ota_status = "Khong co update";
    digitalWrite(PIN_LED_YELLOW, LOW);
    return false;

  case HTTP_UPDATE_OK:
    ota_status = "OTA OK!";
    digitalWrite(PIN_LED_GREEN, HIGH);
    digitalWrite(PIN_LED_YELLOW, LOW);
    return true;
  }

  return false;
}

void setup() {
  Serial.begin(115200);
  delay(500);

  khoi_tao_bytra_kit_access_control();

  if (display.begin(OLED_I2C_ADDR, true)) {
    can_oled = true;
  }

  Serial.println("Bytra OTA + tu nap firmware");
  Serial.printf("Device: %s\n", OTA_DEVICE_ID);
  Serial.printf("Firmware: %s\n", FIRMWARE_VERSION);
  Serial.println("Nut 1: Kiem tra | Nut 2: Nap OTA | Nut 3: Reset TT");

  ve_oled();

  if (!ket_noi_wifi()) {
    Serial.println("Sua WIFI / OTA_SERVER_HOST trong cau_hinh_ota.h");
  }

  ve_oled();
  digitalWrite(PIN_BUZZER, HIGH);
  delay(80);
  digitalWrite(PIN_BUZZER, LOW);
}

void loop() {
  if (doc_nut_nhan_co_chong_doi(PIN_BUTTON_1)) {
    kiem_tra_firmware_moi();
    ve_oled();
  }

  if (doc_nut_nhan_co_chong_doi(PIN_BUTTON_2)) {
    if (!san_sang_nap) {
      ota_status = "Bam N1 truoc";
      ve_oled();
    } else {
      digitalWrite(PIN_BUZZER, HIGH);
      delay(100);
      digitalWrite(PIN_BUZZER, LOW);
      cap_nhat_ota();
      san_sang_nap = false;
      ve_oled();
    }
  }

  if (doc_nut_nhan_co_chong_doi(PIN_BUTTON_3)) {
    ota_status = "Cho OTA...";
    san_sang_nap = false;
    digitalWrite(PIN_LED_RED, LOW);
    digitalWrite(PIN_LED_YELLOW, LOW);
    digitalWrite(PIN_LED_GREEN, WiFi.status() == WL_CONNECTED);
    ve_oled();
  }

  delay(50);
}
