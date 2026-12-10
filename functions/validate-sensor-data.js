/**
 * Function node: Validate Sensor Data
 * Name: Validate Sensor Data
 *
 * Input: msg.payload = parsed JSON object from MQTT
 * Output 1: valid sensor reading
 * Output 2: invalid / sensor error
 */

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

msg.payload = record;
msg.topic = 'sensor/valid';
return [msg, null];
