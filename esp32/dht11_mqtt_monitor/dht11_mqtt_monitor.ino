/*
 * SMART IoT Environment Monitoring System
 * RP-Kigali College — Year 4 Embedded System Development
 *
 * Hardware : ESP32 + DHT11
 * Protocol : MQTT (NO username / NO password)
 * Interval : Publish every 5 seconds
 *
 * MQTT Topics:
 *   rpcollege/esp32/data          (JSON — primary dashboard feed)
 *   rpcollege/esp32/temperature   (numeric)
 *   rpcollege/esp32/humidity      (numeric)
 *   rpcollege/esp32/status        (heartbeat JSON)
 *
 * Libraries (Arduino Library Manager):
 *   - DHT sensor library          by Adafruit
 *   - Adafruit Unified Sensor
 *   - PubSubClient                by Nick O'Leary
 *   - ArduinoJson                 by Benoit Blanchon
 */

#include <WiFi.h>
#include <PubSubClient.h>
#include <ArduinoJson.h>
#include <DHT.h>

// ===================== USER SETTINGS =====================
// Put YOUR Wi-Fi name and password here (NOT MQTT credentials)
const char* WIFI_SSID     = "YOUR_WIFI_SSID";
const char* WIFI_PASSWORD = "YOUR_WIFI_PASSWORD";

// MQTT broker — NO username, NO password
// Local lab: use your PC LAN IP (example 192.168.1.10), port 1883
// Phone / Vercel dashboard: use public broker below (same topics)
const char* MQTT_BROKER   = "broker.emqx.io";  // public anonymous broker for Vercel/phone
const uint16_t MQTT_PORT  = 1883;
const char* MQTT_CLIENT_ID = "esp32-dht11-rpcollege";

// Pin wiring: DHT11 DATA → GPIO 4 (change if needed)
#define DHTPIN   4
#define DHTTYPE  DHT11

// Optional hardware indicators (change pins to match your wiring)
#define LED_GREEN   2     // Wi-Fi + MQTT connected
#define LED_YELLOW  15    // Temperature warning 30–35°C
#define LED_RED     16    // Critical temperature > 35°C
#define BUZZER_PIN  17    // Critical alarm

// Temperature thresholds (°C)
const float TEMP_WARNING  = 30.0;
const float TEMP_CRITICAL = 35.0;

const unsigned long PUBLISH_INTERVAL_MS = 5000;  // 5 seconds
// =========================================================

DHT dht(DHTPIN, DHTTYPE);
WiFiClient wifiClient;
PubSubClient mqtt(wifiClient);

unsigned long lastPublish = 0;

const char* TOPIC_DATA = "rpcollege/esp32/data";
const char* TOPIC_TEMP = "rpcollege/esp32/temperature";
const char* TOPIC_HUM  = "rpcollege/esp32/humidity";
const char* TOPIC_STAT = "rpcollege/esp32/status";

void setOutputs(float temperature, bool wifiOk, bool mqttOk) {
  bool warning  = (temperature >= TEMP_WARNING && temperature <= TEMP_CRITICAL);
  bool critical = (temperature > TEMP_CRITICAL);

  digitalWrite(LED_GREEN,  (wifiOk && mqttOk) ? HIGH : LOW);
  digitalWrite(LED_YELLOW, warning ? HIGH : LOW);
  digitalWrite(LED_RED,    critical ? HIGH : LOW);
  digitalWrite(BUZZER_PIN, critical ? HIGH : LOW);
}

void connectWiFi() {
  if (WiFi.status() == WL_CONNECTED) return;

  Serial.print("Connecting Wi-Fi: ");
  Serial.println(WIFI_SSID);
  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);

  unsigned long start = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - start < 20000) {
    delay(500);
    Serial.print(".");
  }
  Serial.println();

  if (WiFi.status() == WL_CONNECTED) {
    Serial.print("Wi-Fi connected. IP: ");
    Serial.println(WiFi.localIP());
  } else {
    Serial.println("Wi-Fi connection FAILED");
  }
}

