# ESP32 wiring (Arduino IDE)

## Pins

| Device | ESP32 GPIO |
|---|---|
| DHT11 DATA | **27** |
| Green LED | **14** |
| Yellow LED | **13** |
| Red LED | **12** |
| Buzzer | **5** |
| Push button | **19** (to GND, internal pull-up) |
| OLED SDA | **21** |
| OLED SCL | **22** |
| OLED VCC | 3.3V |
| OLED GND | GND |
| DHT11 VCC | 3.3V (or 5V if module needs it) |
| DHT11 GND | GND |

## LED / buzzer meaning

| Output | Meaning |
|---|---|
| Green LED | Wi-Fi **and** MQTT connected |
| Yellow LED | Temperature warning (30–35°C) |
| Red LED | Critical temperature (>35°C) |
| Buzzer | Critical alarm (press button on GPIO 19 to mute) |

## MQTT (no username / password)

```cpp
MQTT_BROKER = "broker.emqx.io"
MQTT_PORT   = 1883
```

Anonymous connect — matches Vercel / phone dashboard:

`wss://broker.emqx.io:8084/mqtt`

Topics:

- `rpcollege/esp32/data`
- `rpcollege/esp32/temperature`
- `rpcollege/esp32/humidity`
- `rpcollege/esp32/status`

## Arduino IDE libraries

1. DHT sensor library (Adafruit)
2. Adafruit Unified Sensor
3. PubSubClient
4. ArduinoJson
5. Adafruit GFX Library
6. Adafruit SSD1306

## Before upload

1. Install **WiFiManager** (tzapu) + other libraries listed in the `.ino` header
2. Board: **ESP32 Dev Module**
3. Upload once — **no Wi‑Fi SSID/password in code**
4. On phone join `ESP32-DHT11-Setup` / `12345678` → open http://192.168.4.1 → save your Wi‑Fi
5. Serial Monitor **115200**: `MQTT connected (anonymous)` and JSON every 5 seconds

See **WIFI-SETUP-NO-CODE-CHANGE.md** for full phone setup steps.
Hold button **GPIO 19 for 3 seconds** anytime to set a new Wi‑Fi.
