/*
 * SMART IoT Environment Monitoring System
 * RP-Kigali College — Year 4 Embedded System Development
 *
 * Hardware : ESP32 + DHT11 + OLED + LEDs + Buzzer + Button
 * Protocol : MQTT — NO username, NO password (anonymous)
 * Interval : Publish every 5 seconds → dashboard (local / Vercel)
 *
 * ===================== PIN MAP =====================
 *  DHT11 DATA     → GPIO 27
 *  Green LED      → GPIO 14   (Wi-Fi + MQTT connected)
 *  Yellow LED     → GPIO 13   (Temp warning 30–35°C)
 *  Red LED        → GPIO 12   (Critical temp > 35°C)
 *  Buzzer         → GPIO 5    (Critical alarm)
 *  Push button    → GPIO 19
 *                   SHORT press = mute/unmute buzzer
 *                   HOLD 3 sec  = open Wi-Fi setup portal (new Wi-Fi, no code change)
 *  OLED SDA       → GPIO 21
 *  OLED SCL       → GPIO 22
 * ===================================================
 *
 * WIFI WITHOUT CHANGING CODE:
 *   1) Power ESP32 (or hold button 3s to reset Wi-Fi)
 *   2) On phone, join Wi-Fi:  ESP32-DHT11-Setup
 *      Password:              12345678
 *   3) Browser opens portal (or go to http://192.168.4.1)
 *   4) Choose your Wi-Fi + enter password → Save
 *   5) ESP32 reboots and connects — MQTT starts automatically
 *
 * MQTT Topics:
 *   rpcollege/esp32/data | temperature | humidity | status
 *
 * Arduino Library Manager — install:
 *   - DHT sensor library (Adafruit)
 *   - Adafruit Unified Sensor
 *   - PubSubClient (Nick O'Leary)
 *   - ArduinoJson (Benoit Blanchon)
 *   - Adafruit GFX Library
 *   - Adafruit SSD1306
 *   - WiFiManager (tzapu)          <-- for phone Wi-Fi setup
 */

#include <WiFi.h>
#include <WiFiManager.h>
#include <PubSubClient.h>
#include <ArduinoJson.h>
#include <DHT.h>
#include <Wire.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>

// ===================== USER SETTINGS =====================
// MQTT broker — anonymous (NO username, NO password)
// Vercel / phone dashboard uses the same public broker:
const char* MQTT_BROKER    = "broker.emqx.io";
const uint16_t MQTT_PORT   = 1883;
const char* MQTT_CLIENT_ID = "esp32-dht11-rpcollege";

// SoftAP shown when configuring Wi-Fi from phone (no Arduino edit needed)
const char* SETUP_AP_NAME  = "ESP32-DHT11-Setup";
const char* SETUP_AP_PASS  = "12345678";   // phone joins this temporary network
// =========================================================

#define DHTPIN        27
#define DHTTYPE       DHT11

#define LED_GREEN     14
#define LED_YELLOW    13
#define LED_RED       12
#define BUZZER_PIN    5
#define BTN_PIN       19

#define OLED_SDA      21
#define OLED_SCL      22
#define OLED_ADDR     0x3C
#define SCREEN_WIDTH  128
#define SCREEN_HEIGHT 64

const float TEMP_WARNING  = 30.0;
const float TEMP_CRITICAL = 35.0;

const unsigned long PUBLISH_INTERVAL_MS = 5000;
const unsigned long OLED_REFRESH_MS     = 500;
const unsigned long DEBOUNCE_MS         = 40;
const unsigned long LONG_PRESS_MS       = 3000;  // hold to reset Wi-Fi

const char* TOPIC_DATA = "rpcollege/esp32/data";
const char* TOPIC_TEMP = "rpcollege/esp32/temperature";
const char* TOPIC_HUM  = "rpcollege/esp32/humidity";
const char* TOPIC_STAT = "rpcollege/esp32/status";

DHT dht(DHTPIN, DHTTYPE);
WiFiClient wifiClient;
PubSubClient mqtt(wifiClient);
Adafruit_SSD1306 display(SCREEN_WIDTH, SCREEN_HEIGHT, &Wire, -1);
WiFiManager wifiManager;

unsigned long lastPublish = 0;
unsigned long lastOled    = 0;

float lastTemp = NAN;
float lastHum  = NAN;
String lastStatus = "BOOT";

bool buzzerMuted = false;
bool lastBtnState = HIGH;
unsigned long btnPressStart = 0;
bool longPressHandled = false;

String classifyStatus(float t) {
  if (isnan(t)) return "ERROR";
  if (t > TEMP_CRITICAL) return "CRITICAL";
  if (t >= TEMP_WARNING) return "WARNING";
  return "NORMAL";
}

