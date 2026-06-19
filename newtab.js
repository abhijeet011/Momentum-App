/* ============================================================
   Compound — Momentum-style new tab. Vanilla, MV3-safe, offline.
   State shared with the popup via localStorage (compound.*).
   ============================================================ */

/* ---------- icons (Lucide paths) ---------- */
const ICONS = {
  search: '<path d="M21 21l-4.3-4.3"/><circle cx="11" cy="11" r="8"/>',
  settings: '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
  flame: '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>',
  play: '<polygon points="6 3 20 12 6 21 6 3"/>',
  pause: '<rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/>',
  square: '<rect x="5" y="5" width="14" height="14" rx="2"/>',
  plus: '<path d="M5 12h14M12 5v14"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  globe: '<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21"/>',
  check2: '<path d="M9 12l2 2 4-4"/><circle cx="12" cy="12" r="10"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  target: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
  shield: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/>',
};
function svg(name, size = 16, stroke = 2, color = "currentColor") {
  return `<svg class="lucide" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round">${ICONS[name] || ""}</svg>`;
}

/* ---------- storage ---------- */
const store = {
  get(k, d) { try { const v = localStorage.getItem("compound." + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem("compound." + k, JSON.stringify(v)); } catch {} },
};
function pad(n) { return String(n).padStart(2, "0"); }
function favicon(d) { return `https://www.google.com/s2/favicons?domain=${d}&sz=64`; }
function escapeHtml(s) { const d = document.createElement("div"); d.textContent = s; return d.innerHTML; }
function fmtMins(min) {
  const h = Math.floor(min / 60), m = Math.round(min % 60);
  return h ? `${h}h ${pad(m)}m` : `${m}m`;
}

/* ---------- scenes (offline CSS backdrops, dark + on-brand) ---------- */
const SCENES = [
  // deep aurora
  "radial-gradient(120% 90% at 18% 12%, rgba(52,222,137,0.22), transparent 45%), radial-gradient(120% 90% at 88% 90%, rgba(31,107,160,0.30), transparent 50%), linear-gradient(160deg, #0b1f1a 0%, #0a121a 48%, #080a0e 100%)",
  // dusk
  "radial-gradient(120% 90% at 78% 16%, rgba(245,165,36,0.20), transparent 46%), radial-gradient(120% 100% at 12% 96%, rgba(124,92,255,0.22), transparent 52%), linear-gradient(165deg, #20131f 0%, #14101d 50%, #0a0a12 100%)",
  // forest night
  "radial-gradient(130% 100% at 50% 6%, rgba(52,222,137,0.16), transparent 42%), radial-gradient(120% 90% at 85% 88%, rgba(22,155,92,0.22), transparent 50%), linear-gradient(170deg, #0c1a16 0%, #0a130f 55%, #07100b 100%)",
  // tide
  "radial-gradient(120% 90% at 16% 14%, rgba(91,157,255,0.22), transparent 46%), radial-gradient(130% 100% at 90% 92%, rgba(52,222,137,0.18), transparent 52%), linear-gradient(160deg, #0a1622 0%, #0a1019 50%, #080a0e 100%)",
];
function initScene() {
  const el = document.getElementById("scene");
  let idx = store.get("scene", null);
  if (idx == null) idx = new Date().getDate() % SCENES.length;
  const apply = () => { el.style.background = SCENES[idx]; el.style.backgroundSize = "cover"; };
  apply();
  document.getElementById("sceneBtn").innerHTML = svg("image", 18);
  document.getElementById("sceneBtn").onclick = () => {
    idx = (idx + 1) % SCENES.length;
    store.set("scene", idx);
    el.style.opacity = "0";
    setTimeout(() => { apply(); el.style.opacity = "1"; }, 220);
  };
}

/* ---------- top bar: date + streak + settings ---------- */
function initTop() {
  const d = new Date();
  document.getElementById("weather").innerHTML =
    `${svg("calendar", 16)}<span>${d.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}</span>`;
  document.getElementById("streakBtn").innerHTML = `${svg("flame", 16, 2, "#F5A524")}<span>6 day streak</span>`;
  const s = document.getElementById("settingsBtn");
  s.innerHTML = svg("settings", 18);
  s.onclick = () => { if (typeof chrome !== "undefined" && chrome.runtime?.openOptionsPage) chrome.runtime.openOptionsPage(); };
}

/* ---------- clock + greeting + name ---------- */
function initClockGreeting() {
  const clock = document.getElementById("clock");
  const greet = document.getElementById("greeting");

  function render() {
    const d = new Date();
    let h = d.getHours();
    const ampm = h < 12 ? "AM" : "PM";
    let h12 = h % 12; if (h12 === 0) h12 = 12;
    clock.innerHTML = `${h12}:${pad(d.getMinutes())}<span class="ampm">${ampm}</span>`;
    const g = h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
    const name = store.get("name", "");
    greet.innerHTML = `${g}, <span class="name" contenteditable="true" spellcheck="false">${escapeHtml(name || "friend")}</span>`;
    wireName();
  }
  function wireName() {
    const el = greet.querySelector(".name");
    if (!el) return;
    el.addEventListener("focus", () => {
      if ((store.get("name", "") || "") === "") el.textContent = "";
      requestAnimationFrame(() => {
        const r = document.createRange(); r.selectNodeContents(el);
        const sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(r);
      });
    });
    const commit = () => {
      const v = el.textContent.trim().slice(0, 40);
      store.set("name", v);
      if (!v) el.textContent = "friend";
    };
    el.addEventListener("blur", commit);
    el.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); el.blur(); } });
  }
  render();
  setInterval(render, 20000);
}

