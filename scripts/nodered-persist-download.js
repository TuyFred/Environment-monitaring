/**
 * Node-RED: persist sensor records to file + Download CSV report button
 */
const fs = require("fs");
const os = require("os");
const path = require("path");

const flowPath = path.join(__dirname, "..", "flows", "iot-dashboard-flow.json");
const destPath = path.join(os.homedir(), ".node-red", "flows.json");
const historyFile = path.join(os.homedir(), ".node-red", "sensor-history.json").replace(/\\/g, "/");

const flow = JSON.parse(fs.readFileSync(flowPath, "utf8"));
const byId = Object.fromEntries(flow.map((n) => [n.id, n]));

function upsert(node) {
  const i = flow.findIndex((n) => n.id === node.id);
  if (i >= 0) flow[i] = { ...flow[i], ...node };
  else flow.push(node);
}

byId.fn_history.func = `const data = msg.payload;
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
const fileMsg = { payload: JSON.stringify(history, null, 2), filename: '${historyFile}' };
const dlMsg = { payload: history };
return [tableMsg, fileMsg, dlMsg];
`;
byId.fn_history.outputs = 3;
byId.fn_history.wires = [["ui_sensor_table"], ["file_save_history"], ["ui_download_report"]];

upsert({
  id: "file_save_history",
  type: "file",
  z: "tab_main",
  name: "Save sensor-history.json",
  filename: historyFile,
  filenameType: "str",
  appendNewline: false,
  createDir: true,
  overwriteFile: "true",
  encoding: "utf8",
  x: 1560,
  y: 400,
  wires: [[]],
});

upsert({
  id: "inject_load_history",
  type: "inject",
  z: "tab_main",
  name: "Load saved records on start",
  props: [{ p: "payload" }, { p: "topic", vt: "str" }],
  repeat: "",
  crontab: "",
  once: true,
  onceDelay: 0.5,
  topic: "load-history",
  payload: "",
  payloadType: "date",
  x: 220,
  y: 600,
  wires: [["file_load_history"]],
});

upsert({
  id: "file_load_history",
  type: "file in",
  z: "tab_main",
  name: "Read sensor-history.json",
  filename: historyFile,
  filenameType: "str",
  format: "utf8",
  chunk: false,
  sendError: false,
  encoding: "utf8",
  allProps: false,
  x: 480,
  y: 600,
  wires: [["fn_restore_history"]],
});

upsert({
  id: "fn_restore_history",
  type: "function",
  z: "tab_main",
  name: "Restore History to UI",
  func: `let history = [];
try {
  const raw = msg.payload;
  if (typeof raw === 'string' && raw.trim()) {
    history = JSON.parse(raw);
  } else if (Array.isArray(raw)) {
    history = raw;
  }
} catch (e) {
  history = [];
}
if (!Array.isArray(history)) history = [];
if (history.length > 1000) history = history.slice(0, 1000);
flow.set('sensorHistory', history);
msg.payload = history;
return [msg, msg];
`,
  outputs: 2,
  timeout: "",
  noerr: 0,
  initialize: "",
  finalize: "",
  libs: [],
  x: 740,
  y: 600,
  wires: [["ui_sensor_table"], ["ui_download_report"]],
});

byId.ui_sensor_table.maxrows = 20;
byId.ui_sensor_table.height = 5;
byId.ui_sensor_table.order = 1;

upsert({
  id: "ui_download_report",
  type: "ui-template",
  group: "grp_table",
  name: "Download Report CSV",
  order: 2,
  width: 12,
  height: 2,
  head: "",
  format: `<template>
  <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:8px 4px;">
    <div style="font-size:0.85rem;color:#546e7a;">
      Saved records stay after restart. Click to download a CSV report anytime.
      <strong style="color:#1565c0;">{{ count }}</strong> records ready.
    </div>
    <button type="button" @click="downloadCsv"
      style="border:0;border-radius:10px;padding:10px 16px;background:linear-gradient(135deg,#1e88e5,#1565c0);color:#fff;font-weight:700;cursor:pointer;">
      Download report (CSV)
    </button>
  </div>
</template>
<script>
export default {
  computed: {
    rows () {
      return Array.isArray(this.msg?.payload) ? this.msg.payload : []
    },
    count () {
      return this.rows.length
    }
  },
  methods: {
    downloadCsv () {
      const rows = this.rows
      if (!rows.length) return
      const header = ['DateTime','Temperature','Humidity','WiFi','MQTT','Condition']
      const esc = (v) => {
        const s = String(v ?? '')
        return /[",\\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s
      }
      const lines = [header.join(',')]
      for (const r of rows) {
        lines.push([r.datetime, r.temperature, r.humidity, r.wifi, r.mqtt, r.condition].map(esc).join(','))
      }
      const stamp = new Date().toISOString().slice(0,19).replace(/[:T]/g,'-')
      const blob = new Blob([lines.join('\\r\\n')], { type: 'text/csv;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = 'iot-temperature-report-' + stamp + '.csv'
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(url)
    }
  }
}
</script>`,
  storeOutMessages: true,
  passthru: false,
  resendOnRefresh: true,
  templateScope: "local",
  className: "",
  x: 1560,
  y: 460,
  wires: [[]],
  z: "tab_main",
});

byId.grp_table.name = "Sensor Data History & Report";

fs.writeFileSync(flowPath, JSON.stringify(flow, null, 2));
fs.copyFileSync(flowPath, destPath);
console.log("Persisted history file:", historyFile);
console.log("Updated flow with save/load + CSV download");
