// Network-first app shell: always fresh when online, cached copy only so the app still opens offline
// (it then shows the offline banner; nothing can be saved). Firebase traffic is never intercepted.
const CACHE = "gold-stock-v19";
const SHELL = ["./", "./index.html", "./styles.css", "./app.js", "./weight.js", "./stock.js", "./dates.js", "./pin.js", "./icons.js", "./members.js", "./fonts/bn-digits-400.woff2", "./fonts/bn-digits-600.woff2", "./fonts/bn-digits-700.woff2", "./manifest.webmanifest", "./icon.svg", "./icon-192.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  const sameOrigin = url.origin === self.location.origin;
  const firebaseSdk = url.hostname === "www.gstatic.com" && url.pathname.startsWith("/firebasejs/");
  if (!sameOrigin && !firebaseSdk) return;
  // no-cache: always ask the server whether the file changed, instead of trusting the browser's
  // HTTP cache (GitHub Pages lets browsers keep files for 10 minutes)
  e.respondWith(
    fetch(req, sameOrigin ? { cache: "no-cache" } : undefined)
      .then(res => {
        if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
        return res;
      })
      .catch(() => caches.match(req).then(hit => hit || (req.mode === "navigate" ? caches.match("./index.html") : Response.error())))
  );
});