/* ---------- main focus task ---------- */
function initMainFocus() {
  const area = document.getElementById("focusArea");
  let task = store.get("mainFocus", null);

  function render() {
    if (!task || !task.text) {
      area.innerHTML = `
        <div class="ask">What is your main focus for today?</div>
        <div class="focus-input"><form class="frost" id="mfForm">
          <input id="mfInput" type="text" maxlength="80" placeholder="Type one thing that matters and press Enter" />
        </form></div>`;
      const input = area.querySelector("#mfInput");
      area.querySelector("#mfForm").addEventListener("submit", (e) => {
        e.preventDefault();
        const v = input.value.trim();
        if (!v) return;
        task = { text: v, done: false }; save();
      });
    } else {
      area.innerHTML = `
        <div class="focus-set ${task.done ? "done" : ""}">
          <button class="big-check" id="mfCheck" aria-label="Mark done">${svg("check", 18, 3)}</button>
          <span class="task">${escapeHtml(task.text)}</span>
          <button class="clear" id="mfClear" aria-label="Clear focus">${svg("x", 18)}</button>
        </div>
        ${task.done ? `<div class="focus-done-note">Nice. That's the one that mattered today.</div>` : ``}`;
      area.querySelector("#mfCheck").onclick = () => { task.done = !task.done; save(); };
      area.querySelector("#mfClear").onclick = () => { task = null; save(); };
    }
  }
  function save() { store.set("mainFocus", task); render(); }
  render();
}

/* ---------- search ---------- */
const ENGINES = [
  { id: "google", label: "Google", url: "https://www.google.com/search?q=" },
  { id: "duck", label: "DuckDuckGo", url: "https://duckduckgo.com/?q=" },
  { id: "bing", label: "Bing", url: "https://www.bing.com/search?q=" },
];
function looksLikeUrl(s) {
  const t = s.trim();
  if (/\s/.test(t)) return false;
  return /^https?:\/\//i.test(t) || /^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(t);
}
function initSearch() {
  document.getElementById("searchGlass").innerHTML = svg("search", 19);
  document.getElementById("searchGo").innerHTML = svg("search", 17, 2.4);
  const input = document.getElementById("searchInput");
  const engineBtn = document.getElementById("engineBtn");
  let idx = ENGINES.findIndex((e) => e.id === store.get("engine", "google"));
  if (idx < 0) idx = 0;
  const renderEngine = () => { engineBtn.innerHTML = `${ENGINES[idx].label}`; };
  renderEngine();
  engineBtn.onclick = () => { idx = (idx + 1) % ENGINES.length; store.set("engine", ENGINES[idx].id); renderEngine(); input.focus(); };
  document.getElementById("searchForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const q = input.value.trim(); if (!q) return;
    window.location.href = looksLikeUrl(q)
      ? (/^https?:\/\//i.test(q) ? q : "https://" + q)
      : ENGINES[idx].url + encodeURIComponent(q);
  });
}

/* ---------- quote ---------- */
const QUOTES = [
  { q: "It is not that we have a short time to live, but that we waste much of it.", who: "Seneca" },
  { q: "You could leave life right now. Let that determine what you do and say and think.", who: "Marcus Aurelius" },
  { q: "How we spend our days is, of course, how we spend our lives.", who: "Annie Dillard" },
  { q: "Lost time is never found again.", who: "Benjamin Franklin" },
  { q: "The key is not to prioritize what's on your schedule, but to schedule your priorities.", who: "Stephen Covey" },
  { q: "Until we can manage time, we can manage nothing else.", who: "Peter Drucker" },
  { q: "Either you run the day, or the day runs you.", who: "Jim Rohn" },
];
function initQuote() {
  const el = document.getElementById("quote");
  const day = Math.floor(Date.now() / 86400000);
  const pick = QUOTES[day % QUOTES.length];
  el.querySelector(".q").textContent = `“${pick.q}”`;
  el.querySelector(".who").textContent = pick.who;
}

