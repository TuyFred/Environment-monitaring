/**
 * Function node: Hardware Status LEDs & Buzzer
 * Name: Hardware Status
 *
 * Maps ESP32 / temperature state to dashboard indicators:
 *   Green LED  → Wi-Fi and MQTT connected
 *   Yellow LED → Temperature warning (30–35°C)
 *   Red LED    → Critical temperature (>35°C)
 *   Buzzer     → Temperature alarm (critical)
 */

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