void setOutputs(float temperature, bool wifiOk, bool mqttOk) {
  bool warning  = (!isnan(temperature) && temperature >= TEMP_WARNING && temperature <= TEMP_CRITICAL);
  bool critical = (!isnan(temperature) && temperature > TEMP_CRITICAL);

  digitalWrite(LED_GREEN,  (wifiOk && mqttOk) ? HIGH : LOW);
  digitalWrite(LED_YELLOW, warning ? HIGH : LOW);
  digitalWrite(LED_RED,    critical ? HIGH : LOW);

  if (critical && !buzzerMuted) digitalWrite(BUZZER_PIN, HIGH);
  else digitalWrite(BUZZER_PIN, LOW);

  if (!critical) buzzerMuted = false;
}

void showBootOLED(const char* line2) {
  display.clearDisplay();
  display.setTextSize(1);
  display.setTextColor(SSD1306_WHITE);
  display.setCursor(0, 0);
  display.println("ESP32 DHT11 MQTT");
  display.setCursor(0, 16);
  display.println(line2);
  display.setCursor(0, 40);
  display.println("WiFi setup AP:");
  display.println(SETUP_AP_NAME);
  display.display();
}

void drawOLED() {
  bool wifiOk = (WiFi.status() == WL_CONNECTED);
  bool mqttOk = mqtt.connected();

  display.clearDisplay();
  display.setTextColor(SSD1306_WHITE);
  display.setTextSize(1);
  display.setCursor(0, 0);
  display.println("IoT DHT11 Monitor");
  display.drawLine(0, 10, 127, 10, SSD1306_WHITE);

  display.setCursor(0, 14);
  display.print("Temp: ");
  if (isnan(lastTemp)) display.print("--.-");
  else display.print(lastTemp, 1);
  display.println(" C");

  display.setCursor(0, 26);
  display.print("Hum : ");
  if (isnan(lastHum)) display.print("--.-");
  else display.print(lastHum, 1);
  display.println(" %");

  display.setCursor(0, 38);
  display.print("Stat: ");
  display.println(lastStatus);

  display.setCursor(0, 50);
  display.print(wifiOk ? "WiFi:OK " : "WiFi:-- ");
  display.print(mqttOk ? "MQTT:OK" : "MQTT:--");
  if (buzzerMuted) display.print(" M");

  display.display();
}

void startWifiConfigPortal() {
  Serial.println("Opening Wi-Fi setup portal...");
  showBootOLED("WiFi SETUP MODE");
  digitalWrite(LED_YELLOW, HIGH);
  digitalWrite(BUZZER_PIN, LOW);

  wifiManager.resetSettings();  // clear saved Wi-Fi
  delay(200);

  wifiManager.setConfigPortalTimeout(180);  // 3 minutes
  wifiManager.setAPStaticIPConfig(IPAddress(192, 168, 4, 1), IPAddress(192, 168, 4, 1), IPAddress(255, 255, 255, 0));

  // Blocks until user saves Wi-Fi on phone, or timeout
  bool ok = wifiManager.startConfigPortal(SETUP_AP_NAME, SETUP_AP_PASS);

  digitalWrite(LED_YELLOW, LOW);

  if (ok) {
    Serial.println("New Wi-Fi saved. Restarting...");
    showBootOLED("WiFi saved! Reboot");
  } else {
    Serial.println("Portal timeout / failed. Restarting...");
    showBootOLED("Setup timeout");
  }
  delay(1000);
  ESP.restart();
}

void connectWiFi() {
  if (WiFi.status() == WL_CONNECTED) return;

  Serial.println("WiFiManager: connecting with saved network...");
  showBootOLED("Connecting Wi-Fi");

  wifiManager.setConfigPortalTimeout(180);
  wifiManager.setConnectTimeout(20);

  // Tries saved credentials first.
  // If none / fail → opens SoftAP portal so you pick Wi-Fi on phone (no code edit).
  bool ok = wifiManager.autoConnect(SETUP_AP_NAME, SETUP_AP_PASS);

  if (ok) {
    Serial.print("Wi-Fi OK. SSID=");
    Serial.print(WiFi.SSID());
    Serial.print(" IP=");
    Serial.println(WiFi.localIP());
    showBootOLED("Wi-Fi connected");
  } else {
    Serial.println("Wi-Fi setup failed / timeout");
    showBootOLED("Wi-Fi FAILED");
  }
}

void handleButton() {
  bool reading = digitalRead(BTN_PIN);  // HIGH = released
  unsigned long now = millis();

  if (reading == LOW && lastBtnState == HIGH) {
    // pressed
    btnPressStart = now;
    longPressHandled = false;
  }

  if (reading == LOW && !longPressHandled && (now - btnPressStart) >= LONG_PRESS_MS) {
    longPressHandled = true;
    Serial.println("Long press → Wi-Fi setup portal");
    startWifiConfigPortal();  // restarts inside
  }

  if (reading == HIGH && lastBtnState == LOW) {
    // released
    unsigned long held = now - btnPressStart;
    if (!longPressHandled && held >= DEBOUNCE_MS && held < LONG_PRESS_MS) {
      buzzerMuted = !buzzerMuted;
      Serial.print("Short press: buzzer muted = ");
      Serial.println(buzzerMuted ? "YES" : "NO");
      if (buzzerMuted) digitalWrite(BUZZER_PIN, LOW);
    }
  }

  lastBtnState = reading;
}