/* ---------- widget open/close ---------- */
function widget(btnId, panelId, label, icon) {
  const btn = document.getElementById(btnId);
  const panel = document.getElementById(panelId);
  btn.innerHTML = `${svg(icon, 16)}<span>${label}</span>`;
  btn.onclick = (e) => {
    e.stopPropagation();
    const open = panel.classList.toggle("open");
    document.querySelectorAll(".panel.open").forEach((p) => { if (p !== panel) p.classList.remove("open"); });
  };
  panel.addEventListener("click", (e) => e.stopPropagation());
}
document.addEventListener("click", () => document.querySelectorAll(".panel.open").forEach((p) => p.classList.remove("open")));

/* ---------- to-do ---------- */
const DEFAULT_PLAN = [
  { id: 1, text: "Draft the launch changelog", done: false },
  { id: 2, text: "Review Dana's pull request", done: true },
  { id: 3, text: "30 min deep reading", done: false },
];
function initTodo() {
  document.getElementById("todoTtl").innerHTML = `${svg("list", 17)} To-do`;
  const list = document.getElementById("planList");
  const count = document.getElementById("todoCount");
  const input = document.getElementById("planInput");
  const addBtn = document.getElementById("planAdd");
  addBtn.innerHTML = svg("plus", 18);
  let items = store.get("plan", DEFAULT_PLAN);

  function render() {
    const done = items.filter((i) => i.done).length;
    count.textContent = `${done}/${items.length}`;
    list.innerHTML = items.length ? items.map((i) => `
      <div class="plan-item ${i.done ? "done" : ""}" data-id="${i.id}">
        <button class="cbox ${i.done ? "on" : ""}" aria-label="Toggle">${svg("check", 12, 3.2, "var(--accent-ink)")}</button>
        <span class="grow">${escapeHtml(i.text)}</span>
        <button class="icon-btn del" aria-label="Remove" style="width:26px;height:26px">${svg("x", 14)}</button>
      </div>`).join("") : `<div style="font-size:var(--text-sm);color:rgba(255,255,255,0.5)">Nothing yet. Add the small stuff so your head's clear.</div>`;
    list.querySelectorAll(".plan-item").forEach((row) => {
      const id = Number(row.dataset.id);
      row.querySelector(".cbox").onclick = () => { items = items.map((i) => i.id === id ? { ...i, done: !i.done } : i); save(); };
      row.querySelector(".del").onclick = () => { items = items.filter((i) => i.id !== id); save(); };
    });
    document.getElementById("todoBtn").innerHTML = `${svg("list", 16)}<span>To-do · ${done}/${items.length}</span>`;
  }
  function save() { store.set("plan", items); render(); }
  function add() { const v = input.value.trim(); if (!v) return; items = [...items, { id: Date.now(), text: v, done: false }]; input.value = ""; save(); }
  addBtn.onclick = add;
  input.addEventListener("keydown", (e) => { if (e.key === "Enter") add(); });
  render();
  widget("todoBtn", "todoPanel", "To-do", "list");
}

