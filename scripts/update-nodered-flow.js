/**
 * Update Node-RED flow: Kigali time + DHT11 wording (no heartbeat text)
 */
const fs = require("fs");
const os = require("os");
const path = require("path");

const flowPath = path.join(__dirname, "..", "flows", "iot-dashboard-flow.json");
const destPath = path.join(os.homedir(), ".node-red", "flows.json");
const flow = JSON.parse(fs.readFileSync(flowPath, "utf8"));

const kigaliHelpers = `function kigaliDateTime(d) {
  d = d || new Date();
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Africa/Kigali',
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false
  }).format(d);
}
function kigaliTime(d) {
  d = d || new Date();
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Africa/Kigali',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false
  }).format(d);
}
`;

for (const n of flow) {
  if (n.id === "ui_header_title") {
    n.format =
      '<div style="text-align:center;padding:16px 8px;background:linear-gradient(135deg,#0d47a1,#1565c0,#1976d2);border-radius:8px;color:#fff;">\n' +
      '  <h1 style="margin:0;font-size:1.55rem;font-weight:700;letter-spacing:0.5px;">SMART IoT ENVIRONMENT MONITORING SYSTEM</h1>\n' +
      '  <p style="margin:8px 0 0;font-size:0.95rem;opacity:0.92;">ESP32 | DHT11 | MQTT | NODE-RED</p>\n' +
      "</div>";
  }

  if (n.id === "ui_card_last") {
    n.name = "Card Kigali Time";
    n.format =
      '<div style="padding:16px;border-left:4px solid #1565c0;background:#f7faff;border-radius:6px;min-height:100px;">\n' +
      '  <div style="font-size:0.8rem;color:#546e7a;text-transform:uppercase;letter-spacing:0.5px;">Kigali Time</div>\n' +
      '  <div style="font-size:1.5rem;font-weight:700;color:#1565c0;margin-top:10px;">{{msg.payload.kigaliTime}}</div>\n' +
      '  <div style="font-size:0.85rem;color:#607d8b;margin-top:6px;">Last DHT11 update: {{msg.payload.displayTime}}</div>\n' +
      "</div>";
  }

  if (n.id === "ui_card_esp32") {
    n.format =
      '<div style="padding:16px;border-left:4px solid {{msg.payload.esp32Color}};background:#fafafa;border-radius:6px;min-height:100px;">\n' +
      '  <div style="font-size:0.8rem;color:#546e7a;text-transform:uppercase;letter-spacing:0.5px;">ESP32 Connection</div>\n' +
      '  <div style="font-size:1.6rem;font-weight:700;color:{{msg.payload.esp32Color}};margin-top:8px;">{{msg.payload.esp32Label}}</div>\n' +
      '  <div style="font-size:0.85rem;color:#607d8b;margin-top:6px;">DHT11 sensor device</div>\n' +
      "</div>";
  }

  if (n.id === "grp_overview") {
    n.name = "System Overview";
  }

  if (n.type !== "function" || typeof n.func !== "string") continue;

  if (n.name === "Validate Sensor Data") {
    n.func =
      kigaliHelpers +
      `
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
    displayTime: kigaliDateTime(now),
    kigaliTime: kigaliTime(now),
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
`;
  }

  if (n.name === "Split to Dashboard Widgets") {
    n.func = `
const data = msg.payload;

const overview = {
    temperature: data.temperature,
    humidity: data.humidity,
    tempLevel: data.tempLevel,
    displayTime: data.displayTime,
    kigaliTime: data.kigaliTime,
    device: data.device
};

const tempMsg = { payload: data.temperature, topic: 'Temperature' };
const humMsg = { payload: data.humidity, topic: 'Humidity' };
const levelMsg = { payload: data.tempLabel + ' (' + data.tempLevel + ')' };
const cardTemp = { payload: overview };
const cardHum = { payload: overview };
const cardLast = { payload: overview };

const wifiColor = data.wifi === 'connected' ? '#2e7d32' : (data.wifi === 'connecting' ? '#f9a825' : '#c62828');
const mqttColor = data.mqtt === 'connected' ? '#2e7d32' : (data.mqtt === 'connecting' ? '#f9a825' : '#c62828');

flow.set('reportedWifi', data.wifi);
flow.set('reportedMqtt', data.mqtt);
flow.set('wifiColor', wifiColor);
flow.set('mqttColor', mqttColor);

return [cardTemp, cardHum, cardLast, tempMsg, levelMsg, humMsg, tempMsg, humMsg];
`;
  }

  if (n.name === "Process Temperature Alerts") {
    n.func =
      kigaliHelpers +
      `
const data = msg.payload;
const t = data.temperature;
const level = data.tempLevel;
const now = new Date();

let alerts = flow.get('alertHistory') || [];
const previous = flow.get('previousTempLevel') || 'NORMAL';

let alertPayload;

if (level === 'CRITICAL') {
    alertPayload = {
        state: 'CRITICAL',
        title: 'CRITICAL TEMPERATURE ALERT',
        temperature: t,
        datetime: kigaliDateTime(now),
        status: 'ACTIVE',
        color: '#c62828',
        message: 'Temperature is ' + t + '°C (above 35°C)'
    };

    if (previous !== 'CRITICAL') {
        alerts.unshift({
            time: kigaliDateTime(now),
            type: 'CRITICAL',
            temperature: t,
            message: 'CRITICAL TEMPERATURE ALERT — ' + t + '°C'
        });
    }
} else if (level === 'WARNING') {
    alertPayload = {
        state: 'WARNING',
        title: 'TEMPERATURE WARNING',
        temperature: t,
        datetime: kigaliDateTime(now),
        status: 'WARNING',
        color: '#f9a825',
        message: 'Temperature is ' + t + '°C (30–35°C range)'
    };
} else {
    alertPayload = {
        state: 'NORMAL',
        title: 'NORMAL STATUS',
        temperature: t,
        datetime: kigaliDateTime(now),
        status: 'CLEAR',
        color: '#2e7d32',
        message: 'Temperature is ' + t + '°C (within safe range ≤ 35°C)'
    };

    if (previous === 'CRITICAL') {
        alerts.unshift({
            time: kigaliDateTime(now),
            type: 'CLEARED',
            temperature: t,
            message: 'Alert cleared — temperature returned to ' + t + '°C'
        });
    }
}

if (alerts.length > 50) {
    alerts = alerts.slice(0, 50);
}

flow.set('alertHistory', alerts);
flow.set('previousTempLevel', level);
flow.set('currentAlert', alertPayload);

const panelMsg = { payload: alertPayload };
const histMsg = { payload: alerts };

let notifyMsg = null;
if (previous !== level) {
    notifyMsg = {
        payload: alertPayload.title + ' — ' + t + '°C',
        topic: alertPayload.title,
        color: level === 'CRITICAL' ? 'error' : (level === 'WARNING' ? 'warning' : 'success')
    };
}

return [panelMsg, histMsg, notifyMsg];
`;
  }

  if (n.name === "Process Status Topic") {
    n.func = `// Status from rpcollege/esp32/status (DHT11 / ESP32)
let raw = msg.payload;
let parsed = raw;

if (typeof raw === 'string') {
    try {
        parsed = JSON.parse(raw);
    } catch (e) {
        parsed = { status: raw };
    }
}

const now = Date.now();
flow.set('lastSeenMs', now);
flow.set('esp32Online', true);

if (parsed && typeof parsed === 'object') {
    if (parsed.wifi) flow.set('reportedWifi', String(parsed.wifi).toLowerCase());
    if (parsed.mqtt) flow.set('reportedMqtt', String(parsed.mqtt).toLowerCase());
}

msg.payload = parsed;
return msg;
`;
  }

  if (n.name === "ESP32 Offline Watchdog") {
    n.func = `const TIMEOUT_MS = 15000;
const lastSeen = flow.get('lastSeenMs') || 0;
const now = Date.now();
const age = lastSeen ? (now - lastSeen) : null;

let online = false;
let state = 'unknown';
let color = '#f9a825';
let label = 'Unknown';
let warning = '';

if (!lastSeen) {
    online = false;
    state = 'unknown';
    color = '#f9a825';
    label = 'Waiting for ESP32...';
    warning = 'No DHT11 sensor data received yet.';
} else if (age > TIMEOUT_MS) {
    online = false;
    state = 'offline';
    color = '#c62828';
    label = 'OFFLINE';
    warning = 'No new DHT11 data for ' + Math.floor(age / 1000) + 's. Connection warning.';
    flow.set('esp32Online', false);
} else {
    online = true;
    state = 'online';
    color = '#2e7d32';
    label = 'ONLINE';
    warning = '';
    flow.set('esp32Online', true);
}

const wifi = flow.get('reportedWifi') || 'unknown';
const mqtt = flow.get('reportedMqtt') || 'unknown';

function statusColor(s) {
    const v = (s || '').toLowerCase();
    if (v === 'connected' || v === 'online') return '#2e7d32';
    if (v === 'connecting' || v === 'unknown') return '#f9a825';
    return '#c62828';
}

const mqttBrokerOk = online || mqtt === 'connected';

const status = {
    esp32: state,
    esp32Label: label,
    esp32Color: color,
    esp32Online: online,
    lastSeenAgeSec: age === null ? null : Math.floor(age / 1000),
    updateIntervalSec: 5,
    warning: warning,
    wifi: wifi,
    wifiColor: statusColor(wifi),
    mqtt: mqttBrokerOk && mqtt !== 'disconnected' ? (mqtt === 'unknown' && online ? 'connected' : mqtt) : mqtt,
    mqttColor: statusColor(mqttBrokerOk && mqtt !== 'disconnected' ? (mqtt === 'unknown' && online ? 'connected' : mqtt) : mqtt)
};

if (online && wifi === 'unknown') {
    status.wifi = 'connected';
    status.wifiColor = '#2e7d32';
}
if (online && (mqtt === 'unknown' || !mqtt)) {
    status.mqtt = 'connected';
    status.mqttColor = '#2e7d32';
}

flow.set('connectionStatus', status);

const cardMsg = { payload: status };
const netMsg = { payload: status };
return [cardMsg, netMsg];
`;
  }

  if (n.name === "Sensor Error UI") {
    n.func =
      kigaliHelpers +
      `
flow.set('sensorError', true);

msg.payload = {
    state: 'ERROR',
    title: 'SENSOR ERROR',
    temperature: '—',
    datetime: kigaliDateTime(),
    status: 'ERROR',
    color: '#ef6c00',
    message: msg.payload.message || 'Invalid temperature/humidity — gauges not updated.'
};
return msg;
`;
  }
}

fs.writeFileSync(flowPath, JSON.stringify(flow, null, 2));
fs.copyFileSync(flowPath, destPath);
console.log("Updated:", flowPath);
console.log("Deployed:", destPath);
console.log("Nodes:", flow.length);