void connectMQTT() {
  if (mqtt.connected()) return;
  if (WiFi.status() != WL_CONNECTED) return;

  Serial.print("MQTT connect (anonymous) ");
  Serial.print(MQTT_BROKER);
  Serial.print(":");
  Serial.println(MQTT_PORT);
  showBootOLED("MQTT connecting");

  // NO username, NO password
  if (mqtt.connect(MQTT_CLIENT_ID)) {
    Serial.println("MQTT connected (anonymous)");
    StaticJsonDocument<192> doc;
    doc["device"] = "ESP32";
    doc["wifi"] = "connected";
    doc["mqtt"] = "connected";
    doc["status"] = "ONLINE";
    char buf[192];
    serializeJson(doc, buf);
    mqtt.publish(TOPIC_STAT, buf, false);
    showBootOLED("MQTT connected");
  } else {
    Serial.print("MQTT failed, rc=");
    Serial.println(mqtt.state());
    showBootOLED("MQTT FAILED");
  }
}

void publishReading() {
  float humidity = dht.readHumidity();
  float temperature = dht.readTemperature();

  bool wifiOk = (WiFi.status() == WL_CONNECTED);
  bool mqttOk = mqtt.connected();

  if (isnan(humidity) || isnan(temperature)) {
    Serial.println("DHT11 read failed — skip publish");
    lastStatus = "ERROR";
    setOutputs(NAN, wifiOk, mqttOk);
    return;
  }

  lastTemp = round(temperature * 10.0) / 10.0;
  lastHum  = round(humidity * 10.0) / 10.0;
  lastStatus = classifyStatus(lastTemp);
  setOutputs(lastTemp, wifiOk, mqttOk);

  StaticJsonDocument<256> doc;
  doc["device"] = "ESP32";
  doc["temperature"] = lastTemp;
  doc["humidity"] = lastHum;
  doc["wifi"] = wifiOk ? "connected" : "disconnected";
  doc["mqtt"] = mqttOk ? "connected" : "disconnected";
  doc["status"] = lastStatus;

  char payload[256];
  serializeJson(doc, payload, sizeof(payload));

  if (!mqttOk) {
    Serial.println("MQTT down — not publishing");
    return;
  }

  bool ok = mqtt.publish(TOPIC_DATA, payload, false);
  char tBuf[16];
  char hBuf[16];
  dtostrf(lastTemp, 0, 1, tBuf);
  dtostrf(lastHum, 0, 1, hBuf);
  mqtt.publish(TOPIC_TEMP, tBuf, false);
  mqtt.publish(TOPIC_HUM, hBuf, false);
  mqtt.publish(TOPIC_STAT, payload, false);

  Serial.print("Published ");
  Serial.print(ok ? "OK " : "FAIL ");
  Serial.println(payload);
}

void setup() {
  Serial.begin(115200);
  delay(400);
  Serial.println();
  Serial.println("========================================");
  Serial.println(" ESP32 DHT11 MQTT — RP-Kigali College");
  Serial.println(" MQTT: anonymous (no user/pass)");
  Serial.println(" Wi-Fi: phone portal (no code edit)");
  Serial.println(" AP name: ESP32-DHT11-Setup");
  Serial.println(" Hold button 3s = new Wi-Fi setup");
  Serial.println("========================================");

  pinMode(LED_GREEN, OUTPUT);
  pinMode(LED_YELLOW, OUTPUT);
  pinMode(LED_RED, OUTPUT);
  pinMode(BUZZER_PIN, OUTPUT);
  pinMode(BTN_PIN, INPUT_PULLUP);

  digitalWrite(LED_GREEN, LOW);
  digitalWrite(LED_YELLOW, LOW);
  digitalWrite(LED_RED, LOW);
  digitalWrite(BUZZER_PIN, LOW);

  Wire.begin(OLED_SDA, OLED_SCL);
  if (!display.begin(SSD1306_SWITCHCAPVCC, OLED_ADDR)) {
    Serial.println("SSD1306 OLED not found (SDA=21 SCL=22)");
  } else {
    showBootOLED("Booting...");
  }

  dht.begin();
  mqtt.setServer(MQTT_BROKER, MQTT_PORT);
  mqtt.setKeepAlive(30);
  mqtt.setBufferSize(512);

  connectWiFi();
  connectMQTT();

  delay(1200);
  publishReading();
  lastPublish = millis();
  drawOLED();
}

void loop() {
  handleButton();

  if (WiFi.status() != WL_CONNECTED) {
    connectWiFi();
  }

  if (!mqtt.connected()) {
    static unsigned long lastMqttTry = 0;
    if (millis() - lastMqttTry > 3000) {
      lastMqttTry = millis();
      connectMQTT();
    }
  } else {
    mqtt.loop();
  }

  unsigned long now = millis();
  if (now - lastPublish >= PUBLISH_INTERVAL_MS) {
    lastPublish = now;
    publishReading();
  }
  if (now - lastOled >= OLED_REFRESH_MS) {
    lastOled = now;
    drawOLED();
  }
}
