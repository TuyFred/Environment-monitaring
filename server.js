/**
 * Dashboard server on http://127.0.0.1:5500
 * Bridges Mosquitto TCP MQTT (1883, no auth) → browser WebSocket (/ws)
 */
const http = require("http");
const fs = require("fs");
const path = require("path");
const { WebSocketServer } = require("ws");
const mqtt = require("mqtt");

const PORT = 5500;
// Default: public EMQX (same as ESP32 firmware) — live DHT11 data, no user/pass
// Override local Mosquitto with: set MQTT_URL=mqtt://127.0.0.1:1883
const MQTT_URL = process.env.MQTT_URL || "mqtt://broker.emqx.io:1883";
const ROOT = path.join(__dirname, "dashboard");
const TOPIC = "rpcollege/esp32/#";

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".webmanifest": "application/manifest+json",
  ".mobileconfig": "application/x-apple-aspen-config",
};

const server = http.createServer((req, res) => {
  const urlPath = decodeURIComponent((req.url || "/").split("?")[0]);
  if (urlPath === "/ws") {
    res.writeHead(426, { "Content-Type": "text/plain" });
    res.end("Upgrade Required");
    return;
  }

  let filePath = path.join(ROOT, urlPath === "/" ? "index.html" : urlPath);
  if (!filePath.startsWith(ROOT)) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }

  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404, { "Content-Type": "text/plain" });
      res.end("Not found");
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, { "Content-Type": TYPES[ext] || "application/octet-stream" });
    res.end(data);
  });
});

const wss = new WebSocketServer({ server, path: "/ws" });
const sockets = new Set();

function broadcast(obj) {
  const raw = JSON.stringify(obj);
  for (const ws of sockets) {
    if (ws.readyState === 1) ws.send(raw);
  }
}

wss.on("connection", (ws) => {
  sockets.add(ws);
  ws.send(JSON.stringify({
    type: "bridge",
    mqttConnected: !!mqttClient?.connected,
    broker: MQTT_URL,
    topic: TOPIC,
  }));
  ws.on("close", () => sockets.delete(ws));
});

const mqttClient = mqtt.connect(MQTT_URL, {
  clientId: "dashboard-bridge-" + Math.random().toString(16).slice(2, 8),
  clean: true,
  reconnectPeriod: 3000,
  connectTimeout: 8000,
});

mqttClient.on("connect", () => {
  console.log("Connected to MQTT broker (no username/password):", MQTT_URL);
  mqttClient.subscribe(TOPIC, (err) => {
    if (err) console.error("Subscribe failed:", err.message);
    else console.log("Subscribed:", TOPIC);
  });
  broadcast({ type: "bridge", mqttConnected: true, broker: MQTT_URL, topic: TOPIC });
});

mqttClient.on("reconnect", () => {
  console.log("Reconnecting to MQTT…");
  broadcast({ type: "bridge", mqttConnected: false, status: "reconnecting" });
});

mqttClient.on("close", () => {
  broadcast({ type: "bridge", mqttConnected: false, status: "disconnected" });
});

mqttClient.on("error", (err) => {
  console.error("MQTT error:", err.message);
});

mqttClient.on("message", (topic, payload) => {
  broadcast({
    type: "mqtt",
    topic,
    payload: payload.toString(),
    ts: Date.now(),
  });
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`MQTT Dashboard: http://127.0.0.1:${PORT}`);
  console.log(`Browser WS bridge: ws://127.0.0.1:${PORT}/ws`);
  console.log(`Upstream MQTT: ${MQTT_URL} (anonymous)`);
});
