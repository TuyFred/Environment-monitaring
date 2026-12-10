# Function node JavaScript reference

All of this code is already embedded in `flows/iot-dashboard-flow.json`.  
Use this file if a Function node was edited by mistake and you need to restore it.

---

## 1. Validate Sensor Data

**Outputs:** 2 (valid / error)

```javascript
const data = msg.payload;

if (!data || typeof data !== 'object') {
    msg.payload = {
        error: true,
        message: 'Invalid payload: expected JSON object',
        raw: msg.payload
    };
    return [null, msg];
}

const temp = Number(data.temperature);
const hum = Number(data.humidity);

const tempValid = Number.isFinite(temp) && temp >= -40 && temp <= 80;
const humValid = Number.isFinite(hum) && hum >= 0 && hum <= 100;

if (!tempValid || !humValid) {
    msg.payload = {
        error: true,
        message: 'Sensor error: temperature or humidity missing/invalid',
        temperature: data.temperature,
        humidity: data.humidity,
        timestamp: new Date().toISOString()
    };
    node.warn(msg.payload.message);
    return [null, msg];
}

const now = new Date();
const record = {
    device: data.device || 'ESP32',
    temperature: Math.round(temp * 10) / 10,
    humidity: Math.round(hum * 10) / 10,
    wifi: (data.wifi || 'unknown').toString().toLowerCase(),
    mqtt: (data.mqtt || 'unknown').toString().toLowerCase(),
    status: (data.status || 'NORMAL').toString().toUpperCase(),
    timestamp: now.toISOString(),
    displayTime: now.toLocaleString(),
    lastSeen: now.getTime()
};

flow.set('lastSensorData', record);
flow.set('lastSeenMs', record.lastSeen);
flow.set('esp32Online', true);
flow.set('sensorError', false);
flow.set('mqttBrokerConnected', true);

msg.payload = record;
msg.topic = 'sensor/valid';
return [msg, null];
```

---

## 2. Classify Temperature

```javascript
const data = msg.payload;
const t = data.temperature;

let level = 'NORMAL';
let color = '#2e7d32';
let label = 'Normal';

if (t > 35) {
    level = 'CRITICAL';
    color = '#c62828';
    label = 'Critical';
} else if (t >= 30) {
    level = 'WARNING';
    color = '#f9a825';
    label = 'Warning';
}

data.tempLevel = level;
data.tempColor = color;
data.tempLabel = label;

flow.set('tempLevel', level);

msg.payload = data;
return msg;
```

---

## 3. Process Temperature Alerts

**Outputs:** 3 (panel / history table / notification)

See embedded code in the flow node `Process Temperature Alerts`.

- Above 35°C → `CRITICAL TEMPERATURE ALERT`
- At or below 35°C → `NORMAL STATUS`
- Alert history kept (max 50)

---

## 4. Hardware Status

```javascript
const data = msg.payload;
const wifiOk = data.wifi === 'connected';
const mqttOk = data.mqtt === 'connected';
const level = data.tempLevel;

const hardware = {
    greenLed: wifiOk && mqttOk ? 'ON' : 'OFF',
    yellowLed: level === 'WARNING' ? 'ON' : 'OFF',
    redLed: level === 'CRITICAL' ? 'ON' : 'OFF',
    buzzer: level === 'CRITICAL' ? 'ON' : 'OFF',
    wifi: data.wifi,
    mqtt: data.mqtt,
    tempLevel: level,
    temperature: data.temperature,
    humidity: data.humidity
};

flow.set('hardwareStatus', hardware);
msg.payload = hardware;
return msg;
```

---

## 5. ESP32 Offline Watchdog

Triggered every 1 second by Inject node.

- Timeout: **15000 ms**
- No recent valid data → ESP32 OFFLINE
- Does **not** treat “MQTT broker up” as “ESP32 online”

---

## 6. Update History Table

Keeps latest **50** rows, newest first, columns:

Date/Time | Temperature | Humidity | Wi-Fi | MQTT | Condition
