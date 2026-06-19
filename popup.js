/* Compound popup — self-contained focus timer. State in chrome.storage.local. */

const ICONS = {
  settings: '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
  flame:   '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>',
  play:    '<polygon points="6 3 20 12 6 21 6 3"/>',
  pause:   '<rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/>',
  square:  '<rect x="5" y="5" width="14" height="14" rx="2"/>',
  shield:  '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/>',
  arrowUR: '<path d="M7 17 17 7M7 7h10v10"/>',
};
function svg(name, size = 16, stroke = 2) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round">${ICONS[name] || ""}</svg>`;
}

const ls = {
  get(k, d) { try { const v = localStorage.getItem("compound." + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem("compound." + k, JSON.stringify(v)); } catch {} },
};
function pad(n) { return String(n).padStart(2, "0"); }
function fmt(t) { return `${pad(Math.floor(t / 60))}:${pad(t % 60)}`; }
function fmtMins(m) { const h = Math.floor(m / 60), r = Math.round(m % 60); return h ? `${h}h ${pad(r)}m` : `${m}m`; }
function favicon(d) { return `https://www.google.com/s2/favicons?domain=${d}&sz=32`; }

/* ---- Timer state helpers ---- */
function loadState(cb) {
  chrome.storage.local.get("compoundTimer", ({ compoundTimer }) => cb(compoundTimer || null));
}
function saveStateLocal(s) {
  chrome.storage.local.set({ compoundTimer: s });
}
function calcRemaining(s) {
  if (!s || !s.running) return 0;
  if (s.paused) return Math.max(0, s.totalSecs - (s.elapsedSecs || 0));
  const elapsed = Math.floor((Date.now() - s.startTime) / 1000) + (s.elapsedSecs || 0);
  return Math.max(0, s.totalSecs - elapsed);
}

/* ---- Study tracking (localStorage — shared with newtab) ---- */
function recordSession(mins) {
  const today = new Date().toISOString().slice(0, 10);
  if (ls.get("studiedDate", "") !== today) {
    ls.set("studiedDate", today); ls.set("studiedMins", 0); ls.set("studiedSessions", 0);
  }
  ls.set("studiedMins", ls.get("studiedMins", 0) + mins);
  ls.set("studiedSessions", ls.get("studiedSessions", 0) + 1);
}

/* ---- Chime ---- */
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

/* ---- Ring elements ---- */
const RING_C = 2 * Math.PI * 76;
const arcEl  = document.getElementById("ringArc");
const valEl  = document.getElementById("ringVal");
const lblEl  = document.getElementById("ringLbl");
const ctrls  = document.getElementById("focusControls");
const setArc = (f) => arcEl.setAttribute("stroke-dasharray", `${RING_C * f} ${RING_C}`);

/* ---- Render ---- */
function render(s) {
  const savedLen = ls.get("focusLen", 50);

  if (s && s.running) {
    const remaining = calcRemaining(s);

    if (remaining <= 0 && !s.completed) {
      // Session just finished
      const done = { ...s, running: false, completed: true };
      saveStateLocal(done);
      recordSession(s.len);
      playDone();
      chrome.runtime.sendMessage({ type: "clear-badge" });
      chrome.runtime.sendMessage({ type: "timer-stopped" });
      render(done);
      return;
    }

    // Running — update ring
    valEl.textContent = fmt(remaining);
    lblEl.textContent = s.paused ? "paused" : "remaining";
    setArc(1 - remaining / s.totalSecs);
    arcEl.style.stroke = s.paused ? "var(--warn-500)" : "url(#ringGrad)";

    // Update badge with exact MM:SS while popup is open
    chrome.runtime.sendMessage({ type: "update-badge", text: fmt(remaining), paused: s.paused });

    // Controls
    ctrls.innerHTML = `<div style="display:flex;gap:10px;width:100%">
      <button class="btn btn-secondary" id="ppPause" style="flex:1">
        ${svg(s.paused ? "play" : "pause")} ${s.paused ? "Resume" : "Pause"}
      </button>
      <button class="btn btn-danger" id="ppEnd" style="flex:1">
        ${svg("square", 15)} End
      </button>
    </div>`;
    document.getElementById("ppPause").onclick = () => {
      loadState((cur) => {
        if (!cur) return;
        if (cur.paused) {
          // Resume
          saveStateLocal({ ...cur, paused: false, startTime: Date.now() });
        } else {
          // Pause — freeze elapsed
          const elapsed = Math.floor((Date.now() - cur.startTime) / 1000) + (cur.elapsedSecs || 0);
          saveStateLocal({ ...cur, paused: true, elapsedSecs: elapsed, startTime: null });
        }
      });
    };
    document.getElementById("ppEnd").onclick = stopTimer;

  } else if (s && s.completed) {
    // Done state
    valEl.textContent = "done";
    lblEl.textContent = "great work";
    setArc(1); arcEl.style.stroke = "var(--accent-500)";
    ctrls.innerHTML = `<button class="btn btn-primary btn-full" id="ppNew" style="height:42px">
      ${svg("play", 16)} Start New Session
    </button>`;
    document.getElementById("ppNew").onclick = () => {
      saveStateLocal(null);
      chrome.storage.local.remove("compoundTimer");
      render(null);
    };

  } else {
    // Idle — show duration picker + start
    valEl.textContent = `${savedLen}:00`;
    lblEl.textContent = "ready";
    setArc(0); arcEl.style.stroke = "url(#ringGrad)";
    ctrls.innerHTML = `
      <div class="dur-row">
        <span class="dur-label">Duration</span>
        <button class="dur-adj" id="ppMinus">−</button>
        <input class="dur-input" id="ppLen" type="number" min="1" max="180" value="${savedLen}" />
        <button class="dur-adj" id="ppPlus">+</button>
        <span class="dur-unit">min</span>
      </div>
      <button class="btn btn-primary btn-full" id="ppStart" style="height:42px">
        ${svg("play", 16)} Start Focus Session
      </button>`;
    const inp = document.getElementById("ppLen");
    document.getElementById("ppMinus").onclick = () => { inp.value = Math.max(1, +inp.value - 5); syncLen(inp); };
    document.getElementById("ppPlus").onclick = () => { inp.value = Math.min(180, +inp.value + 5); syncLen(inp); };
    inp.oninput = () => syncLen(inp);
    document.getElementById("ppStart").onclick = () => startTimer(parseInt(inp.value) || savedLen);
  }

  // Study stats
  updateStudyStats();
}

function syncLen(inp) {
  const v = Math.max(1, Math.min(180, parseInt(inp.value) || 1));
  ls.set("focusLen", v);
  valEl.textContent = `${v}:00`;
}

function startTimer(len) {
  ls.set("focusLen", len);
  const s = {
    running: true, paused: false, completed: false,
    startTime: Date.now(), totalSecs: len * 60, elapsedSecs: 0, len,
  };
  saveStateLocal(s);
  chrome.runtime.sendMessage({ type: "timer-started", len });
  render(s);
}

function stopTimer() {
  chrome.storage.local.remove("compoundTimer");
  chrome.runtime.sendMessage({ type: "timer-stopped" });
  chrome.runtime.sendMessage({ type: "clear-badge" });
  render(null);
}

function updateStudyStats() {
  const today = new Date().toISOString().slice(0, 10);
  const isToday = ls.get("studiedDate", "") === today;
  const todayEl = document.getElementById("studiedToday");
  const sessEl  = document.getElementById("sessionsToday");
  if (todayEl) todayEl.textContent = isToday ? fmtMins(ls.get("studiedMins", 0)) : "0m";
  if (sessEl)  sessEl.textContent  = isToday ? ls.get("studiedSessions", 0) : 0;
}

/* ---- Topbar ---- */
document.getElementById("streakBadge").innerHTML = `${svg("flame", 12)} 6`;
const setBtn = document.getElementById("settingsBtn");
setBtn.innerHTML = svg("settings", 17);
setBtn.onclick = () => { if (chrome.runtime?.openOptionsPage) chrome.runtime.openOptionsPage(); };

/* ---- Block list ---- */
(function block() {
  const tags  = document.getElementById("blockTags");
  const sw    = document.getElementById("blockSwitch");
  const label = document.getElementById("blockLabel");
  const DEFAULT = [
    { site: "youtube.com", mins: 252 }, { site: "x.com", mins: 188 },
    { site: "reddit.com", mins: 141 }, { site: "instagram.com", mins: 96 },
    { site: "tiktok.com", mins: 204 },
  ];
  let sites = (ls.get("blockV2", DEFAULT) || []).map((s) => typeof s === "string" ? { site: s, mins: 0 } : s);
  let on    = ls.get("blockOn", true);
  function render() {
    sw.classList.toggle("on", on);
    sw.setAttribute("aria-checked", String(on));
    label.innerHTML = `${svg("shield", 15)} Blocking ${sites.length} sites`;
    tags.style.opacity = on ? "1" : "0.45";
    tags.innerHTML = sites.slice(0, 4).map((s) =>
      `<span class="tag"><img class="fav" src="${favicon(s.site)}" alt="" onerror="this.style.display='none'" />${s.site}</span>`
    ).join("") + (sites.length > 4 ? `<span class="tag">+${sites.length - 4} more</span>` : "");
  }
  sw.onclick = () => {
    on = !on;
    ls.set("blockOn", on);
    if (chrome.storage) chrome.storage.local.set({ compoundBlockOn: on });
    render();
  };
  render();
})();

/* ---- Open dashboard ---- */
const openDash = document.getElementById("openDash");
openDash.innerHTML = `Open dashboard ${svg("arrowUR", 14)}`;
openDash.onclick = () => { chrome.tabs.create({}); window.close(); };

/* ---- Boot: load state, then poll every second while popup is open ---- */
loadState((s) => {
  // If session completed while popup was closed, record study time now
  if (s && s.completed && !s.studyRecorded) {
    recordSession(s.len);
    saveStateLocal({ ...s, studyRecorded: true });
  }
  render(s);
});

// Only re-render while timer is RUNNING — never interrupt idle input field
setInterval(() => {
  loadState((s) => { if (s && s.running) render(s); });
}, 1000);
