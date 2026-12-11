# Node-RED — see real live DHT11 results

Your ESP32 publishes to **broker.emqx.io** (no username / password).  
Node-RED must use the **same broker** to show real live data.

---

## Where to look

| What you want | Open this URL |
|---|---|
| **Dashboard (live UI)** | http://127.0.0.1:1880/dashboard/monitor |
| **Raw messages (Debug)** | http://127.0.0.1:1880/debug/view/view.html |
| **Editor (flows)** | http://127.0.0.1:1880 |

---

## 1. Start Node-RED

```powershell
node-red
```

Wait for:

```text
Server now running at http://127.0.0.1:1880/
Started flows
Connected to broker: ...@mqtt://broker.emqx.io:1883
```

Then **Deploy** if the editor asks.

---

## 2. Dashboard sections

Open: **http://127.0.0.1:1880/dashboard/monitor**

You should see:

- System overview (temp, humidity, ESP32, time)  
- Temperature & humidity gauges  
- Temperature & humidity charts  
- Alerts & notifications  
- Network & hardware status  
- Sensor data history (saved on disk, reload after restart)  
- **Download report (CSV)** button under the history table  

Hard-refresh with `Ctrl+F5` after restart.

Web dashboard records (saved + CSV/PDF by year/month/day):  
http://127.0.0.1:5500 → **Records**

**Public live link (anyone can open):**  
https://iot-environmental-monitoring-system.vercel.app/

---

## 3. Debug messages

Open: **http://127.0.0.1:1880/debug/view/view.html**  
or the editor **Debug** tab.

---

## 4. MQTT broker check

| Field | Value |
|---|---|
| Server | `broker.emqx.io` |
| Port | `1883` |
| Username / Password | empty |

---

## Troubleshooting

| Problem | Fix |
|---|---|
| Cannot open :1880 | Run `node-red` |
| Debug empty | ESP32 offline, or wrong broker |
| Dashboard empty but Debug has data | Deploy + Ctrl+F5 |
