# SMART IoT Environment Monitoring System

**ESP32 | DHT11 | MQTT | NODE-RED**  
RP-Kigali College — Year 4 Embedded System Development Practical Project

This project is a **real working** temperature and humidity dashboard. Sensor values come from your ESP32 over MQTT. There is **no fake/simulated live data** in the dashboard flow.

**MQTT authentication:** this setup uses a broker **without username and without password** (anonymous access), as required for your lab setup.

---

## What you get

| Deliverable | Location |
|---|---|
| **Dark MQTT web dashboard (recommended UI)** | `dashboard/` → run `npm start` → http://127.0.0.1:5500 |
| Importable Node-RED flow | `flows/iot-dashboard-flow.json` |
| Function node JavaScript (reference) | `functions/*.js` |
| ESP32 Arduino firmware | `esp32/dht11_mqtt_monitor/dht11_mqtt_monitor.ino` |
| Mosquitto anonymous config | `docs/mosquitto-anonymous.conf` |
| MQTT connection test script | `docs/mqtt-publish-test.ps1` |

### Run the dark dashboard (port 5500)

```powershell
cd C:\Users\USER\dht11-monitoring
npm start
```

Open **http://127.0.0.1:5500**

Requires Mosquitto on `127.0.0.1:1883` with **no username/password**. The page bridges MQTT over a local WebSocket (no broker password in the UI).

### Host on Vercel (access from phone)

See **[docs/VERCEL-HOSTING.md](docs/VERCEL-HOSTING.md)**.

```powershell
npm i -g vercel
vercel login
vercel --prod
```

For phone/Vercel, ESP32 must publish to `broker.emqx.io:1883` (no user/pass). Dashboard uses `wss://broker.emqx.io:8084/mqtt`.

---

## Architecture

```
DHT11 → ESP32 → Wi-Fi → MQTT Broker (port 1883, no auth)
                              ↓
                    Node-RED (MQTT In)
                              ↓
              Validate → Classify → Dashboard widgets
                              ↓
            http://localhost:1880/dashboard
```

### MQTT topics

| Topic | Purpose |
|---|---|
| `rpcollege/esp32/#` | Dashboard subscription (all device topics) |
| `rpcollege/esp32/data` | Primary JSON payload (used by gauges/charts/table) |
| `rpcollege/esp32/temperature` | Temperature only |
| `rpcollege/esp32/humidity` | Humidity only |
| `rpcollege/esp32/status` | Heartbeat / status |

### Expected JSON (exact properties)

```json
{
  "device": "ESP32",
  "temperature": 28.5,
  "humidity": 65.0,
  "wifi": "connected",
  "mqtt": "connected",
  "status": "NORMAL"
}
```

Publish interval: **every 5 seconds**.

---

## 1. Install required software

### A. Node.js and Node-RED

1. Install Node.js LTS from https://nodejs.org  
2. Open PowerShell and install Node-RED globally:

```powershell
npm install -g --unsafe-perm node-red
```

3. Start Node-RED:

```powershell
node-red
```

4. Open the editor: http://localhost:1880

### B. FlowFuse Dashboard (Node-RED Dashboard 2)

In the Node-RED editor:

1. Menu (☰) → **Manage palette** → **Install**
2. Search for: `@flowfuse/node-red-dashboard`
3. Click **Install**

Or from PowerShell (with Node-RED stopped):

```powershell
cd $env:USERPROFILE\.node-red
npm install @flowfuse/node-red-dashboard
```

Then start Node-RED again.

**Required package:** `@flowfuse/node-red-dashboard` (FlowFuse Dashboard / Dashboard 2)

### C. MQTT broker (Mosquitto) — no username / no password

1. Download and install Eclipse Mosquitto: https://mosquitto.org/download/  
2. Copy the project config:

```powershell
copy C:\Users\USER\dht11-monitoring\docs\mosquitto-anonymous.conf C:\Program` Files\mosquitto\mosquitto-anonymous.conf
```

3. Important lines in that config:

```
listener 1883
allow_anonymous true
```

`allow_anonymous true` means **no username and no password**.

4. Start Mosquitto with that config (run PowerShell as Administrator if needed):

```powershell
cd "C:\Program Files\mosquitto"
.\mosquitto.exe -c mosquitto-anonymous.conf -v
```

Leave this window open while testing.

5. Confirm the broker accepts anonymous clients (no `-u` / `-P`):

```powershell
mosquitto_sub -h 127.0.0.1 -p 1883 -t "rpcollege/esp32/#" -v
```

---

## 2. Where to enter MQTT broker settings (Node-RED)

**Do not invent credentials.** For this project the broker has **empty** username and password.

1. Import the flow (section 3).
2. Double-click the **MQTT In** node (`MQTT In: rpcollege/esp32/#`).
3. Click the pencil icon next to the broker.
4. Set:

