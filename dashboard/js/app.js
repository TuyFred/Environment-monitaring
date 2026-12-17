(() => {
  const OFFLINE_MS = 15000;
  const MAX_POINTS = 40;
  const MAX_ROWS = 1000;
  const PAGE_SIZE = 20;
  const HISTORY_KEY = "iot-sensor-records-v1";
  const ALERTS_KEY = "iot-sensor-alerts-v1";
  const NOTIFY_KEY = "iot-sensor-notifications-v1";
  const LEVEL_KEY = "iot-sensor-prev-level-v1";
  const MAX_ALERTS = 100;
  const MAX_NOTIFICATIONS = 80;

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
    filteredHistory: null,
    historyPage: 1,
    filterYear: "",
    filterMonth: "",
    filterDay: "",
    filterMode: "", // "" | "day" | "month"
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

  function writeLocal(key, value) {
    try {
      const text = typeof value === "string" ? value : JSON.stringify(value);
      localStorage.setItem(key, text);
      return localStorage.getItem(key) === text;
    } catch (_) {
      return false;
    }
  }

  function saveAlerts() {
    writeLocal(ALERTS_KEY, state.alerts.slice(0, MAX_ALERTS));
  }

  function saveNotifications() {
    writeLocal(NOTIFY_KEY, {
      unread: state.unread,
      items: state.notifications.slice(0, MAX_NOTIFICATIONS),
    });
  }

  function savePreviousLevel() {
    writeLocal(LEVEL_KEY, state.previousLevel || "NORMAL");
  }

  function persistAll() {
    saveHistory();
    saveAlerts();
    saveNotifications();
    savePreviousLevel();
  }

  function loadAlertsAndNotifications() {
    try {
      const rawAlerts = localStorage.getItem(ALERTS_KEY);
      if (rawAlerts) {
        const parsed = JSON.parse(rawAlerts);
        if (Array.isArray(parsed)) state.alerts = parsed.slice(0, MAX_ALERTS);
      }
    } catch (_) {
      state.alerts = [];
    }

    try {
      const rawNotify = localStorage.getItem(NOTIFY_KEY);
      if (rawNotify) {
        const parsed = JSON.parse(rawNotify);
        if (Array.isArray(parsed?.items)) {
          state.notifications = parsed.items.slice(0, MAX_NOTIFICATIONS);
          state.unread = Number(parsed.unread) || state.notifications.filter((n) => n.unread).length;
        } else if (Array.isArray(parsed)) {
          state.notifications = parsed.slice(0, MAX_NOTIFICATIONS);
          state.unread = state.notifications.filter((n) => n.unread).length;
        }
      }
    } catch (_) {
      state.notifications = [];
      state.unread = 0;
    }

    try {
      const lvl = localStorage.getItem(LEVEL_KEY);
      if (lvl) state.previousLevel = lvl;
    } catch (_) { /* ignore */ }
  }

  function pushNotification(title, message, kind) {
    state.notifications.unshift({
      title,
      message,
      kind: kind || "info",
      time: rwandaDateTime(),
      unread: true,
    });
    if (state.notifications.length > MAX_NOTIFICATIONS) {
      state.notifications.length = MAX_NOTIFICATIONS;
    }
    state.unread += 1;
    saveNotifications();
    renderNotifications();
  }

  function markAllRead() {
    state.notifications.forEach((n) => { n.unread = false; });
    state.unread = 0;
    saveNotifications();
    renderNotifications();
  }

  function addAlert(type, temperature, message, kind) {
    state.alerts.unshift({
      time: rwandaDateTime(),
      ts: new Date().toISOString(),
      type,
      temperature,
      message,
    });
    if (state.alerts.length > MAX_ALERTS) state.alerts.length = MAX_ALERTS;
    saveAlerts();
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
    savePreviousLevel();

    pushAllTemp(timeLabel, temp);
    pushAllHum(timeLabel, hum);

    state.history.unshift({
      time: rwandaDateTime(now),
      ts: now.toISOString(),
      temp: temp.toFixed(1) + " °C",
      hum: hum.toFixed(1) + " %",
      wifi,
      mqtt: mqttStatus,
      condition: level,
    });
    if (state.history.length > MAX_ROWS) state.history.length = MAX_ROWS;
    persistAll();
    refreshFilterOptions();
    renderHistoryPage();
  }

  function loadHistory() {
    try {
      const raw = localStorage.getItem(HISTORY_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        state.history = parsed.slice(0, MAX_ROWS);
      }
    } catch (_) {
      state.history = [];
    }
  }

  function saveHistory() {
    writeLocal(HISTORY_KEY, state.history.slice(0, MAX_ROWS));
  }

  function parseRecordDate(r) {
    if (r && r.ts) {
      const d = new Date(r.ts);
      if (!Number.isNaN(d.getTime())) return d;
    }
    const m = String(r?.time || "").match(/(\d{2})\/(\d{2})\/(\d{4})/);
    if (!m) return null;
    const d = new Date(`${m[3]}-${m[2]}-${m[1]}T12:00:00`);
    return Number.isNaN(d.getTime()) ? null : d;
  }

  function recordParts(r) {
    const d = parseRecordDate(r);
    if (!d) {
      const m = String(r?.time || "").match(/(\d{2})\/(\d{2})\/(\d{4})/);
      if (!m) return null;
      return { year: m[3], month: m[2], day: m[1] };
    }
    const fmt = new Intl.DateTimeFormat("en-GB", {
      timeZone: RWANDA_TZ,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
    const parts = Object.fromEntries(fmt.formatToParts(d).filter((p) => p.type !== "literal").map((p) => [p.type, p.value]));
    return { year: parts.year, month: parts.month, day: parts.day };
  }

  function getActiveRows() {
    return state.filteredHistory || state.history;
  }

  function filterLabel() {
    if (!state.filterMode) return "all";
    if (state.filterMode === "month") return `${state.filterYear}-${state.filterMonth}`;
    return `${state.filterYear}-${state.filterMonth}-${state.filterDay}`;
  }

  function updateCalLabel() {
    const label = document.getElementById("calSelectedLabel");
    if (!label) return;
    if (!state.filterMode) {
      label.textContent = "Date";
      return;
    }
    if (state.filterMode === "month") {
      label.textContent = `${state.filterYear}-${state.filterMonth}`;
      return;
    }
    label.textContent = `${state.filterYear}-${state.filterMonth}-${state.filterDay}`;
  }

  function applyCalendarFilter() {
    if (!state.filterMode) {
      state.filteredHistory = null;
    } else {
      state.filteredHistory = state.history.filter((r) => {
        const p = recordParts(r);
        if (!p) return false;
        if (p.year !== state.filterYear || p.month !== state.filterMonth) return false;
        if (state.filterMode === "day" && p.day !== state.filterDay) return false;
        return true;
      });
    }
    state.historyPage = 1;
    updateCalLabel();
    renderHistoryPage();
  }

  function daysInMonth(year, month) {
    return new Date(Number(year), Number(month), 0).getDate();
  }

  function mondayFirstWeekday(year, month) {
    const jsDay = new Date(Number(year), Number(month) - 1, 1).getDay();
    return (jsDay + 6) % 7;
  }

  function renderCalendarDays() {
    const yearEl = document.getElementById("calYear");
    const monthEl = document.getElementById("calMonth");
    const daysEl = document.getElementById("calDays");
    if (!yearEl || !monthEl || !daysEl) return;

    const year = yearEl.value;
    const month = monthEl.value;
    const total = daysInMonth(year, month);
    const offset = mondayFirstWeekday(year, month);
    const cells = [];

    for (let i = 0; i < offset; i += 1) {
      cells.push('<button type="button" disabled></button>');
    }
    for (let d = 1; d <= total; d += 1) {
      const day = String(d).padStart(2, "0");
      const selected =
        state.filterMode === "day" &&
        state.filterYear === year &&
        state.filterMonth === month &&
        state.filterDay === day
          ? " selected"
          : "";
      cells.push(`<button type="button" data-day="${day}" class="${selected.trim()}">${d}</button>`);
    }
    daysEl.innerHTML = cells.join("");
  }

  function initCalendarYears() {
    const yearEl = document.getElementById("calYear");
    const monthEl = document.getElementById("calMonth");
    if (!yearEl || !monthEl) return;

    const now = new Date();
    const years = [];
    for (let y = 2030; y >= 2020; y -= 1) years.push(String(y));
    yearEl.innerHTML = years.map((y) => `<option value="${y}">${y}</option>`).join("");

    const currentYear = String(now.getFullYear());
    yearEl.value = years.includes(currentYear) ? currentYear : "2030";
    monthEl.value = String(now.getMonth() + 1).padStart(2, "0");
    renderCalendarDays();
  }

  function refreshFilterOptions() {
    renderCalendarDays();
    updateCalLabel();
  }

  function downloadCsvReport() {
    const rows = getActiveRows();
    if (!rows.length) {
      pushNotification("No records", "No data for the selected date filter.", "warning");
      return;
    }

    const header = ["Time", "Temperature", "Humidity", "Wi-Fi", "MQTT", "Condition"];
    const lines = [header.join(",")];
    for (const r of rows) {
      const cells = [r.time, r.temp, r.hum, r.wifi, r.mqtt, r.condition].map((v) => {
        const s = String(v ?? "");
        return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
      });
      lines.push(cells.join(","));
    }

    const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
    const blob = new Blob([lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `iot-report-${stamp}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    pushNotification("CSV downloaded", `${rows.length} records (${filterLabel()})`, "info");
  }

  function downloadPdfReport() {
    const rows = getActiveRows();
    if (!rows.length) {
      pushNotification("No records", "No data for the selected date filter.", "warning");
      return;
    }
    if (!window.jspdf?.jsPDF) {
      pushNotification("PDF unavailable", "PDF library failed to load. Try CSV instead.", "warning");
      return;
    }

    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });
    doc.setFontSize(14);
    doc.text("IoT Environment Monitoring — Sensor Report", 40, 36);
    doc.setFontSize(10);
    doc.text(`RP-Kigali College | Filter: ${filterLabel()} | Records: ${rows.length}`, 40, 54);
    doc.text(`Generated: ${rwandaDateTime()}`, 40, 70);

    const body = rows.map((r) => [r.time, r.temp, r.hum, r.wifi, r.mqtt, r.condition]);
    doc.autoTable({
      startY: 84,
      head: [["Time", "Temperature", "Humidity", "Wi-Fi", "MQTT", "Condition"]],
      body,
      styles: { fontSize: 8, cellPadding: 4 },
      headStyles: { fillColor: [21, 101, 192] },
      alternateRowStyles: { fillColor: [245, 248, 252] },
    });

    const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
    doc.save(`iot-report-${stamp}.pdf`);
    pushNotification("PDF downloaded", `${rows.length} records (${filterLabel()})`, "info");
  }

  function clearSavedRecords() {
    if (!state.history.length) return;
    if (!confirm("Clear all saved sensor records on this device?")) return;
    state.history = [];
    state.filteredHistory = null;
    state.historyPage = 1;
    persistAll();
    refreshFilterOptions();
    renderHistoryPage();
    pushNotification("Records cleared", "Saved history removed from this device", "info");
  }

  function totalHistoryPages() {
    return Math.max(1, Math.ceil(getActiveRows().length / PAGE_SIZE) || 1);
  }

  function renderHistoryPage() {
    const rows = getActiveRows();
    const pages = totalHistoryPages();
    if (state.historyPage > pages) state.historyPage = pages;
    if (state.historyPage < 1) state.historyPage = 1;

    const start = (state.historyPage - 1) * PAGE_SIZE;
    const slice = rows.slice(start, start + PAGE_SIZE);

    if (!rows.length) {
      els.historyBody.innerHTML = '<tr><td colspan="6" class="empty">No records for this filter — waiting for ESP32 data…</td></tr>';
    } else {
      els.historyBody.innerHTML = slice
        .map((r) => `<tr><td>${r.time}</td><td>${r.temp}</td><td>${r.hum}</td><td>${r.wifi}</td><td>${r.mqtt}</td><td>${r.condition}</td></tr>`)
        .join("");
    }

    const info = document.getElementById("recordsPageInfo");
    const prev = document.getElementById("recordsPrev");
    const next = document.getElementById("recordsNext");
    const csvBtn = document.getElementById("downloadCsvBtn");
    const pdfBtn = document.getElementById("downloadPdfBtn");
    if (info) {
      const scope = state.filteredHistory ? `filtered ${rows.length} of ${state.history.length}` : `${state.history.length} saved`;
      info.textContent = `Page ${state.historyPage} of ${pages} · ${scope} · ${PAGE_SIZE}/page`;
    }
    if (prev) prev.disabled = state.historyPage <= 1;
    if (next) next.disabled = state.historyPage >= pages || rows.length === 0;
    if (csvBtn) csvBtn.disabled = rows.length === 0;
    if (pdfBtn) pdfBtn.disabled = rows.length === 0;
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
  document.getElementById("downloadCsvBtn")?.addEventListener("click", downloadCsvReport);
  document.getElementById("downloadPdfBtn")?.addEventListener("click", downloadPdfReport);
  document.getElementById("clearRecordsBtn")?.addEventListener("click", clearSavedRecords);

  const calToggle = document.getElementById("calendarToggle");
  const calPanel = document.getElementById("calendarPanel");
  calToggle?.addEventListener("click", (e) => {
    e.stopPropagation();
    const open = calPanel?.hasAttribute("hidden");
    if (!calPanel) return;
    if (open) {
      calPanel.removeAttribute("hidden");
      calToggle.classList.add("open");
      renderCalendarDays();
    } else {
      calPanel.setAttribute("hidden", "");
      calToggle.classList.remove("open");
    }
  });

  document.getElementById("calYear")?.addEventListener("change", renderCalendarDays);
  document.getElementById("calMonth")?.addEventListener("change", renderCalendarDays);

  document.getElementById("calDays")?.addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-day]");
    if (!btn) return;
    state.filterYear = document.getElementById("calYear").value;
    state.filterMonth = document.getElementById("calMonth").value;
    state.filterDay = btn.getAttribute("data-day");
    state.filterMode = "day";
    applyCalendarFilter();
    renderCalendarDays();
    calPanel?.setAttribute("hidden", "");
    calToggle?.classList.remove("open");
  });

  document.getElementById("calWholeMonth")?.addEventListener("click", () => {
    state.filterYear = document.getElementById("calYear").value;
    state.filterMonth = document.getElementById("calMonth").value;
    state.filterDay = "";
    state.filterMode = "month";
    applyCalendarFilter();
    renderCalendarDays();
    calPanel?.setAttribute("hidden", "");
    calToggle?.classList.remove("open");
  });

  document.getElementById("calClear")?.addEventListener("click", () => {
    state.filterYear = "";
    state.filterMonth = "";
    state.filterDay = "";
    state.filterMode = "";
    applyCalendarFilter();
    renderCalendarDays();
    calPanel?.setAttribute("hidden", "");
    calToggle?.classList.remove("open");
  });

  document.addEventListener("click", (e) => {
    const picker = document.getElementById("calPicker");
    if (!picker || !calPanel || calPanel.hasAttribute("hidden")) return;
    if (!picker.contains(e.target)) {
      calPanel.setAttribute("hidden", "");
      calToggle?.classList.remove("open");
    }
  });

  loadHistory();
  loadAlertsAndNotifications();
  initCalendarYears();
  refreshFilterOptions();

  window.addEventListener("pagehide", persistAll);
  window.addEventListener("beforeunload", persistAll);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") persistAll();
  });

  function appIsInstalled() {
    return window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
  }

  function phoneKind() {
    const ua = navigator.userAgent || "";
    const ipadOs = navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;
    if (/iphone|ipad|ipod/i.test(ua) || ipadOs) return "iphone";
    if (/android/i.test(ua)) return "android";
    return "desktop";
  }

  function isIosSafari() {
    const ua = navigator.userAgent || "";
    return phoneKind() === "iphone" && /safari/i.test(ua) && !/crios|fxios|edgios|opios|instagram|fbav|line\//i.test(ua);
  }

  function publicAppUrl() {
    if (location.protocol === "https:" && !/localhost|127\.0\.0\.1/i.test(location.hostname)) {
      return location.origin + "/";
    }
    return "https://iot-environmental-monitoring-system.vercel.app/";
  }

  function fillInstallSteps(items) {
    const list = document.getElementById("installSteps");
    if (!list) return;
    list.innerHTML = items.map((step) => `<li>${step}</li>`).join("");
  }

  function installHelpText(platform) {
    if (platform === "iphone") return "";
    return "1. Open this page in Chrome.\n2. Tap Install, or open the menu and choose Install app.\n3. Open DHT11 Monitor from your home screen. Live data works the same as the website.";
  }

  function setInstallStatus(text) {
    const el = document.getElementById("installStatus");
    if (el) el.textContent = text;
  }

  function showInstallSheet(platform) {
    const sheet = document.getElementById("installSheet");
    const help = document.getElementById("installHelp");
    const title = document.getElementById("installTitle");
    const shareBtn = document.getElementById("iosShareBtn");
    const steps = document.getElementById("installSteps");
    if (platform === "iphone") {
      if (title) title.textContent = "Add DHT11 to iPhone";
      if (isIosSafari()) {
        fillInstallSteps([
          "Tap Add to iPhone below, or tap the Safari Share button.",
          "Choose Add to Home Screen.",
          "Tap Add. Open the DHT11 icon. Temperature and humidity stay live.",
        ]);
        if (help) help.textContent = "";
        if (shareBtn) shareBtn.hidden = false;
      } else if (phoneKind() === "iphone") {
        fillInstallSteps([
          "This browser cannot install the app.",
          "Copy the link and open it in Safari.",
          "In Safari tap Share, then Add to Home Screen.",
        ]);
        if (help) help.textContent = publicAppUrl();
        if (shareBtn) {
          shareBtn.hidden = false;
          shareBtn.textContent = "Copy Safari link";
        }
      } else {
        fillInstallSteps([
          "On iPhone, open this link in Safari:",
          publicAppUrl(),
          "Tap Share, then Add to Home Screen, then open the DHT11 icon.",
        ]);
        if (help) help.textContent = "";
        if (shareBtn) {
          shareBtn.hidden = false;
          shareBtn.textContent = "Copy iPhone link";
        }
      }
    } else {
      if (title) title.textContent = "Android app";
      if (steps) steps.innerHTML = "";
      if (help) help.textContent = installHelpText(platform);
      if (shareBtn) shareBtn.hidden = true;
    }
    if (sheet) sheet.hidden = false;
  }

  async function shareToIphone() {
    const url = publicAppUrl();
    if (isIosSafari() && navigator.share) {
      try {
        await navigator.share({ title: "DHT11 Monitor", url });
        return;
      } catch (err) {
        if (err && err.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setInstallStatus("Link copied. Open it in Safari, then Add to Home Screen.");
    } catch (_) {
      setInstallStatus(url);
    }
  }

  async function downloadApp(platform) {
    if (appIsInstalled()) {
      setInstallStatus("App is already installed. Open DHT11 Monitor from your home screen.");
      return;
    }

    if (platform === "iphone") {
      showInstallSheet("iphone");
      return;
    }

    const promptEvent = window.__dhtInstallPrompt;
    if (platform === "android" && promptEvent && typeof promptEvent.prompt === "function") {
      promptEvent.prompt();
      const choice = await promptEvent.userChoice;
      window.__dhtInstallPrompt = null;
      if (choice.outcome === "accepted") {
        setInstallStatus("Android app installed.");
      }
      return;
    }

    showInstallSheet(platform);
  }

  function refreshInstallButtons() {
    const kind = phoneKind();
    document.querySelectorAll(".store-btn, .store-card").forEach((btn) => btn.classList.remove("active"));
    if (kind === "android") {
      document.getElementById("downloadAndroidBtn")?.classList.add("active");
    }
    if (kind === "iphone") {
      document.getElementById("downloadIphoneBtn")?.classList.add("active");
    }
    if (appIsInstalled()) setInstallStatus("Installed. Open the app icon to use live data.");
  }

  document.getElementById("downloadAndroidBtn")?.addEventListener("click", () => downloadApp("android"));
  document.getElementById("downloadIphoneBtn")?.addEventListener("click", () => downloadApp("iphone"));
  document.getElementById("downloadAndroidSettings")?.addEventListener("click", () => downloadApp("android"));
  document.getElementById("downloadIphoneSettings")?.addEventListener("click", () => downloadApp("iphone"));
  document.getElementById("closeInstallSheet")?.addEventListener("click", () => {
    const sheet = document.getElementById("installSheet");
    if (sheet) sheet.hidden = true;
  });
  document.getElementById("iosShareBtn")?.addEventListener("click", shareToIphone);
  window.addEventListener("dht-install-ready", refreshInstallButtons);
  window.addEventListener("appinstalled", () => {
    window.__dhtInstallPrompt = null;
    refreshInstallButtons();
    setInstallStatus("App installed.");
  });

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }

  refreshInstallButtons();
  showView("overview");
  connectMqtt();
  setInterval(watchdog, 1000);
  renderNotifications();
  renderHistoryPage();
})();
