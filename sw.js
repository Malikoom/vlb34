// Service worker de l'appli (PWA). Même fichier pour la prod (/vlb34/) et la preprod (/vlb34/preprod/).
// - Page et config.js : réseau d'abord (les mises à jour arrivent tout de suite), cache si hors ligne.
// - Logo, icônes, manifeste : cache d'abord, rafraîchi en arrière-plan.
// - Supabase, polices, Microlink (autres domaines) : jamais interceptés ni mis en cache.
// - Sous-dossiers (ex. /preprod/ vu depuis la prod) : ignorés, chaque environnement a son propre service worker.
const VERSION = 'v1';                                    // à changer pour forcer le renouvellement du cache
const SCOPE = new URL(self.registration.scope);
const ENV = SCOPE.pathname.replace(/\/$/, '').split('/').pop() || 'racine';
const PREFIXE = 'vlb-' + ENV + '-';                       // les caches sont partagés par tout le domaine : un préfixe par environnement
const CACHE = PREFIXE + VERSION;
const BASE = ['./', 'config.js', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(BASE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith(PREFIXE) && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

const relatif = url => url.pathname.startsWith(SCOPE.pathname) ? url.pathname.slice(SCOPE.pathname.length) : null;

async function reseauDabord(req, cle){
  const c = await caches.open(CACHE);
  try{
    const r = await fetch(req);
    if(r.ok) c.put(cle, r.clone());
    return r;
  }catch(err){
    const r = await c.match(cle);
    if(r) return r;
    throw err;
  }
}

async function cacheDabord(req, e){
  const c = await caches.open(CACHE);
  const r = await c.match(req);
  const maj = fetch(req).then(n => { if(n.ok) c.put(req, n.clone()); return n; });
  if(r){ e.waitUntil(maj.catch(() => {})); return r; }
  return maj;
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if(req.method !== 'GET') return;
  const url = new URL(req.url);
  if(url.origin !== SCOPE.origin) return;                // Supabase, Google Fonts, Microlink…
  if(req.mode === 'navigate'){
    const rel = relatif(url);
    if(rel === null || rel.includes('/')) return;        // page d'un autre environnement
    e.respondWith(reseauDabord(req, './'));              // une seule page : on la garde sous './' (le #c=… n'est pas envoyé)
    return;
  }
  const rel = relatif(url);
  if(rel === 'config.js'){ e.respondWith(reseauDabord(req, req)); return; }
  if(rel !== null && (rel.startsWith('icons/') || rel === 'manifest.webmanifest') || /\/logo\.jpg$/.test(url.pathname)){
    e.respondWith(cacheDabord(req, e));
  }
});

// ---------- Notifications push (le serveur d'envoi viendra ensuite) ----------
self.addEventListener('push', e => {
  let d = {};
  try{ d = e.data ? e.data.json() : {}; }catch(_){ d = {corps: e.data && e.data.text()}; }
  e.waitUntil(self.registration.showNotification(d.titre || 'Volley Loisir Beaulieu', {
    body: d.corps || '',
    icon: 'icons/icon-192.png',
    badge: 'icons/icon-192.png',
    tag: d.tag,
    data: {url: d.url || './'}
  }));
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const cible = new URL(e.notification.data && e.notification.data.url || './', SCOPE).href;
  e.waitUntil(self.clients.matchAll({type: 'window', includeUncontrolled: true}).then(cs => {
    const ouvert = cs.find(c => c.url.startsWith(SCOPE.href));
    if(ouvert){ ouvert.focus(); return ouvert.navigate ? ouvert.navigate(cible) : null; }
    return self.clients.openWindow(cible);
  }));
});
