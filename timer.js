/* Compound — Focus Timer popup window. MV3-safe, offline. */

/* ---------- icons ---------- */
const ICONS = {
  play: '<polygon points="6 3 20 12 6 21 6 3"/>',
  pause: '<rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/>',
  square: '<rect x="5" y="5" width="14" height="14" rx="2"/>',
};
function svg(name, size = 16, stroke = 2) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round">${ICONS[name] || ""}</svg>`;
}

/* ---------- storage (shared with newtab via same extension origin) ---------- */
const store = {
  get(k, d) { try { const v = localStorage.getItem("compound." + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem("compound." + k, JSON.stringify(v)); } catch {} },
};
function pad(n) { return String(n).padStart(2, "0"); }
function fmtMins(m) {
  const h = Math.floor(m / 60), r = Math.round(m % 60);
  return h ? `${h}h ${pad(r)}m` : `${m}m`;
}

/* ---------- study tracking ---------- */
function today() { return new Date().toISOString().slice(0, 10); }
function ensureToday() {
  if (store.get("studiedDate", "") !== today()) {
    store.set("studiedDate", today());
    store.set("studiedMins", 0);
    store.set("studiedSessions", 0);
  }
}
function recordSession(mins) {
  ensureToday();
  store.set("studiedMins", store.get("studiedMins", 0) + mins);
  store.set("studiedSessions", store.get("studiedSessions", 0) + 1);
}
function renderStats() {
  ensureToday();
  document.getElementById("statTime").textContent = fmtMins(store.get("studiedMins", 0));
  document.getElementById("statSessions").textContent = store.get("studiedSessions", 0);
}

/* ---------- completion sound (4-note ascending chime) ---------- */
function playDone() {
  try {
    const ctx = new AudioContext();
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      const osc = ctx.createOscillator(), g = ctx.createGain();
      osc.connect(g); g.connect(ctx.destination);
      osc.type = "sine"; osc.frequency.value = freq;
      const t = ctx.currentTime + i * 0.18;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.35, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.7);
      osc.start(t); osc.stop(t + 0.7);
    });
  } catch {}
}
function notifyDone(mins) {
  if (typeof chrome !== "undefined" && chrome.notifications) {
    chrome.notifications.create("focus-done", {
      type: "basic", iconUrl: "icons/icon128.png",
      title: "Focus session complete",
      message: `${mins} minutes done. Great work — take a break.`,
      priority: 2,
    });
  }
}

/* ---------- timer ---------- */
const RING_C = 2 * Math.PI * 72;
const arcEl = document.getElementById("timerArc");
const valEl = document.getElementById("timerVal");
const lblEl = document.getElementById("timerLbl");
const ctrls = document.getElementById("timerControls");

let len = store.get("focusLen", 50);
let running = false, paused = false, remaining = len * 60, timer = null;
const fmt = (t) => `${pad(Math.floor(t / 60))}:${pad(t % 60)}`;
const setArc = (f) => arcEl.setAttribute("stroke-dasharray", `${RING_C * f} ${RING_C}`);

/* Persist state so popup.js can mirror it live */
function saveState() {
  store.set("timerState", { running, paused, remaining, len, ts: Date.now() });
}

/* Push countdown to the toolbar icon badge (like a macOS menu bar timer) */
function pushBadge() {
  if (typeof chrome === "undefined" || !chrome.runtime) return;
  if (!running) {
    chrome.runtime.sendMessage({ type: "clear-badge" });
    return;
  }
  chrome.runtime.sendMessage({ type: "update-badge", text: fmt(remaining), paused });
}

function renderRing() {
  if (running) {
    valEl.textContent = fmt(remaining);
    lblEl.textContent = paused ? "paused" : "remaining";
    setArc(1 - remaining / (len * 60));
    arcEl.style.stroke = paused ? "var(--warn-500)" : "url(#ringGrad)";
  } else if (remaining === 0) {
    valEl.textContent = "done";
    lblEl.textContent = "great work";
    setArc(1); arcEl.style.stroke = "var(--accent-500)";
  } else {
    valEl.textContent = `${len}:00`;
    lblEl.textContent = "ready";
    setArc(0); arcEl.style.stroke = "url(#ringGrad)";
  }
}

function renderControls() {
  if (running) {
    ctrls.innerHTML = `<div class="t-row">
      <button class="btn btn-secondary" id="pauseBtn" style="flex:1">${svg(paused ? "play" : "pause", 16)} ${paused ? "Resume" : "Pause"}</button>
      <button class="btn btn-danger" id="endBtn" style="flex:1">${svg("square", 15)} End</button>
    </div>`;
    document.getElementById("pauseBtn").onclick = () => { paused = !paused; saveState(); pushBadge(); renderRing(); renderControls(); };
    document.getElementById("endBtn").onclick = stop;
  } else {
    ctrls.innerHTML = `
      <div class="dur-row">
        <span class="dur-label">Duration</span>
        <button class="dur-adj" id="durMinus">−</button>
        <input class="dur-input" id="durInput" type="number" min="1" max="180" value="${len}" />
        <button class="dur-adj" id="durPlus">+</button>
        <span class="dur-unit">min</span>
      </div>
      <button class="btn btn-primary btn-full" id="startBtn" style="height:44px;font-size:15px">${svg("play", 17)} Start Focus Session</button>`;
    const inp = document.getElementById("durInput");
    document.getElementById("durMinus").onclick = () => { inp.value = Math.max(1, +inp.value - 5); syncLen(inp); };
    document.getElementById("durPlus").onclick = () => { inp.value = Math.min(180, +inp.value + 5); syncLen(inp); };
    inp.oninput = () => syncLen(inp);
    inp.onblur = () => { if (!inp.value || +inp.value < 1) { inp.value = 1; syncLen(inp); } };
    document.getElementById("startBtn").onclick = start;
  }
}

function syncLen(inp) {
  const v = Math.max(1, Math.min(180, parseInt(inp.value) || len));
  len = v;
  store.set("focusLen", len);
  if (!running) { remaining = len * 60; renderRing(); }
}

function start() {
  remaining = len * 60; running = true; paused = false;
  saveState(); pushBadge(); renderRing(); renderControls(); loop();
}
function stop() {
  running = false; paused = false; clearInterval(timer);
  remaining = len * 60; saveState(); pushBadge(); renderRing(); renderControls();
}
function loop() {
  clearInterval(timer);
  timer = setInterval(() => {
    if (paused) return;
    remaining = Math.max(0, remaining - 1);
    saveState(); pushBadge();
    renderRing();
    if (remaining === 0) {
      clearInterval(timer); running = false;
      recordSession(len);
      saveState(); pushBadge();
      renderRing(); renderControls(); renderStats();
      playDone(); notifyDone(len);
    }
  }, 1000);
}

/* Receive commands from popup.js via localStorage storage event */
window.addEventListener("storage", (e) => {
  if (e.key !== "compound.timerCmd") return;
  const cmd = e.newValue ? JSON.parse(e.newValue) : null;
  localStorage.removeItem("compound.timerCmd");
  if (!cmd) return;
  if (cmd === "toggle-pause" && running) { paused = !paused; saveState(); pushBadge(); renderRing(); renderControls(); }
  if (cmd === "stop") stop();
});

renderStats();
renderRing();
renderControls();
