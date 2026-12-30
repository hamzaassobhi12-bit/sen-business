// Sen Business : permet d'ouvrir l'application sans internet.
// Les donnees (ventes, stock, dettes) ne passent pas ici : voir app/lib/offline.ts
const CACHE = "sen-business-v2";

self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith("sen-business-") && k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

// La page envoie la liste de ses fichiers : on garde une version complete et coherente.
self.addEventListener("message", (event) => {
  if (event.data?.type !== "SAVE_APP") return;
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    const page = await fetch(event.data.page, { cache: "no-cache" });
    if (!page.ok || page.redirected) return;
    const html = await page.clone().text();
    const fromHtml = [...html.matchAll(/(?:src|href)="(\/_next\/static\/[^"]+)"/g)].map((m) => m[1].replace(/&amp;/g, "&"));
    const files = new Set([...event.data.files, ...fromHtml].map((u) => new URL(u, self.location.origin).href));
    // Si un seul fichier manque, on garde l'ancienne page qui fonctionne.
    await Promise.all([...files].map(async (u) => {
      if (await cache.match(u)) return;
      const r = await fetch(u);
      if (!r.ok && u.endsWith("/instrument-sans.woff2")) return; // la police est facultative
      if (!r.ok) throw new Error("Fichier manquant : " + u);
      await cache.put(u, r);
    }));
    await cache.put(event.data.page, page);
  })().catch(() => {}));
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin) return;

  if (req.mode === "navigate") {
    event.respondWith((async () => {
      const saved = await caches.match(url.pathname);
      const network = fetch(req);
      if (!saved) return network;
      // Reseau trop lent : on ouvre la version enregistree apres 4 secondes.
      const slow = new Promise((resolve) => setTimeout(() => resolve(saved), 4000));
      return Promise.race([network.catch(() => saved), slow]);
    })());
    return;
  }
  if (url.pathname.startsWith("/_next/static/") || url.pathname === "/instrument-sans.woff2") {
    event.respondWith((async () => {
      const hit = await caches.match(req.url);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok) { const copy = res.clone(); event.waitUntil(caches.open(CACHE).then((c) => c.put(req.url, copy))); }
      return res;
    })());
  }
});
