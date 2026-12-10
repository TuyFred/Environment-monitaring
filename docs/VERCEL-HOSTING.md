# Host the MQTT Dashboard on Vercel (phone access)

Vercel hosts the **web dashboard only**.  
Your ESP32 and MQTT broker must be reachable from the internet.

## Why a public MQTT broker is required

- Vercel cannot talk to `127.0.0.1` Mosquitto on your PC.
- Your phone needs HTTPS → the page must use **MQTT over WebSockets (WSS)**.
- This project uses **no MQTT username/password** with the free public EMQX broker.

**Default cloud broker (anonymous):**

| Use | URL / host |
|---|---|
| Dashboard (browser) | `wss://broker.emqx.io:8084/mqtt` |
| ESP32 (TCP MQTT) | host `broker.emqx.io`, port `1883` |
| Topics | `rpcollege/esp32/#` (same as before) |

> Lab tip: anyone on the public broker can see your topics. For a real product, use your own broker with auth. For the college demo this is fine.

---

## 1. Update ESP32 firmware

In `esp32/dht11_mqtt_monitor/dht11_mqtt_monitor.ino`:

```cpp
const char* MQTT_BROKER   = "broker.emqx.io";  // public, no username/password
const uint16_t MQTT_PORT  = 1883;
```

Keep publishing to:

- `rpcollege/esp32/data`
- `rpcollege/esp32/temperature`
- `rpcollege/esp32/humidity`
- `rpcollege/esp32/status`

Upload the sketch again.

---

## 2. Deploy to Vercel

### Option A — Vercel website

1. Push this project to GitHub (or import the folder).
2. Go to https://vercel.com → **Add New Project**.
3. Import the repo.
4. Leave framework as Other / detected settings from `vercel.json`.
5. Click **Deploy**.

### Option B — Vercel CLI

```powershell
cd C:\Users\USER\dht11-monitoring
npm i -g vercel
vercel login
vercel
```

Follow prompts. For production:

```powershell
vercel --prod
```

You will get a URL like:

`https://dht11-monitoring-xxxxx.vercel.app`

---

## 3. Open on your phone

1. Connect the phone to the internet (mobile data or Wi‑Fi).
2. Open the Vercel URL in Chrome/Safari.
3. Go to **Settings** in the sidebar.
4. Confirm MQTT WebSocket is:

`wss://broker.emqx.io:8084/mqtt`

5. Tap **Reconnect**.

When the ESP32 publishes, Overview cards update live.

---

## 4. Local vs Vercel modes

| Where you open the page | MQTT connection |
|---|---|
| `http://127.0.0.1:5500` (local) | Local bridge → your PC Mosquitto |
| `https://….vercel.app` | Direct MQTT WebSocket → `broker.emqx.io` |

Settings stores the broker URL in the phone browser (`localStorage`).

---

## 5. Checklist

- [ ] ESP32 uses `broker.emqx.io:1883` (no user/pass)
- [ ] ESP32 and phone both have internet
- [ ] Dashboard Settings → `wss://broker.emqx.io:8084/mqtt`
- [ ] Serial Monitor shows publish OK every 5 seconds
- [ ] Phone dashboard shows MQTT: connected and live readings

---

## Troubleshooting

| Problem | Fix |
|---|---|
| MQTT disconnected on phone | Check WSS URL; allow mobile data; tap Reconnect |
| ESP32 online but empty cards | Wrong topics — must be `rpcollege/esp32/data` JSON |
| Works on PC local, not Vercel | ESP32 still pointing at LAN IP — change to `broker.emqx.io` |
| Vercel build fails | Ensure `scripts/prepare-vercel.js` and `dashboard/` exist |
