# Connect ESP32 to a new Wi‑Fi **without changing Arduino code**

Your sketch uses **WiFiManager**.  
Wi‑Fi name and password are saved in ESP32 flash. You set them from your **phone**, not from Arduino IDE.

---

## First time (or when Wi‑Fi fails)

### Step 1 — Power the ESP32

Upload the sketch **once**, then power the board.

### Step 2 — On your phone, open Wi‑Fi settings

Join this temporary network:

| Item | Value |
|---|---|
| Wi‑Fi name (SSID) | `ESP32-DHT11-Setup` |
| Password | `12345678` |

OLED may show: `WiFi SETUP MODE` / `ESP32-DHT11-Setup`.

### Step 3 — Open the setup page

Usually the phone opens a captive portal automatically.

If not, open the browser and go to:

**http://192.168.4.1**

### Step 4 — Choose your real Wi‑Fi

1. Tap **Configure WiFi** (or similar).
2. Select your home/campus Wi‑Fi from the list.
3. Enter that Wi‑Fi password.
4. Tap **Save**.

### Step 5 — Wait

ESP32 reboots, joins your Wi‑Fi, then connects MQTT to `broker.emqx.io` (no MQTT username/password).

Serial Monitor (115200) should show:

```text
Wi-Fi OK. SSID=... IP=...
MQTT connected (anonymous)
Published OK {...}
```

Dashboard (local or Vercel) will then show live DHT11 data.

---

## Change to a **new** Wi‑Fi later (still no code edit)

1. Press and **hold the button on GPIO 19 for 3 seconds**.
2. Yellow LED turns on / OLED shows Wi‑Fi setup.
3. On phone, join again: `ESP32-DHT11-Setup` / `12345678`.
4. Open http://192.168.4.1 and save the new Wi‑Fi.

---

## Button summary (GPIO 19)

| Action | Result |
|---|---|
| Short press | Mute / unmute buzzer |
| Hold 3 seconds | Erase saved Wi‑Fi → open setup portal |

---

## Arduino IDE — install WiFiManager once

**Sketch → Include Library → Manage Libraries** → search:

`WiFiManager` by **tzapu** → Install

(Also keep: DHT, Unified Sensor, PubSubClient, ArduinoJson, Adafruit GFX, SSD1306)

---

## You do **not** need to edit these in code anymore

```cpp
// OLD way (removed):
// WIFI_SSID = "...."
// WIFI_PASSWORD = "...."
```

Only upload again if you change pins, MQTT broker, or program logic.

---

## Troubleshooting

| Problem | Fix |
|---|---|
| Cannot see `ESP32-DHT11-Setup` | Hold button 3s; wait ~5s; move closer to ESP32 |
| Portal does not open | Browser → http://192.168.4.1 |
| Wrong Wi‑Fi password | Hold button 3s and configure again |
| Wi‑Fi OK but no dashboard data | Check MQTT topics `rpcollege/esp32/#` and broker `broker.emqx.io` |
| Campus Wi‑Fi needs login page | Use a phone hotspot for the demo |
