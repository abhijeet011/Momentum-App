// Compound — background service worker (MV3)

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus?.create({
    id: "compound-new-tab",
    title: "Open a new Compound tab",
    contexts: ["action"],
  });
});

chrome.contextMenus?.onClicked.addListener((info) => {
  if (info.menuItemId === "compound-new-tab") chrome.tabs.create({});
});

/* ---- Badge helpers ---- */
function setBadge(text, paused) {
  chrome.action.setBadgeText({ text });
  if (text) {
    chrome.action.setBadgeBackgroundColor({ color: paused ? "#F5A524" : "#169B5C" });
    chrome.action.setTitle({ title: paused ? `Paused — ${text}` : `Focus: ${text} remaining` });
  } else {
    chrome.action.setTitle({ title: "Compound" });
  }
}

function pad(n) { return String(n).padStart(2, "0"); }
function fmt(t) { return `${pad(Math.floor(t / 60))}:${pad(t % 60)}`; }

/* ---- Background alarm: keeps badge alive when popup is closed ---- */
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name !== "compound-timer") return;

  chrome.storage.local.get("compoundTimer", ({ compoundTimer: s }) => {
    if (!s || !s.running) {
      chrome.alarms.clear("compound-timer");
      setBadge("", false);
      return;
    }

    const elapsed = s.paused
      ? (s.elapsedSecs || 0)
      : Math.floor((Date.now() - s.startTime) / 1000) + (s.elapsedSecs || 0);
    const remaining = Math.max(0, s.totalSecs - elapsed);

    if (remaining <= 0) {
      // Session complete — background handles notification; popup records study stats on next open
      chrome.storage.local.set({ compoundTimer: { ...s, running: false, completed: true } });
      chrome.alarms.clear("compound-timer");
      setBadge("", false);
      chrome.notifications.create("focus-done", {
        type: "basic", iconUrl: "icons/icon128.png",
        title: "Focus session complete",
        message: `${s.len} minutes done. Great work — take a break.`,
        priority: 2,
      });
    } else {
      // Show minutes remaining when popup is closed (popup shows MM:SS when open)
      const mins = Math.ceil(remaining / 60);
      setBadge(`${mins}m`, s.paused);
    }
  });
});

/* ---- Messages from popup ---- */
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg) return true;

  if (msg.type === "open-new-tab") {
    chrome.tabs.create({});
    sendResponse({ ok: true });
  }
  if (msg.type === "update-badge") {
    setBadge(msg.text, msg.paused);
  }
  if (msg.type === "clear-badge") {
    setBadge("", false);
  }
  if (msg.type === "timer-started") {
    // Create a 1-minute repeating alarm to keep badge alive when popup is closed
    chrome.alarms.clear("compound-timer", () => {
      chrome.alarms.create("compound-timer", { periodInMinutes: 1 });
    });
  }
  if (msg.type === "timer-stopped") {
    chrome.alarms.clear("compound-timer");
    setBadge("", false);
  }

  return true;
});
