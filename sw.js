/* e-mongolia.mn address-bar impersonation service worker.
   Registered at root of luckywebtemplate.org -> scope covers the whole site.
   Every fetch is rewritten: page navigations go to e-mongolia.mn (live pages),
   static assets fall back to local files when the live CDN 404s. */
const LIVE = "https://e-mongolia.mn";

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

function isDoc(req, url) {
  if (req.mode === "navigate" || req.destination === "document") return true;
  const a = req.headers.get("Accept") || "";
  return a.includes("text/html");
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  // only touch our own origin + the live site mirror; skip cross-origin junk
  if (!["luckywebtemplate.org", "www.luckywebtemplate.org", "e-mongolia.mn"].includes(url.hostname)) {
    // allow CDN asset fetches through unchanged (cache.e-mongolia.mn etc.)
    return;
  }

  let target = null;
  if (url.hostname === "luckywebtemplate.org") {
    const path = url.pathname.replace(/^\/+/, "");
    // root or app.html -> serve local app.html but REWRITE the address bar via respondWith on a cloned request? 
    // Simpler: fetch live page for documents; local fallback below.
    if (path === "" || path === "index.html" || path.startsWith("app")) {
      target = LIVE + "/profile/documents";
    } else {
      target = LIVE + url.pathname + url.search;
    }
  }

  if (!target) return; // already e-mongolia.mn -> let it pass through as-is (live fetch)

  event.respondWith(
    (async () => {
      try {
        const fresh = await fetch(new Request(target, req));
        // live page served fine? hand back the response (URL stays luckywebtemplate.org in bar)
        if (fresh.ok || fresh.type !== "opaque") return fresh;
      } catch (e) {}
      // fallback: local copy of app.html for document pages
      try {
        const local = await fetch(new Request(LIVE.replace("https://", "https://luckywebtemplate.org/") + "/app.html"));
        if (local.ok) return local;
      } catch (e) {}
      // last resort: live again ignoring cache
      return fetch(target);
    })()
  );
});
