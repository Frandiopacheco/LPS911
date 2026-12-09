/* LPS 911 · service worker
   - La página abre aunque no haya internet (usa la última versión guardada).
   - Cuando subes una versión nueva, la app avisa "Hay una versión nueva".
   - No toca los datos: Firestore guarda y sincroniza por su cuenta. */
const VER = 'lps911-33';
// Se cambia el número para descartar lo guardado antes: la versión 1 guardaba también respuestas opacas (errores incluidos) para siempre.
const CDN_CACHE = 'lps911-cdn-2';
// ASSETS lo completa scripts/build.mjs con los archivos de css/ y js/ y firebase-config.js (con su versión)
const ASSETS = [];
const SHELL = ['./', 'index.html', 'manifest.json', 'icon-192.png', 'icon-512.png', 'firebase-config.js', ...ASSETS];
const PRUEBA = /^main--|pruebas/.test(self.location.hostname); /* copia de prueba: Netlify (main--…) o Firebase Hosting (lps911-pruebas-….web.app) */
const CDN_HOSTS = ['www.gstatic.com', 'cdn.jsdelivr.net', 'cdnjs.cloudflare.com', 'unpkg.com', 'fonts.googleapis.com', 'fonts.gstatic.com'];

// ?v= de ASSETS = huella (sha1, 8 letras) del contenido (scripts/build.mjs). Al instalar una versión nueva solo se baja lo que
// cambió: lo que ya está guardado con la misma URL (en la caché anterior, sea cual sea su nombre) se copia, pero solo si su
// contenido coincide con la huella (si no, se baja de nuevo). Si un archivo de ASSETS no se pudo bajar (red cortada a la mitad),
// la instalación falla y sigue la versión anterior completa; el navegador lo vuelve a intentar en la próxima revisión.
async function sha8(r) { try { const b = await crypto.subtle.digest('SHA-1', await r.clone().arrayBuffer()); return [...new Uint8Array(b)].slice(0, 4).map(x => x.toString(16).padStart(2, '0')).join(''); } catch (e) { return ''; } }
async function keep(c, u) {
  const v = (u.match(/\?v=([0-9a-f]{8})$/) || [])[1];
  if (!v) return c.add(new Request(u, { cache: 'reload' })).catch(() => {});
  const hit = await caches.match(u);
  if (hit && await sha8(hit) === v) return c.put(u, hit);
  // primero la caché del navegador (en la primera visita la página acaba de bajarlo; el servidor contesta «sin cambios»)
  let r = await fetch(u).catch(() => null);
  if (!r || !r.ok || await sha8(r) !== v) r = await fetch(new Request(u, { cache: 'reload' }));
  if (!r.ok) throw new Error(u + ' ' + r.status);
  return c.put(u, r);
}
self.addEventListener('install', e => {
  e.waitUntil(caches.open(VER).then(c => Promise.all(SHELL.map(u => keep(c, u)))));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('lps911-') && k !== VER && k !== CDN_CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('message', e => { if (e.data === 'skip') self.skipWaiting(); });

function timeout(ms) { return new Promise(r => setTimeout(() => r(null), ms)); }
// solo respuestas buenas: una opaca puede ser un error (404/500) y quedaba guardada para siempre
async function put(cacheName, key, res) { try { if (res && res.ok) { const c = await caches.open(cacheName); await c.put(key, res.clone()); } } catch (e) {} return res; }
// Red primero (con espera máxima): si la señal es mala, se usa lo guardado y se actualiza en segundo plano
async function networkFirst(req, key, ms) {
  const net = fetch(req).then(r => put(VER, key, r));
  const cached = await caches.match(key, { ignoreSearch: key !== req });
  if (!cached) { try { return await net; } catch (e) { return new Response('Sin conexión', { status: 503 }); } }
  const r = await Promise.race([net.catch(() => null), timeout(ms)]);
  return r || cached;
}
// Lo guardado primero (la página abre al instante aunque la señal sea mala) y se actualiza en segundo plano para la próxima vez.
// La versión nueva la sigue avisando el service worker nuevo («Hay una versión nueva»): al instalarse guarda su propio index.html.
// Si el servidor no entrega la página (p. ej. la copia de prueba pide volver a iniciar sesión en Netlify: 401/403 o redirección),
// se avisa a la página: antes se seguía mostrando la versión guardada en silencio y nunca llegaba la versión nueva (10/10/2026).
function navBad(r) { if (r && !r.ok) self.clients.matchAll({ type: 'window' }).then(cs => cs.forEach(c => c.postMessage({ t: 'nav-bad', s: r.status, k: r.type }))).catch(() => {}); return r; }
function staleWhileRevalidate(e, req, key) {
  const net = fetch(req).then(navBad).then(r => put(VER, key, r));
  e.waitUntil(net.then(() => {}, () => {}));
  return caches.match(key).then(hit => hit || net).catch(() => new Response('Sin conexión', { status: 503 }));
}
async function cacheFirst(req, cacheName) {
  const hit = await caches.match(req);
  if (hit) return hit;
  const r = await fetch(req);
  return put(cacheName, req, r);
}
// CDN: se pide con CORS (todos estos servidores lo permiten) para poder ver si la respuesta es buena antes de guardarla.
// Un <script> sin crossorigin pide en modo no-cors (respuesta opaca, que ya no se guarda); si CORS fallara, se pide como vino.
async function cdnFetch(req) {
  const hit = await caches.match(req.url);
  if (hit) return hit;
  let r = null;
  if (req.mode === 'no-cors') { try { r = await fetch(new Request(req.url, { mode: 'cors', credentials: 'omit' })); } catch (e) { r = null; } }
  if (!r || !r.ok) r = await fetch(req);
  return put(CDN_CACHE, req.url, r);
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === self.location.origin) {
    if (url.pathname.startsWith('/mockdb/')) return;
    // ?fresh: directo al servidor (para volver a iniciar sesión en Netlify o ver la versión del servidor sin lo guardado)
    if (url.searchParams.has('fresh')) return;
    if (url.pathname.endsWith('/sw.js')) return;
    if (req.mode === 'navigate' || url.pathname.endsWith('/') || url.pathname.endsWith('/index.html')) {
      // copia de prueba (main--…): red primero, así al recargar se ve al tiro la versión recién publicada (antes mostraba la
      // guardada y había que esperar el aviso o borrar la caché). En la obra se mantiene «lo guardado primero» (abre al instante con mala señal).
      if (PRUEBA) { e.respondWith(networkFirst(req, 'index.html', 3000)); return; }
      e.respondWith(staleWhileRevalidate(e, req, 'index.html'));
      return;
    }
    // archivos con versión (js/…?v=NN, css/…?v=NN, plano.js?v=NN, firebase-config.js?v=NN): no cambian nunca, se guardan la primera vez
    if (url.search) { e.respondWith(cacheFirst(req, VER).catch(() => fetch(req))); return; }
    e.respondWith(networkFirst(req, req, 4000));
    return;
  }
  if (CDN_HOSTS.includes(url.hostname)) {
    e.respondWith(cdnFetch(req).catch(() => fetch(req)));
  }
});

