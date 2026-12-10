/**
 * Function node: Process Temperature Alerts
 * Name: Process Temperature Alerts
 *
 * Output 1: dashboard alert update
 * Output 2: notification (critical only / status change)
 */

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
        datetime: now.toLocaleString(),
        status: 'ACTIVE',
        color: '#c62828',
        message: `Temperature is ${t}°C (above 35°C)`
    };

    if (previous !== 'CRITICAL') {
        alerts.unshift({
            time: now.toLocaleString(),
            type: 'CRITICAL',
            temperature: t,
            message: `CRITICAL TEMPERATURE ALERT — ${t}°C`
        });
    }
} else {
    alertPayload = {
        state: 'NORMAL',
        title: 'NORMAL STATUS',
        temperature: t,
        datetime: now.toLocaleString(),
        status: 'CLEAR',
        color: '#2e7d32',
        message: `Temperature is ${t}°C (within safe range ≤ 35°C)`
    };

    if (previous === 'CRITICAL' && level !== 'CRITICAL') {
        alerts.unshift({
            time: now.toLocaleString(),
            type: 'CLEARED',
            temperature: t,
            message: `Alert cleared — temperature returned to ${t}°C`
        });
    }
}

if (alerts.length > 50) {
    alerts = alerts.slice(0, 50);
}

flow.set('alertHistory', alerts);
flow.set('previousTempLevel', level);
flow.set('currentAlert', alertPayload);

msg.payload = alertPayload;
msg.alertHistory = alerts;

const notify = (previous !== level);
return [msg, notify ? msg : null];
