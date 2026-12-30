// Service worker de l'appli (PWA). Même fichier pour la prod (/vlb34/) et la preprod (/vlb34/preprod/).
// - Page : réseau d'abord (les mises à jour arrivent tout de suite), cache si hors ligne.
// - app.js et style.css : cache d'abord, sans réseau tant que leur ?v= (empreinte du contenu, outils/versions.py) ne change pas.
// - config.js, logo, icônes, manifeste : cache d'abord, rafraîchi en arrière-plan (un changement se voit à l'ouverture suivante).
// - Supabase, polices, Microlink (autres domaines) : jamais interceptés ni mis en cache.
// - Sous-dossiers (ex. /preprod/ vu depuis la prod) : ignorés, chaque environnement a son propre service worker.
const VERSION = 'v2';                                    // à changer pour forcer le renouvellement du cache
const SCOPE = new URL(self.registration.scope);
const ENV = SCOPE.pathname.replace(/\/$/, '').split('/').pop() || 'racine';
const PREFIXE = 'vlb-' + ENV + '-';                       // les caches sont partagés par tout le domaine : un préfixe par environnement
const CACHE = PREFIXE + VERSION;
const BASE = ['./', 'config.js', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(BASE).then(() => prechargerVersionnes(c))).then(() => self.skipWaiting()));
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

// Fichiers versionnés : app.js?v=… et style.css?v=…
const VERSIONNES = ['app.js', 'style.css'];
async function garder(c, req, r){
  const v = new URL(req.url).searchParams.get('v');
  const h = await crypto.subtle.digest('SHA-256', await r.clone().arrayBuffer());
  const hex = [...new Uint8Array(h)].map(o => o.toString(16).padStart(2, '0')).join('');
  if(!v || !hex.startsWith(v)) return;                    // contenu d'une autre version (déploiement en cours) : on ne le garde pas
  await c.put(req, r);
  const chemin = new URL(req.url).pathname;
  for(const k of await c.keys()) if(new URL(k.url).pathname === chemin && k.url !== req.url) await c.delete(k);
}
async function versionne(req, e){
  const c = await caches.open(CACHE);
  const r = await c.match(req);
  if(r) return r;
  try{
    const n = await fetch(req);
    if(n.ok) e.waitUntil(garder(c, req, n.clone()).catch(() => {}));
    return n;
  }catch(err){
    const ancien = await c.match(req, {ignoreSearch: true});   // hors ligne : la dernière version connue
    if(ancien) return ancien;
    throw err;
  }
}
// À l'installation : les fichiers versionnés de la page qui vient d'être mise en cache (sans bloquer l'installation)
async function prechargerVersionnes(c){
  try{
    const page = await (await c.match('./')).text();
    await Promise.all([...page.matchAll(/"((?:app\.js|style\.css)\?v=\w+)"/g)].map(async m => {
      const req = new Request(new URL(m[1], SCOPE)), r = await fetch(req);
      if(r.ok) await garder(c, req, r);
    }));
  }catch(_){}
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
  if(VERSIONNES.includes(rel)){ e.respondWith(versionne(req, e)); return; }
  if(rel !== null && (rel === 'config.js' || rel.startsWith('icons/') || rel === 'manifest.webmanifest') || /\/logo\.jpg$/.test(url.pathname)){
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
