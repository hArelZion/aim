/* AIM AI offline: the app itself is cached (opens and shows saved chats without internet; answers need the Mac). */
const V = "aimai-0.2.4";
const SHELL = ["./", "index.html", "app.css", "app.js", "manifest.webmanifest", "vendor/marked.js", "vendor/purify.js", "vendor/hljs.js", "vendor/katex.js", "vendor/katex.css",
  "icons/icon-192.png", "icons/icon-512.png", "icons/favicon-64.png", "icons/apple-touch-icon.png"];
const RUNTIME = "aimai-rt";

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
  // fonts never change: keep them
  if (url.hostname === "fonts.gstatic.com" || url.hostname === "fonts.googleapis.com") {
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
  // the app: network first (a new version shows at once), the cache only when offline or the network is slow
  e.respondWith(caches.open(V).then(async (c) => {
    const net = fetch(req, { cache: "no-cache" }).then((r) => { if (r.ok) c.put(req, r.clone()); return r; });
    const slow = new Promise((res) => setTimeout(res, 3500, null));
    try {
      const r = await Promise.race([net, slow]);
      if (r) return r;
    } catch (_) {}
    const hit = await c.match(req, { ignoreSearch: true }) || (req.mode === "navigate" ? await c.match("index.html") : null);
    if (hit) { e.waitUntil(net.catch(() => {})); return hit; }
    try { return await net; } catch (_) { return Response.error(); }
  }));
});