void connectMQTT() {
  if (mqtt.connected()) return;
  if (WiFi.status() != WL_CONNECTED) return;

  Serial.print("Connecting MQTT broker ");
  Serial.print(MQTT_BROKER);
  Serial.print(":");
  Serial.println(MQTT_PORT);

  // Anonymous connect — NO username, NO password
  if (mqtt.connect(MQTT_CLIENT_ID)) {
    Serial.println("MQTT connected (anonymous)");
    StaticJsonDocument<128> doc;
    doc["device"] = "ESP32";
    doc["wifi"] = "connected";
    doc["mqtt"] = "connected";
    doc["status"] = "ONLINE";
    char buf[128];
    serializeJson(doc, buf);
    mqtt.publish(TOPIC_STAT, buf, false);
  } else {
    Serial.print("MQTT connect failed, rc=");
    Serial.println(mqtt.state());
  }
}

String classifyStatus(float t) {
  if (t > TEMP_CRITICAL) return "CRITICAL";
  if (t >= TEMP_WARNING) return "WARNING";
  return "NORMAL";
}

void publishReading() {
  float humidity = dht.readHumidity();
  float temperature = dht.readTemperature(); // Celsius

  bool wifiOk = (WiFi.status() == WL_CONNECTED);
  bool mqttOk = mqtt.connected();

  if (isnan(humidity) || isnan(temperature)) {
    Serial.println("DHT11 read failed — not publishing invalid data");
    setOutputs(0, wifiOk, mqttOk);
    return;
  }

  String status = classifyStatus(temperature);
  setOutputs(temperature, wifiOk, mqttOk);

  StaticJsonDocument<256> doc;
  doc["device"] = "ESP32";
  doc["temperature"] = round(temperature * 10.0) / 10.0;
  doc["humidity"] = round(humidity * 10.0) / 10.0;
  doc["wifi"] = wifiOk ? "connected" : "disconnected";
  doc["mqtt"] = mqttOk ? "connected" : "disconnected";
  doc["status"] = status;

  char payload[256];
  serializeJson(doc, payload, sizeof(payload));

  if (!mqttOk) {
    Serial.println("MQTT not connected — skip publish");
    return;
  }

  bool ok = mqtt.publish(TOPIC_DATA, payload, false);
  mqtt.publish(TOPIC_TEMP, String(temperature, 1).c_str(), false);
  mqtt.publish(TOPIC_HUM, String(humidity, 1).c_str(), false);
  mqtt.publish(TOPIC_STAT, payload, false);

  Serial.print("Published (");
  Serial.print(ok ? "OK" : "FAIL");
  Serial.print("): ");
  Serial.println(payload);
}

void setup() {
  Serial.begin(115200);
  delay(500);
  Serial.println();
  Serial.println("ESP32 DHT11 MQTT Monitor — RP College");

  pinMode(LED_GREEN, OUTPUT);
  pinMode(LED_YELLOW, OUTPUT);
  pinMode(LED_RED, OUTPUT);
  pinMode(BUZZER_PIN, OUTPUT);
  digitalWrite(LED_GREEN, LOW);
  digitalWrite(LED_YELLOW, LOW);
  digitalWrite(LED_RED, LOW);
  digitalWrite(BUZZER_PIN, LOW);

  dht.begin();
  mqtt.setServer(MQTT_BROKER, MQTT_PORT);
  mqtt.setKeepAlive(30);

  connectWiFi();
  connectMQTT();
}

void loop() {
  if (WiFi.status() != WL_CONNECTED) {
    connectWiFi();
  }

  if (!mqtt.connected()) {
    connectMQTT();
  } else {
    mqtt.loop();
  }

  unsigned long now = millis();
  if (now - lastPublish >= PUBLISH_INTERVAL_MS) {
    lastPublish = now;
    publishReading();
  }
}