| Field | Value |
|---|---|
| Server | `127.0.0.1` if Node-RED and Mosquitto are on the same PC |
| Port | `1883` |
| Username | **leave blank** |
| Password | **leave blank** |
| Enable secure (TLS) connection | **unchecked** (lab default) |

5. Click **Update** → **Done** → **Deploy**.

If Node-RED runs on the same PC as Mosquitto, use `127.0.0.1`.  
If they are on different machines, use the broker PC’s LAN IP (example: `192.168.1.10`).

**ESP32 cannot use `127.0.0.1`.** On the ESP32, set `MQTT_BROKER` to your PC’s LAN IP.

---

## 3. Import the Node-RED flow

1. Open http://localhost:1880  
2. Menu (☰) → **Import**  
3. Choose **select a file to import**  
4. Select: `flows/iot-dashboard-flow.json`  
5. Click **Import**  
6. Open the MQTT broker config and confirm host/port (username/password blank)  
7. Click **Deploy**

### Open the dashboard

```
http://localhost:1880/dashboard
```

Dashboard title: **SMART IoT ENVIRONMENT MONITORING SYSTEM**  
Subtitle: **ESP32 | DHT11 | MQTT | NODE-RED**

---

## 4. Dashboard sections (what the flow builds)

1. **System overview** — temperature, humidity, ESP32 status, last update  
2. **Temperature gauge** — °C with Normal / Warning / Critical colours  
3. **Humidity gauge** — 0–100%  
4. **Temperature history chart** — live line chart  
5. **Humidity history chart** — live line chart  
6. **Alerts** — CRITICAL above 35°C, otherwise NORMAL STATUS + history  
7. **Network monitoring** — Wi-Fi, MQTT, ESP32 (separate indicators)  
8. **Hardware status** — Green / Yellow / Red LED + Buzzer state  
9. **Sensor data table** — latest records first  

### Temperature thresholds

| Range | Level |
|---|---|
| Below 30°C | Normal (green) |
| 30°C to 35°C | Warning (yellow) |
| Above 35°C | Critical (red) + alert + buzzer |

### ESP32 offline detection

- Valid messages refresh a heartbeat timestamp.  
- If **no new data for 15 seconds**, ESP32 is marked **OFFLINE** (red).  
- Broker connected ≠ ESP32 online.  
- When messages return, status restores automatically.

### Validation

- Missing/invalid temperature or humidity → gauges are **not** updated.  
- Sensor error is shown and logged in Debug.

---

## 5. Configure and flash the ESP32

File: `esp32/dht11_mqtt_monitor/dht11_mqtt_monitor.ino`

### Libraries (Arduino IDE → Library Manager)

- DHT sensor library (Adafruit)  
- Adafruit Unified Sensor  
- PubSubClient  
- ArduinoJson  

### Edit these lines before upload

```cpp
const char* WIFI_SSID     = "YOUR_WIFI_SSID";
const char* WIFI_PASSWORD = "YOUR_WIFI_PASSWORD";
const char* MQTT_BROKER   = "192.168.1.10";  // your PC LAN IP
const uint16_t MQTT_PORT  = 1883;
```

MQTT connect is **anonymous** (no username/password in firmware).

### Wiring (default)

| DHT11 | ESP32 |
|---|---|
| VCC | 3.3V (or 5V if your module requires it) |
| DATA | GPIO 4 |
| GND | GND |

Optional LEDs/buzzer pins are defined at the top of the sketch.

### Upload

1. Select board: **ESP32 Dev Module**  
2. Select the correct COM port  
3. Upload  
4. Open Serial Monitor at **115200** baud  
5. Confirm Wi-Fi connected and `MQTT connected (anonymous)`  
6. Confirm JSON publishes every 5 seconds  

---

## 6. Function node JavaScript (already inside the flow)

Reference copies are also in `functions/`:

| File | Role |
|---|---|
| `validate-sensor-data.js` | Reject invalid temp/humidity |
| `classify-temperature.js` | Normal / Warning / Critical |
| `process-alerts.js` | Critical alert + history |
| `hardware-status.js` | LED / buzzer mapping |
| `esp32-watchdog.js` | 15s offline detection |
| `update-history-table.js` | Latest 50 table rows |

