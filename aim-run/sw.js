/* AIM Run offline: the app itself is cached (works without internet, except the AI); Python is cached after its first use. */
const V = "aimrun-1.0.3";
const SHELL = ["./", "index.html", "app.css", "app.js", "py-worker.js", "vendor/cm.js", "vendor/cm.css", "vendor/jszip.min.js", "manifest.webmanifest", "icons/icon-192.png", "icons/apple-touch-icon.png", "samples/snake.html"];
const RUNTIME = "aimrun-rt";

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(V).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: "reload" })))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== V && k !== RUNTIME).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  // Python + fonts: the same file never changes, keep it
  if ((url.hostname === "cdn.jsdelivr.net" && url.pathname.startsWith("/pyodide/")) || url.hostname === "fonts.gstatic.com" || url.hostname === "fonts.googleapis.com") {
    e.respondWith(caches.open(RUNTIME).then(async (c) => {
      const hit = await c.match(req);
      if (hit) return hit;
      const r = await fetch(req);
      if (r.ok || r.type === "opaque") c.put(req, r.clone());
      return r;
    }));
    return;
  }
  if (url.origin !== location.origin || !url.pathname.startsWith(new URL("./", self.registration.scope).pathname)) return;
  // the app: answer from the cache at once, refresh the cache in the background (new version on the next start)
  e.respondWith(caches.open(V).then(async (c) => {
    const hit = await c.match(req, { ignoreSearch: true });
    const net = fetch(req).then((r) => { if (r.ok) c.put(req, r.clone()); return r; }).catch(() => null);
    if (hit) { e.waitUntil(net); return hit; }
    const r = await net;
    return r || (req.mode === "navigate" ? c.match("index.html") : Response.error());
  }));
});
