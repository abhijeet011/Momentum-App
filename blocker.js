/* Compound — content script. Runs at document_start on every page. */

chrome.storage.local.get(["compoundBlockV2", "compoundBlockOn"], (data) => {
  if (!data.compoundBlockOn || !Array.isArray(data.compoundBlockV2)) return;

  const host = location.hostname.replace(/^www\./, "").toLowerCase();

  const isBlocked = data.compoundBlockV2.some((entry) => {
    const site = (typeof entry === "string" ? entry : entry.site || "").toLowerCase();
    return site && (host === site || host.endsWith("." + site));
  });

  if (!isBlocked) return;

  // Record blocked attempt so newtab can show "3× today"
  const today = new Date().toISOString().slice(0, 10);
  chrome.storage.local.get(["compoundBlockedToday", "compoundBlockedDate"], (d) => {
    const counts = (d.compoundBlockedDate === today) ? (d.compoundBlockedToday || {}) : {};
    counts[host] = (counts[host] || 0) + 1;
    chrome.storage.local.set({ compoundBlockedToday: counts, compoundBlockedDate: today });
  });

  location.replace(
    chrome.runtime.getURL("blocked.html") + "?site=" + encodeURIComponent(location.hostname)
  );
});
