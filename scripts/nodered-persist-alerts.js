/**
 * Persist Node-RED alert history to disk and reload on start
 */
const fs = require("fs");
const os = require("os");
const path = require("path");

const flowPath = path.join(__dirname, "..", "flows", "iot-dashboard-flow.json");
const destPath = path.join(os.homedir(), ".node-red", "flows.json");
const alertFile = path.join(os.homedir(), ".node-red", "alert-history.json").replace(/\\/g, "/");

const flow = JSON.parse(fs.readFileSync(flowPath, "utf8"));
const byId = Object.fromEntries(flow.map((n) => [n.id, n]));

function upsert(node) {
  const i = flow.findIndex((n) => n.id === node.id);
  if (i >= 0) flow[i] = { ...flow[i], ...node };
  else flow.push(node);
}

byId.fn_alerts.func = `function kigaliDateTime(d) {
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
}

if (previous !== level) {
    alerts.unshift({
        time: kigaliDateTime(now),
        type: level === 'NORMAL' && previous === 'CRITICAL' ? 'CLEARED' : level,
        temperature: t,
        message: alertPayload.title + ' — ' + t + '°C (was ' + previous + ')'
    });
}

if (alerts.length > 200) {
    alerts = alerts.slice(0, 200);
}

flow.set('alertHistory', alerts);
flow.set('previousTempLevel', level);
flow.set('currentAlert', alertPayload);

const panelMsg = { payload: alertPayload };
const histMsg = { payload: alerts };
const fileMsg = { payload: JSON.stringify(alerts, null, 2) };

let notifyMsg = null;
if (previous !== level) {
    notifyMsg = {
        payload: alertPayload.title + ' — ' + t + '°C',
        topic: alertPayload.title,
        color: level === 'CRITICAL' ? 'error' : (level === 'WARNING' ? 'warning' : 'success')
    };
}

return [panelMsg, histMsg, notifyMsg, fileMsg];
`;
byId.fn_alerts.outputs = 4;
while (byId.fn_alerts.wires.length < 4) byId.fn_alerts.wires.push([]);
byId.fn_alerts.wires[0] = ["ui_alert_panel"];
byId.fn_alerts.wires[1] = ["ui_alert_history"];
byId.fn_alerts.wires[2] = ["ui_notify_critical"];
byId.fn_alerts.wires[3] = ["file_save_alerts"];

upsert({
  id: "file_save_alerts",
  type: "file",
  z: "tab_main",
  name: "Save alert-history.json",
  filename: alertFile,
  filenameType: "str",
  appendNewline: false,
  createDir: true,
  overwriteFile: "true",
  encoding: "utf8",
  x: 1560,
  y: 320,
  wires: [[]],
});

upsert({
  id: "inject_load_alerts",
  type: "inject",
  z: "tab_main",
  name: "Load saved alerts on start",
  props: [{ p: "payload" }, { p: "topic", vt: "str" }],
  repeat: "",
  crontab: "",
  once: true,
  onceDelay: 0.6,
  topic: "load-alerts",
  payload: "",
  payloadType: "date",
  x: 230,
  y: 660,
  wires: [["file_load_alerts"]],
});

upsert({
  id: "file_load_alerts",
  type: "file in",
  z: "tab_main",
  name: "Read alert-history.json",
  filename: alertFile,
  filenameType: "str",
  format: "utf8",
  chunk: false,
  sendError: false,
  encoding: "utf8",
  allProps: false,
  x: 490,
  y: 660,
  wires: [["fn_restore_alerts"]],
});

upsert({
  id: "fn_restore_alerts",
  type: "function",
  z: "tab_main",
  name: "Restore Alerts to UI",
  func: `let alerts = [];
try {
  const raw = msg.payload;
  if (typeof raw === 'string' && raw.trim()) alerts = JSON.parse(raw);
  else if (Array.isArray(raw)) alerts = raw;
} catch (e) {
  alerts = [];
}
if (!Array.isArray(alerts)) alerts = [];
if (alerts.length > 200) alerts = alerts.slice(0, 200);
flow.set('alertHistory', alerts);
msg.payload = alerts;
return msg;
`,
  outputs: 1,
  timeout: "",
  noerr: 0,
  initialize: "",
  finalize: "",
  libs: [],
  x: 750,
  y: 660,
  wires: [["ui_alert_history"]],
});

if (!fs.existsSync(path.join(os.homedir(), ".node-red", "alert-history.json"))) {
  fs.writeFileSync(path.join(os.homedir(), ".node-red", "alert-history.json"), "[]");
}

fs.writeFileSync(flowPath, JSON.stringify(flow, null, 2));
fs.copyFileSync(flowPath, destPath);
console.log("Alert persistence ready:", alertFile);
