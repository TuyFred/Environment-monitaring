/**
 * Function node: ESP32 Offline Watchdog
 * Name: ESP32 Watchdog
 *
 * Triggered by an Inject node every 1 second.
 * If no valid sensor data for 15 seconds → ESP32 OFFLINE.
 */

const TIMEOUT_MS = 15000;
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
    warning = 'No sensor data received yet.';
} else if (age > TIMEOUT_MS) {
    online = false;
    state = 'offline';
    color = '#c62828';
    label = 'OFFLINE';
    warning = `No new sensor data for ${Math.floor(age / 1000)}s (timeout 15s).`;
    flow.set('esp32Online', false);
} else {
    online = true;
    state = 'online';
    color = '#2e7d32';
    label = 'ONLINE';
    warning = '';
    flow.set('esp32Online', true);
}

const mqttConnected = flow.get('mqttBrokerConnected');
const status = {
    esp32: state,
    esp32Label: label,
    esp32Color: color,
    esp32Online: online,
    lastSeenAgeSec: age === null ? null : Math.floor(age / 1000),
    updateIntervalSec: 5,
    warning: warning,
    mqttBroker: mqttConnected ? 'connected' : 'disconnected',
    mqttBrokerColor: mqttConnected ? '#2e7d32' : '#c62828'
};

flow.set('connectionStatus', status);
msg.payload = status;
return msg;
