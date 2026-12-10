# Step-by-step setup (Year 4 practical)

Follow this order. MQTT uses **no username and no password**.

## Step 1 — Install Mosquitto

1. Install Mosquitto for Windows.
2. Use config file `docs/mosquitto-anonymous.conf`.
3. Start:

```powershell
cd "C:\Program Files\mosquitto"
.\mosquitto.exe -c C:\Users\USER\dht11-monitoring\docs\mosquitto-anonymous.conf -v
```

4. Confirm anonymous subscribe works:

```powershell
mosquitto_sub -h 127.0.0.1 -p 1883 -t "#" -v
```

No `-u` and no `-P` flags.

## Step 2 — Install Node-RED + Dashboard 2

```powershell
npm install -g --unsafe-perm node-red
node-red
```

In editor: **Manage palette → Install → `@flowfuse/node-red-dashboard`**

Restart Node-RED after install.

## Step 3 — Import flow

1. Editor → Import → `flows/iot-dashboard-flow.json`
2. Double-click MQTT broker config:
   - Host: `127.0.0.1`
   - Port: `1883`
   - Username: empty
   - Password: empty
3. Deploy
4. Open: http://localhost:1880/dashboard

## Step 4 — Find your PC IP for ESP32

```powershell
ipconfig
```

Example Wi-Fi IPv4: `192.168.1.10`

## Step 5 — Flash ESP32

Edit in `esp32/dht11_mqtt_monitor/dht11_mqtt_monitor.ino`:

- `WIFI_SSID`
- `WIFI_PASSWORD`
- `MQTT_BROKER` = your PC IP from Step 4

Upload. Serial Monitor 115200 should show MQTT connected and JSON every 5 seconds.

## Step 6 — Prove live data

Dashboard cards and gauges must change when you warm/cool the DHT11. That proves data is from the ESP32, not simulation.