/* ---------- focus session + blocking ---------- */
const DEFAULT_BLOCK = [
  { site: "youtube.com", mins: 252 },
  { site: "x.com", mins: 188 },
  { site: "reddit.com", mins: 141 },
  { site: "instagram.com", mins: 96 },
  { site: "tiktok.com", mins: 204 },
];
function initFocusBlock() {
  document.getElementById("focusTtl").innerHTML = `${svg("target", 17)} Focus`;

  /* ----- study stats (written by popup.js via localStorage) ----- */
  const statsEl = document.getElementById("focusStats");
  function renderStats() {
    const isToday = store.get("studiedDate", "") === new Date().toISOString().slice(0, 10);
    const mins = isToday ? store.get("studiedMins", 0) : 0;
    const sessions = isToday ? store.get("studiedSessions", 0) : 0;
    statsEl.innerHTML = `
      <div class="focus-stat"><span class="fs-val">${fmtMins(mins)}</span><span class="fs-lbl">studied today</span></div>
      <div class="focus-stat-div"></div>
      <div class="focus-stat"><span class="fs-val">${sessions}</span><span class="fs-lbl">sessions</span></div>`;
  }
  renderStats();
  // Refresh stats whenever popup.js writes a new session to localStorage
  window.addEventListener("storage", (e) => {
    if (e.key === "compound.studiedMins" || e.key === "compound.studiedSessions") renderStats();
  });

  /* ----- block list ----- */
  const tags = document.getElementById("blockTags");
  const sw = document.getElementById("blockSwitch");
  const lblEl = document.getElementById("blockLbl");
  const siteInput = document.getElementById("siteInput");
  const siteAdd = document.getElementById("siteAdd");
  siteAdd.innerHTML = svg("plus", 18);
  let sites = store.get("blockV2", DEFAULT_BLOCK);
  let on = store.get("blockOn", true);

  function renderBlock() {
    chrome.storage.local.get(["compoundBlockedToday", "compoundBlockedDate"], (data) => {
      const today = new Date().toISOString().slice(0, 10);
      const counts = (data.compoundBlockedDate === today) ? (data.compoundBlockedToday || {}) : {};

      sw.classList.toggle("on", on);
      sw.setAttribute("aria-checked", String(on));
      lblEl.innerHTML = `${svg("shield", 15)} Blocking ${sites.length} sites`;
      tags.style.opacity = on ? "1" : "0.45";
      tags.innerHTML = sites.map((s) => {
        const n = counts[s.site] || 0;
        return `
        <div class="brow" data-s="${s.site}">
          <span class="site"><img src="${favicon(s.site)}" alt="" onerror="this.style.visibility='hidden'" /><span class="nm">${s.site}</span></span>
          <span style="display:inline-flex;align-items:center;gap:8px;flex:none">
            ${n > 0 ? `<span class="spent">${n}× today</span>` : ""}
            <button class="x" aria-label="Remove ${s.site}">${svg("x", 14, 2.2)}</button>
          </span>
        </div>`;
      }).join("");
      tags.querySelectorAll(".brow .x").forEach((b) => {
        b.onclick = () => askRemove(b.closest(".brow").dataset.s);
      });
      document.getElementById("focusBtn").innerHTML = `${svg("target", 16)}<span>Focus</span>`;
    });
  }
  // Re-render block list whenever blocker.js increments a count
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && changes.compoundBlockedToday) renderBlock();
  });
  function syncBlock() {
    if (typeof chrome !== "undefined" && chrome.storage)
      chrome.storage.local.set({ compoundBlockV2: sites, compoundBlockOn: on });
  }
  function saveBlock() { store.set("blockV2", sites); syncBlock(); renderBlock(); }
  sw.onclick = () => { on = !on; store.set("blockOn", on); syncBlock(); renderBlock(); };
  function addSite() {
    const v = siteInput.value.trim().replace(/^https?:\/\//, "").replace(/\/.*$/, "").toLowerCase();
    if (!v) return;
    if (!sites.some((s) => s.site === v)) sites = [...sites, { site: v, mins: 0 }];
    siteInput.value = ""; saveBlock();
  }
  siteAdd.onclick = addSite;
  siteInput.addEventListener("keydown", (e) => { if (e.key === "Enter") addSite(); });

  /* ----- wasted-time confirm ----- */
  const scrim = document.getElementById("confirmScrim");
  const modal = document.getElementById("confirmModal");
  function closeModal() { scrim.classList.remove("open"); }
  scrim.addEventListener("click", (e) => { if (e.target === scrim) closeModal(); });
  function askRemove(site) {
    const today = new Date().toISOString().slice(0, 10);
    chrome.storage.local.get(["compoundBlockedToday", "compoundBlockedDate"], (data) => {
      const counts = (data.compoundBlockedDate === today) ? (data.compoundBlockedToday || {}) : {};
      const attempts = counts[site] || 0;
      modal.innerHTML = `
        <img class="m-fav" src="${favicon(site)}" alt="" onerror="this.style.display='none'" />
        <div class="m-site">Remove ${site}?</div>
        ${attempts > 0 ? `<div class="m-spent"><div class="num">${attempts}×</div><div class="cap">blocked today — removing lets it through again</div></div>` : ""}
        <div class="m-body"><strong style="color:var(--fg-1)">${site}</strong> will no longer be blocked during focus sessions.</div>
        <div class="m-actions">
          <button class="btn btn-secondary" id="keepBtn">${svg("shield", 16)}Keep blocking</button>
          <button class="btn btn-danger" id="removeBtn">${svg("x", 16)}Remove anyway</button>
        </div>`;
      scrim.classList.add("open");
      modal.querySelector("#keepBtn").onclick = closeModal;
      modal.querySelector("#removeBtn").onclick = () => { sites = sites.filter((s) => s.site !== site); saveBlock(); closeModal(); };
    });
  }

  syncBlock(); // push existing list to chrome.storage.local on first load
  renderBlock();
  widget("focusBtn", "focusPanel", "Focus", "target");
}

/* ---------- boot ---------- */
initScene();
initTop();
initClockGreeting();
initMainFocus();
initSearch();
initQuote();
initTodo();
initFocusBlock();
