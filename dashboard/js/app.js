(() => {
  const OFFLINE_MS = 15000;
  const MAX_POINTS = 40;
  const MAX_ROWS = 200;
  const PAGE_SIZE = 20;

  const els = {
    tempValue: document.getElementById("tempValue"),
    humValue: document.getElementById("humValue"),
    tempValueBig: document.getElementById("tempValueBig"),
    humValueBig: document.getElementById("humValueBig"),
    espValue: document.getElementById("espValue"),
    condValue: document.getElementById("condValue"),
    tempLevel: document.getElementById("tempLevel"),
    tempLevelBig: document.getElementById("tempLevelBig"),
    espMeta: document.getElementById("espMeta"),
    condMeta: document.getElementById("condMeta"),
    mqttPill: document.getElementById("mqttPill"),
    espPill: document.getElementById("espPill"),
    updatePill: document.getElementById("updatePill"),
    alertBannerPage: document.getElementById("alertBannerPage"),
    alertTitlePage: document.getElementById("alertTitlePage"),
    alertDetailPage: document.getElementById("alertDetailPage"),
    wifiDot: document.getElementById("wifiDot"),
    mqttDot: document.getElementById("mqttDot"),
    espDot: document.getElementById("espDot"),
    wifiText: document.getElementById("wifiText"),
    mqttText: document.getElementById("mqttText"),
    espText: document.getElementById("espText"),
    ledGreen: document.getElementById("ledGreen"),
    ledYellow: document.getElementById("ledYellow"),
    ledRed: document.getElementById("ledRed"),
    ledBuzz: document.getElementById("ledBuzz"),
    historyBody: document.getElementById("historyBody"),
    alertList: document.getElementById("alertList"),
    brokerUrl: document.getElementById("brokerUrl"),
    drawerMqtt: document.getElementById("drawerMqtt"),
    drawerEsp: document.getElementById("drawerEsp"),
    notifyBtn: document.getElementById("notifyBtn"),
    notifyPanel: document.getElementById("notifyPanel"),
    notifyList: document.getElementById("notifyList"),
    notifyDot: document.getElementById("notifyDot"),
    notifyCount: document.getElementById("notifyCount"),
    navAlertBadge: document.getElementById("navAlertBadge"),
    pageTitle: document.getElementById("pageTitle"),
    sideMqttDot: document.getElementById("sideMqttDot"),
    sideEspDot: document.getElementById("sideEspDot"),
    sideMqttText: document.getElementById("sideMqttText"),
    sideEspText: document.getElementById("sideEspText"),
  };

  const state = {
    socket: null,
    mqttClient: null,
    lastSeen: 0,
    previousLevel: "NORMAL",
    history: [],
    historyPage: 1,
    alerts: [],
    notifications: [],
    unread: 0,
    mqttConnected: false,
    espOnline: false,
  };

  function chartOpts(color) {
    return {
      type: "line",
      data: {
        labels: [],
        datasets: [{
          data: [],
          borderColor: color,
          backgroundColor: color + "33",
          tension: 0.35,
          pointRadius: 3,
          pointBackgroundColor: color,
          fill: true,
          borderWidth: 2,
        }],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          x: {
            ticks: { color: "#8fa3bf", maxTicksLimit: 5, font: { size: 10 } },
            grid: { color: "rgba(143,163,191,0.12)" },
          },
          y: {
            ticks: { color: "#8fa3bf", font: { size: 10 } },
            grid: { color: "rgba(143,163,191,0.12)" },
          },
        },
      },
    };
  }

  const charts = {
    temp: new Chart(document.getElementById("tempChart"), chartOpts("#2fd4c8")),
    hum: new Chart(document.getElementById("humChart"), chartOpts("#8bc34a")),
    tempFull: new Chart(document.getElementById("tempChartFull"), chartOpts("#2fd4c8")),
    humFull: new Chart(document.getElementById("humChartFull"), chartOpts("#8bc34a")),
  };

  /* ===== Live Rwanda time (Africa/Kigali, CAT UTC+2) ===== */
  const rwandaTimeEl = document.getElementById("rwandaTime");
  const RWANDA_TZ = "Africa/Kigali";

  function rwandaDateTime(date = new Date()) {
    return new Intl.DateTimeFormat("en-GB", {
      timeZone: RWANDA_TZ,
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    }).format(date);
  }

  function rwandaTimeOnly(date = new Date()) {
    return new Intl.DateTimeFormat("en-GB", {
      timeZone: RWANDA_TZ,
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    }).format(date);
  }

  function updateRwandaClock() {
    rwandaTimeEl.textContent = rwandaTimeOnly();
  }
  updateRwandaClock();
  setInterval(updateRwandaClock, 1000);

  /* ===== Theme ===== */
  function setTheme(light) {
    document.documentElement.setAttribute("data-theme", light ? "light" : "dark");
    localStorage.setItem("iot-theme", light ? "light" : "dark");
  }
  const savedTheme = localStorage.getItem("iot-theme") || "dark";
  document.getElementById("themeToggle").checked = savedTheme === "light";
  setTheme(savedTheme === "light");
  document.getElementById("themeToggle").addEventListener("change", (e) => setTheme(e.target.checked));

  /* ===== Sidebar navigation ===== */
  const sidebar = document.getElementById("sidebar");
  const backdrop = document.getElementById("backdrop");

  function openSidebar(open) {
    sidebar.classList.toggle("open", open);
    backdrop.classList.toggle("show", open);
  }

  document.getElementById("menuBtn").onclick = () => openSidebar(true);
  backdrop.onclick = () => {
    openSidebar(false);
    hideNotifyPanel();
  };

  function showView(name) {
    document.querySelectorAll(".view").forEach((v) => {
      const on = v.id === "view-" + name;
      v.hidden = !on;
      v.classList.toggle("active", on);
      if (on) els.pageTitle.textContent = v.dataset.title || name;
    });
    document.querySelectorAll(".nav-item").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.view === name);
    });
    openSidebar(false);
    // resize charts after view switch
    setTimeout(() => Object.values(charts).forEach((c) => c.resize()), 50);
  }

  document.getElementById("sideNav").addEventListener("click", (e) => {
    const btn = e.target.closest(".nav-item");
    if (!btn) return;
    showView(btn.dataset.view);
  });

  /* ===== Notifications ===== */
  function hideNotifyPanel() {
    els.notifyPanel.hidden = true;
  }

  function toggleNotifyPanel() {
    const opening = els.notifyPanel.hidden;
    els.notifyPanel.hidden = !opening;
    if (opening) markAllRead();
  }

  els.notifyBtn.onclick = (e) => {
    e.stopPropagation();
    toggleNotifyPanel();
  };
  document.getElementById("closeNotifyBtn").onclick = (e) => {
    e.stopPropagation();
    hideNotifyPanel();
  };
  document.getElementById("markReadBtn").onclick = (e) => {
    e.stopPropagation();
    markAllRead();
  };
  document.getElementById("clearNotifyBtn").onclick = (e) => {
    e.stopPropagation();
    state.notifications = [];
    state.unread = 0;
    renderNotifications();
  };

  document.addEventListener("click", (e) => {
    if (!e.target.closest(".notify-wrap")) hideNotifyPanel();
  });

  function updateNotifyBadge() {
    const n = state.unread;
    const has = n > 0;
    els.notifyBtn.classList.toggle("has-new", has);
    els.notifyDot.hidden = !has;
    els.notifyCount.hidden = !has;
    els.notifyCount.textContent = n > 99 ? "99+" : String(n);

    if (has) {
      els.navAlertBadge.hidden = false;
      els.navAlertBadge.textContent = n > 99 ? "99+" : String(n);
    } else {
      els.navAlertBadge.hidden = true;
    }
  }

  function renderNotifications() {
    if (!state.notifications.length) {
      els.notifyList.innerHTML = '<li class="empty">No notifications</li>';
    } else {
      els.notifyList.innerHTML = state.notifications
        .map((n) => `
          <li class="${n.unread ? "unread" : ""} ${n.kind}">
            <strong>${n.title}</strong>
            <div>${n.message}</div>
            <small>${n.time}</small>
          </li>`)
        .join("");
    }

    if (!state.alerts.length) {
      els.alertList.innerHTML = '<li class="empty">No alerts yet</li>';
    } else {
      els.alertList.innerHTML = state.alerts
        .map((a) => `<li><strong>${a.type}</strong> · ${a.temperature}°C<br><small>${a.time} — ${a.message}</small></li>`)
        .join("");
    }
    updateNotifyBadge();
  }

  function pushNotification(title, message, kind) {
    state.notifications.unshift({
      title,
      message,
      kind: kind || "info",
      time: rwandaDateTime(),
      unread: true,
    });
    if (state.notifications.length > 40) state.notifications.pop();
    state.unread += 1;
    renderNotifications();
  }

  function markAllRead() {
    state.notifications.forEach((n) => { n.unread = false; });
    state.unread = 0;
    renderNotifications();
  }

  function addAlert(type, temperature, message, kind) {
    state.alerts.unshift({
      time: rwandaDateTime(),
      type,
      temperature,
      message,
    });
    if (state.alerts.length > 30) state.alerts.pop();
    pushNotification(type, `${message} (${temperature}°C)`, kind || "critical");
  }

  /* ===== Sensor UI ===== */
  function classifyTemp(t) {
    if (t > 35) return { level: "CRITICAL", label: "Critical (>35°C)" };
    if (t >= 30) return { level: "WARNING", label: "Warning (30–35°C)" };
    return { level: "NORMAL", label: "Normal (<30°C)" };
  }

  function dotColor(el, status) {
    if (!el) return;
    const s = String(status || "").toLowerCase();
    if (s === "connected" || s === "online" || s === "normal") el.style.background = "#1fbf75";
    else if (s === "connecting" || s === "unknown" || s === "waiting" || s === "warning" || s === "reconnecting") el.style.background = "#ffca28";
    else el.style.background = "#ef5350";
  }

  function setMqttUi(connected, statusText) {
    state.mqttConnected = connected;
    const label = statusText || (connected ? "connected" : "disconnected");
    els.mqttPill.textContent = "MQTT: " + label;
    els.mqttPill.className = "pill " + (connected ? "ok" : label.includes("connect") ? "warn" : "bad");
    els.drawerMqtt.textContent = label;
    els.mqttText.textContent = connected ? "connected" : label;
    els.sideMqttText.textContent = label;
    dotColor(els.mqttDot, connected ? "connected" : label);
    dotColor(els.sideMqttDot, connected ? "connected" : label);
  }

  function pushChart(chart, label, value) {
    chart.data.labels.push(label);
    chart.data.datasets[0].data.push(value);
    if (chart.data.labels.length > MAX_POINTS) {
      chart.data.labels.shift();
      chart.data.datasets[0].data.shift();
    }
    chart.update("none");
  }

  function pushAllTemp(label, value) {
    pushChart(charts.temp, label, value);
    pushChart(charts.tempFull, label, value);
  }

  function pushAllHum(label, value) {
    pushChart(charts.hum, label, value);
    pushChart(charts.humFull, label, value);
  }

  function updateHardware(wifi, mqtt, level) {
    const wifiOk = wifi === "connected";
    const mqttOk = mqtt === "connected";
    els.ledGreen.className = wifiOk && mqttOk ? "on-green" : "";
    els.ledYellow.className = level === "WARNING" ? "on-yellow" : "";
    els.ledRed.className = level === "CRITICAL" ? "on-red" : "";
    els.ledBuzz.className = level === "CRITICAL" ? "buzz on-red" : "buzz";
  }

  function setBanner(level, temp, now) {
    const banner = els.alertBannerPage;
    const title = els.alertTitlePage;
    const detail = els.alertDetailPage;
    if (!banner) return;
    banner.hidden = false;
    if (level === "CRITICAL") {
      banner.className = "alert-banner critical";
      title.textContent = "CRITICAL TEMPERATURE ALERT";
      detail.textContent = `Temperature ${temp.toFixed(1)}°C · ${rwandaDateTime(now)} · ACTIVE`;
    } else if (level === "WARNING") {
      banner.className = "alert-banner warning";
      title.textContent = "TEMPERATURE WARNING";
      detail.textContent = `Temperature ${temp.toFixed(1)}°C · ${rwandaDateTime(now)} · 30–35°C range`;
    } else {
      banner.className = "alert-banner";
      title.textContent = "NORMAL STATUS";
      detail.textContent = `Temperature ${temp.toFixed(1)}°C · ${rwandaDateTime(now)} · CLEAR`;
    }
  }

  function applyReading(data) {
    const temp = Number(data.temperature);
    const hum = Number(data.humidity);
    if (!Number.isFinite(temp) || !Number.isFinite(hum)) return;

    const now = new Date();
    const timeLabel = rwandaTimeOnly(now);
    const { level, label } = classifyTemp(temp);
    const wifi = String(data.wifi || "unknown").toLowerCase();
    const mqttStatus = String(data.mqtt || "unknown").toLowerCase();

    state.lastSeen = Date.now();
    state.espOnline = true;

    els.tempValue.textContent = temp.toFixed(2);
    els.humValue.textContent = hum.toFixed(2);
    els.tempValueBig.textContent = temp.toFixed(2);
    els.humValueBig.textContent = hum.toFixed(2);
    els.tempLevel.textContent = label;
    els.tempLevelBig.textContent = label;
    els.condValue.textContent = level;
    els.condMeta.textContent = `Wi-Fi: ${wifi} · MQTT: ${mqttStatus}`;
    els.espValue.textContent = "ONLINE";
    els.espMeta.textContent = `Last: ${rwandaDateTime(now)}`;
    els.updatePill.textContent = `Update: ${timeLabel}`;
    els.updatePill.className = "pill ok";

    els.wifiText.textContent = wifi;
    els.espText.textContent = "online";
    els.sideEspText.textContent = "online";
    dotColor(els.wifiDot, wifi);
    dotColor(els.espDot, "online");
    dotColor(els.sideEspDot, "online");

    setBanner(level, temp, now);

    if (level === "CRITICAL" && state.previousLevel !== "CRITICAL") {
      addAlert("CRITICAL TEMPERATURE ALERT", temp.toFixed(1), "Temperature exceeded 35°C", "critical");
    } else if (state.previousLevel === "CRITICAL" && level !== "CRITICAL") {
      addAlert("CLEARED", temp.toFixed(1), "Temperature returned to safe range", "info");
    } else if (level === "WARNING" && state.previousLevel === "NORMAL") {
      addAlert("TEMPERATURE WARNING", temp.toFixed(1), "Entered warning range 30–35°C", "warning");
    }
    state.previousLevel = level;

    updateHardware(wifi, mqttStatus, level);
    pushAllTemp(timeLabel, temp);
    pushAllHum(timeLabel, hum);

    state.history.unshift({
      time: rwandaDateTime(now),
      temp: temp.toFixed(1) + " °C",
      hum: hum.toFixed(1) + " %",
      wifi,
      mqtt: mqttStatus,
      condition: level,
    });
    if (state.history.length > MAX_ROWS) state.history.pop();
    renderHistoryPage();
  }

  function totalHistoryPages() {
    return Math.max(1, Math.ceil(state.history.length / PAGE_SIZE) || 1);
  }

  function renderHistoryPage() {
    const pages = totalHistoryPages();
    if (state.historyPage > pages) state.historyPage = pages;
    if (state.historyPage < 1) state.historyPage = 1;

    const start = (state.historyPage - 1) * PAGE_SIZE;
    const slice = state.history.slice(start, start + PAGE_SIZE);

    if (!state.history.length) {
      els.historyBody.innerHTML = '<tr><td colspan="6" class="empty">Waiting for ESP32 MQTT data…</td></tr>';
    } else {
      els.historyBody.innerHTML = slice
        .map((r) => `<tr><td>${r.time}</td><td>${r.temp}</td><td>${r.hum}</td><td>${r.wifi}</td><td>${r.mqtt}</td><td>${r.condition}</td></tr>`)
        .join("");
    }

    const info = document.getElementById("recordsPageInfo");
    const prev = document.getElementById("recordsPrev");
    const next = document.getElementById("recordsNext");
    if (info) {
      info.textContent = `Page ${state.historyPage} of ${pages} · ${state.history.length} records · ${PAGE_SIZE}/page`;
    }
    if (prev) prev.disabled = state.historyPage <= 1;
    if (next) next.disabled = state.historyPage >= pages || state.history.length === 0;
  }

  function handleMqttMessage(topic, payload) {
    if (topic !== "rpcollege/esp32/data" && topic !== "rpcollege/esp32/status") return;
    try {
      const data = JSON.parse(payload);
      if (data && data.temperature !== undefined && data.humidity !== undefined) {
        applyReading(data);
      } else if (data) {
        state.lastSeen = Date.now();
      }
    } catch (_) {
      state.lastSeen = Date.now();
    }
  }

  function watchdog() {
    const age = state.lastSeen ? Date.now() - state.lastSeen : null;
    if (!state.lastSeen) {
      els.espValue.textContent = "WAITING";
      els.espText.textContent = "waiting";
      els.sideEspText.textContent = "waiting";
      els.espPill.textContent = "ESP32: waiting";
      els.espPill.className = "pill warn";
      els.drawerEsp.textContent = "waiting";
      dotColor(els.espDot, "waiting");
      dotColor(els.sideEspDot, "waiting");
      state.espOnline = false;
      return;
    }
    if (age > OFFLINE_MS) {
      if (state.espOnline) {
        pushNotification("ESP32 OFFLINE", `No sensor data for ${Math.floor(age / 1000)}s`, "critical");
      }
      els.espValue.textContent = "OFFLINE";
      els.espText.textContent = "offline";
      els.sideEspText.textContent = "offline";
      els.espMeta.textContent = `No data for ${Math.floor(age / 1000)}s`;
      els.espPill.textContent = "ESP32: offline";
      els.espPill.className = "pill bad";
      els.drawerEsp.textContent = "offline";
      dotColor(els.espDot, "offline");
      dotColor(els.sideEspDot, "offline");
      state.espOnline = false;
    } else {
      els.espPill.textContent = `ESP32: online (${Math.floor(age / 1000)}s)`;
      els.espPill.className = "pill ok";
      els.drawerEsp.textContent = "online";
      els.sideEspText.textContent = "online";
      state.espOnline = true;
    }
  }

  const CLOUD_MQTT_WSS = "wss://broker.emqx.io:8084/mqtt";
  const LOCAL_BRIDGE = "ws://127.0.0.1:5500/ws";
  const isLocalHost = /^(localhost|127\.0\.0\.1)$/i.test(location.hostname);

  function defaultBrokerUrl() {
    const saved = localStorage.getItem("iot-mqtt-url-v2");

    // Hosted on Vercel / phone: never use local bridge — always cloud MQTT for live ESP32
    if (!isLocalHost) {
      if (saved && !isBridgeUrl(saved)) return saved;
      return CLOUD_MQTT_WSS;
    }

    // Local PC: Node bridge → broker.emqx.io (same live device data)
    if (saved) return saved;
    return LOCAL_BRIDGE;
  }

  function isBridgeUrl(url) {
    return /\/ws\/?$/.test(url) || url.includes("127.0.0.1:5500") || url.includes("localhost:5500");
  }

  function disconnectAll() {
    if (state.socket) {
      try { state.socket.onclose = null; state.socket.close(); } catch (_) {}
      state.socket = null;
    }
    if (state.mqttClient) {
      try { state.mqttClient.end(true); } catch (_) {}
      state.mqttClient = null;
    }
  }

  function connectBridge(url) {
    const modeEl = document.getElementById("connMode");
    if (modeEl) modeEl.textContent = "Local bridge";

    const ws = new WebSocket(url);
    state.socket = ws;

    ws.onopen = () => {
      els.mqttPill.textContent = "MQTT: bridge linked";
      els.mqttPill.className = "pill warn";
    };

    ws.onmessage = (ev) => {
      let msg;
      try { msg = JSON.parse(ev.data); } catch (_) { return; }
      if (msg.type === "bridge") {
        setMqttUi(!!msg.mqttConnected, msg.status || (msg.mqttConnected ? "connected" : "disconnected"));
        return;
      }
      if (msg.type === "mqtt") handleMqttMessage(msg.topic, msg.payload);
    };

    ws.onclose = () => {
      setMqttUi(false, "disconnected");
      setTimeout(() => connectMqtt(), 3000);
    };

    ws.onerror = () => setMqttUi(false, "error");
  }

  function connectCloudMqtt(url) {
    const modeEl = document.getElementById("connMode");
    if (modeEl) modeEl.textContent = "Cloud MQTT (live / Vercel)";

    if (typeof mqtt === "undefined") {
      setMqttUi(false, "mqtt.js missing");
      return;
    }

    // Anonymous MQTT over WebSockets — no username / password
    const client = mqtt.connect(url, {
      clientId: "web-dht11-" + Math.random().toString(16).slice(2, 10),
      clean: true,
      reconnectPeriod: 2000,
      connectTimeout: 15000,
      protocolVersion: 4,
      keepalive: 30,
    });

    state.mqttClient = client;

    client.on("connect", () => {
      setMqttUi(true, "connected");
      client.subscribe("rpcollege/esp32/#", (err) => {
        if (err) console.error("Subscribe failed", err);
        else console.log("Subscribed rpcollege/esp32/# on", url);
      });
    });

    client.on("reconnect", () => setMqttUi(false, "reconnecting"));
    client.on("close", () => setMqttUi(false, "disconnected"));
    client.on("offline", () => setMqttUi(false, "offline"));
    client.on("error", (err) => {
      console.error("MQTT error", err);
      setMqttUi(false, "error");
    });

    client.on("message", (topic, payload) => {
      handleMqttMessage(topic, payload.toString());
    });
  }

  function connectMqtt() {
    disconnectAll();
    let url = (els.brokerUrl.value || "").trim() || defaultBrokerUrl();

    // On hosted HTTPS site, block accidental local bridge URLs
    if (!isLocalHost && isBridgeUrl(url)) {
      url = CLOUD_MQTT_WSS;
    }

    els.brokerUrl.value = url;
    localStorage.setItem("iot-mqtt-url-v2", url);
    setMqttUi(false, "connecting");

    if (isLocalHost && isBridgeUrl(url)) connectBridge(url);
    else connectCloudMqtt(url);
  }

  els.brokerUrl.value = defaultBrokerUrl();
  document.getElementById("reconnectBtn").onclick = () => connectMqtt();

  document.getElementById("recordsPrev")?.addEventListener("click", () => {
    if (state.historyPage > 1) {
      state.historyPage -= 1;
      renderHistoryPage();
    }
  });
  document.getElementById("recordsNext")?.addEventListener("click", () => {
    if (state.historyPage < totalHistoryPages()) {
      state.historyPage += 1;
      renderHistoryPage();
    }
  });

  showView("overview");
  connectMqtt();
  setInterval(watchdog, 1000);
  renderNotifications();
  renderHistoryPage();
})();