You do **not** need to paste these manually if you imported the flow JSON.

---

## 7. Security notes (dashboard / broker)

- This lab broker uses **no MQTT username/password**. That is intentional for classroom simplicity.  
- **Do not** put MQTT passwords on the dashboard UI.  
- **Do not** screenshot credentials (there should be none for MQTT).  
- Keep Mosquitto on your local LAN only. Do not port-forward 1883 to the Internet while `allow_anonymous true`.  
- For a production system you would enable Mosquitto users, TLS, and Node-RED adminAuth.  
- Optional Node-RED editor password (`settings.js` → `adminAuth`) protects the editor, not MQTT.

---

## 8. Testing checklist

| # | Test | How to verify |
|---|---|---|
| 1 | ESP32 Wi-Fi | Serial Monitor shows IP address |
| 2 | ESP32 MQTT | Serial shows `MQTT connected (anonymous)` |
| 3 | Broker receives data | `mosquitto_sub -h 127.0.0.1 -t rpcollege/esp32/# -v` |
| 4 | Dashboard updates every 5s | Temperature/humidity cards refresh |
| 5 | Warning | Warm sensor / hand near DHT11 until ≥ 30°C |
| 6 | Critical alert | Above 35°C → CRITICAL TEMPERATURE ALERT |
| 7 | Graphs update | New points every ~5s |
| 8 | ESP32 offline | Unplug ESP32 → after 15s status OFFLINE |
| 9 | MQTT reconnect | Restart Mosquitto → ESP32 and Node-RED reconnect |
| 10 | Responsive UI | Open dashboard on phone browser (same LAN IP:1880/dashboard) |

### Broker-only connection test (optional)

To confirm Node-RED ↔ Mosquitto before flashing ESP32:

```powershell
cd C:\Users\USER\dht11-monitoring
powershell -File .\docs\mqtt-publish-test.ps1 -Temperature 28.5 -Humidity 65
powershell -File .\docs\mqtt-publish-test.ps1 -Temperature 36.2 -Humidity 70 -Status CRITICAL
```

Use ESP32 live data for the actual practical demonstration.

---

## 9. Troubleshooting

| Problem | Fix |
|---|---|
| MQTT node shows disconnected | Start Mosquitto; check host `127.0.0.1` port `1883`; username/password must be empty |
| ESP32 connects Wi-Fi but not MQTT | Set `MQTT_BROKER` to PC LAN IP (not 127.0.0.1); allow port 1883 in Windows Firewall |
| Dashboard empty | Deploy flow; open `/dashboard`; confirm Debug shows valid JSON |
| Gauges not updating | Invalid JSON or NaN from DHT11 — check Serial Monitor and Debug Sensor Error |
| ESP32 always offline | Messages not arriving; topic must be `rpcollege/esp32/data`; interval 5s; timeout is 15s |
| Palette missing gauges/charts | Install `@flowfuse/node-red-dashboard` and restart Node-RED |
| Import errors on ui-* nodes | Dashboard 2 package not installed |
| `Connection refused` on publish | Mosquitto not running or wrong port |

### Windows Firewall (ESP32 on same Wi-Fi)

Allow inbound TCP **1883** for Mosquitto, or temporarily allow the app when Windows asks.

Find your PC LAN IP:

```powershell
ipconfig
```

Use the IPv4 address of the Wi-Fi adapter in the ESP32 `MQTT_BROKER` setting.

---

## 10. Demo order for your practical

1. Start Mosquitto (anonymous).  
2. Start Node-RED and open the dashboard.  
3. Power the ESP32 with DHT11.  
4. Show Serial Monitor connecting to Wi-Fi and MQTT.  
5. Show live temperature and humidity updating every 5 seconds.  
6. Show charts and history table filling.  
7. Demonstrate warning/critical by warming the sensor.  
8. Unplug ESP32 and show offline detection after 15 seconds.  
9. Reconnect and show automatic recovery.  

---

## Project file map

```
dht11-monitoring/
├── README.md
├── flows/
│   └── iot-dashboard-flow.json
├── functions/
│   ├── validate-sensor-data.js
│   ├── classify-temperature.js
│   ├── process-alerts.js
│   ├── hardware-status.js
│   ├── esp32-watchdog.js
│   └── update-history-table.js
├── esp32/
│   └── dht11_mqtt_monitor/
│       └── dht11_mqtt_monitor.ino
└── docs/
    ├── mosquitto-anonymous.conf
    └── mqtt-publish-test.ps1
```
