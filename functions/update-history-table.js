/**
 * Function node: Update History Table
 * Name: Update History Table
 *
 * Keeps the latest 50 records (newest first) for the dashboard table.
 */

const data = msg.payload;
let history = flow.get('sensorHistory') || [];

const row = {
    datetime: data.displayTime,
    temperature: data.temperature + ' °C',
    humidity: data.humidity + ' %',
    wifi: data.wifi,
    mqtt: data.mqtt,
    condition: data.tempLevel || data.status || 'NORMAL'
};

history.unshift(row);
if (history.length > 50) {
    history = history.slice(0, 50);
}

flow.set('sensorHistory', history);

msg.payload = history;
return msg;
