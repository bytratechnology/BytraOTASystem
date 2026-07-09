/**
 * Bytra OTA — copy 2 file: cau_hinh_ota.h + bytra_ota.ino
 *
 * Dự án khác:
 *   1) Copy 2 file vào thư mục sketch
 *   2) Đặt BYTRA_OTA_STANDALONE = 0 trong cau_hinh_ota.h
 *   3) Trong setup(): bytraOtaBegin(true);
 *   4) Trong loop():  bytraOtaLoop();
 *
 * Nút: N1 kiểm tra | N2 tự kiểm tra + nạp | N3 reset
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

static bool oled_ok = false;
static bool san_sang_nap = false;
static String ota_msg = "Bam N1/N2";
static String ver_server = "-";

static bool nut(uint8_t pin) {
  if (digitalRead(pin) != LOW) return false;
  delay(20);
  if (digitalRead(pin) != LOW) return false;
  while (digitalRead(pin) == LOW) {}
  delay(20);
  return true;
}

static int http_get(const char* path, String& body) {
  for (int i = 0; i < 3; i++) {
    if (WiFi.status() != WL_CONNECTED) return -4;
    WiFiClient c;
    c.setTimeout(30);
    HTTPClient h;
    if (!h.begin(c, OTA_SERVER_HOST, OTA_SERVER_PORT, path)) return -7;
    h.setTimeout(30000);
    h.addHeader("Connection", "close");
    int code = h.GET();
    if (code == 200) {
      body = h.getString();
      h.end();
      return 200;
    }
    h.end();
    if (code == 404) return 404;
    delay(1000);
  }
  return -11;
}

void bytraOtaVeManHinh() {
  if (!oled_ok) return;
  display.clearDisplay();
  display.setTextColor(SH110X_WHITE);
  display.setTextSize(1);
  display.fillRect(0, 0, 128, 12, SH110X_WHITE);
  display.setTextColor(SH110X_BLACK);
  display.setCursor(24, 2);
  display.print("Bytra OTA");
  display.setTextColor(SH110X_WHITE);
  display.setCursor(0, 16);
  display.printf("WiFi:%s", WiFi.status() == WL_CONNECTED ? "OK" : "--");
  display.setCursor(64, 16);
  display.printf("v%s", FIRMWARE_VERSION);
  display.setCursor(0, 28);
  display.printf("Host:%s", OTA_SERVER_HOST);
  display.setCursor(0, 38);
  display.printf("Moi:%s", ver_server.c_str());
  display.setCursor(0, 48);
  display.print(ota_msg.substring(0, 21));
  display.setCursor(0, 58);
  display.print("N1:check N2:nap");
  display.display();
}

bool bytraOtaKetNoiWifi() {
  WiFi.mode(WIFI_STA);
  WiFi.setAutoReconnect(true);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  ota_msg = "WiFi...";
  bytraOtaVeManHinh();
  for (int i = 0; i < 40 && WiFi.status() != WL_CONNECTED; i++) delay(500);
  if (WiFi.status() != WL_CONNECTED) {
    ota_msg = "WiFi loi";
    return false;
  }
  ota_msg = "WiFi OK";
  return true;
}

bool bytraOtaKiemTra() {
  san_sang_nap = false;
  if (WiFi.status() != WL_CONNECTED && !bytraOtaKetNoiWifi()) return false;

  ota_msg = "Checking...";
  bytraOtaVeManHinh();

  String body;
  int code = http_get(OTA_META_PATH, body);
  if (code != 200) {
    ota_msg = (code == 404) ? "Chua upload" : (code == -11 ? "Timeout" : "Meta loi");
    return false;
  }

  JsonDocument doc;
  if (deserializeJson(doc, body)) {
    ota_msg = "JSON loi";
    return false;
  }

  ver_server = String(doc["version"] | "-");
  ver_server.trim();
  if (!(doc["available"] | false) || ver_server == "-") {
    ota_msg = "Khong co FW";
    return false;
  }

  san_sang_nap = true;
  ota_msg = "Bam N2 nap";
  digitalWrite(PIN_LED_YELLOW, HIGH);
  return true;
}

static void on_progress(size_t cur, size_t total) {
  if (!total) return;
  ota_msg = "Tai " + String((cur * 100) / total) + "%";
  if ((cur * 100 / total) % 10 == 0) bytraOtaVeManHinh();
}

bool bytraOtaCapNhat() {
  if (!san_sang_nap && !bytraOtaKiemTra()) return false;
  if (WiFi.status() != WL_CONNECTED) return false;

  ota_msg = "Dang nap...";
  bytraOtaVeManHinh();

  WiFiClient c;
  c.setTimeout(120);
  httpUpdate.rebootOnUpdate(true);
  httpUpdate.onProgress(on_progress);
  httpUpdate.setFollowRedirects(HTTPC_FORCE_FOLLOW_REDIRECTS);

  String url = String("http://") + OTA_SERVER_HOST + ":" + OTA_SERVER_PORT + OTA_DOWNLOAD_PATH;
  auto ret = httpUpdate.update(c, url);

  if (ret == HTTP_UPDATE_FAILED) {
    ota_msg = "OTA loi";
    san_sang_nap = false;
    digitalWrite(PIN_LED_RED, HIGH);
    return false;
  }
  if (ret == HTTP_UPDATE_NO_UPDATES) {
    ota_msg = "Trung FW";
    san_sang_nap = false;
    return false;
  }
  return true;
}

void bytraOtaReset() {
  san_sang_nap = false;
  ota_msg = "Bam N1/N2";
  digitalWrite(PIN_LED_RED, LOW);
  digitalWrite(PIN_LED_YELLOW, LOW);
  digitalWrite(PIN_LED_GREEN, WiFi.status() == WL_CONNECTED);
}

void bytraOtaBegin(bool ketNoiWifi) {
  pinMode(PIN_BUTTON_1, INPUT_PULLUP);
  pinMode(PIN_BUTTON_2, INPUT_PULLUP);
  pinMode(PIN_BUTTON_3, INPUT_PULLUP);
  if (oled_ok || display.begin(OLED_I2C_ADDR, true)) oled_ok = true;
  bytraOtaReset();
  if (ketNoiWifi) bytraOtaKetNoiWifi();
  bytraOtaVeManHinh();
}

void bytraOtaLoop() {
  if (nut(PIN_BUTTON_1)) {
    bytraOtaKiemTra();
    bytraOtaVeManHinh();
  }
  if (nut(PIN_BUTTON_2)) {
    if (!san_sang_nap) bytraOtaKiemTra();
    if (san_sang_nap) {
      digitalWrite(PIN_BUZZER, HIGH);
      delay(80);
      digitalWrite(PIN_BUZZER, LOW);
      bytraOtaCapNhat();
    }
    bytraOtaVeManHinh();
  }
  if (nut(PIN_BUTTON_3)) {
    bytraOtaReset();
    bytraOtaVeManHinh();
  }
}

#if BYTRA_OTA_STANDALONE
void setup() {
  Serial.begin(115200);
  khoi_tao_bytra_kit_access_control();
  bytraOtaBegin(true);
  digitalWrite(PIN_BUZZER, HIGH);
  delay(80);
  digitalWrite(PIN_BUZZER, LOW);
}

void loop() {
  bytraOtaLoop();
  delay(50);
}
#endif