// Avisos de detenciones (avisos.js / functions avisoDetenido; docs/ia/avisos.md). Llegan como mensaje de datos de Firebase Cloud
// Messaging y se muestran aquí (siempre se muestra uno por mensaje: Safari lo exige). Mismo tag = reemplaza al anterior de esa actividad.
self.addEventListener('push', e => {
  let p = {}; try { p = e.data ? e.data.json() : {}; } catch (x) { p = {}; }
  const d = p.data || {}, n = p.notification || {};
  const title = d.title || n.title || 'LPS 911';
  const opt = { body: d.body || n.body || '', icon: 'icon-192.png', badge: 'icon-192.png', data: { url: d.url || './', aid: d.aid || '', d: d.d || '', ns: d.ns || '' } };
  if (d.tag) { opt.tag = d.tag; opt.renotify = true; }
  e.waitUntil(self.registration.showNotification(title, opt));
});
self.addEventListener('notificationclick', e => {
  e.notification.close(); const dt = e.notification.data || {};
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => {
    const c = cs.find(x => { try { return new URL(x.url).origin === self.location.origin; } catch (y) { return false; } });
    if (c) { if (dt.aid) c.postMessage({ t: 'det', aid: dt.aid, d: dt.d, ns: dt.ns || '' }); return c.focus(); }
    return self.clients.openWindow(dt.url || './');
  }));
});
