/**
 * Function node: Classify Temperature
 * Name: Classify Temperature
 *
 * Thresholds:
 *   < 30°C  → NORMAL
 *   30–35°C → WARNING
 *   > 35°C  → CRITICAL
 */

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
