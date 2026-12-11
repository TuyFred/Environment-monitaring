/**
 * Function node: Update History Table
 * Keeps up to 1000 records (newest first) for the dashboard table.
 * Outputs: [0]=table, [1]=file JSON string, [2]=download widget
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
if (history.length > 1000) {
    history = history.slice(0, 1000);
}

flow.set('sensorHistory', history);

const tableMsg = { payload: history };
const fileMsg = { payload: JSON.stringify(history, null, 2) };
const dlMsg = { payload: history };
return [tableMsg, fileMsg, dlMsg];
