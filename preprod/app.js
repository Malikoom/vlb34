// ====== Configuration : config.js à côté de ce fichier (prod à la racine, preprod dans /preprod/) ======
const CFG = window.VLB_CONFIG || {};
const ENV = CFG.env || 'prod';
const URL_API = CFG.urlApi;   // URL du projet Supabase
const CLE     = CFG.cle;      // clé "publishable" (jamais la clé secrète)
const PFX = ENV === 'prod' ? '' : ENV + ':';   // stockage local séparé par environnement (même domaine)
document.getElementById('logo').src = CFG.logo || 'logo.jpg';
if(ENV !== 'prod'){
  document.title = `[${ENV.toUpperCase()}] ${document.title}`;
  const b = document.createElement('div'); b.className = 'envban'; b.id = 'envban'; b.innerHTML = `<span id="envtx">${ENV.toUpperCase()} : données de test, rien n'est envoyé au vrai site</span>`;
  document.body.prepend(b);
}
// ==========================

const $ = s => document.querySelector(s);
const store = {
  get(k){ try{ return localStorage.getItem(PFX + k) }catch(e){ return null } },
  set(k,v){ try{ localStorage.setItem(PFX + k, v) }catch(e){} },
  del(k){ try{ localStorage.removeItem(PFX + k) }catch(e){} }
};
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt = d => { const s = new Date(d + 'T12:00:00').toLocaleDateString('fr-FR',{weekday:'long',day:'numeric',month:'long'}); return s[0].toUpperCase() + s.slice(1); };
const hh = t => t.replace(':','h').replace(/h00$/,'h');
const pl = (n, s, p) => `<span><b>${n}</b> ${n > 1 ? p : s}</span>`;
const bloc = d => { const x = new Date(d + 'T12:00:00'), f = o => x.toLocaleDateString('fr-FR', o);
  return `<div class="date"><small>${f({weekday:'short'})}</small><strong>${x.getDate()}</strong><small>${f({month:'short'})}</small></div>`; };
const ST = [['present','Présent'],['pas_sur','Pas sûr(e)'],['absent','Absent'],['match','Match']];
const EQ = ['Blocklieu','AceCules'];
const LIB = {attente:'en attente', accepte:'accepté', refuse:'refusé'};
const ajd = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };   // date locale AAAA-MM-JJ
const svg = p => `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const etat = new Map();   // état ouvert/fermé des accordéons, conservé entre deux affichages
const acc = (key, titre, resume, corps, defOpen) => `<details class="acc" data-acc="${key}" ${(etat.has(key) ? etat.get(key) : defOpen) ? 'open' : ''}><summary><span>${titre}</span><span class="sm">${resume}</span></summary><div class="accb">${corps}</div></details>`;
const ICO = {
  dice: svg('<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8.5" cy="8.5" r="1" fill="currentColor"/><circle cx="15.5" cy="8.5" r="1" fill="currentColor"/><circle cx="12" cy="12" r="1" fill="currentColor"/><circle cx="8.5" cy="15.5" r="1" fill="currentColor"/><circle cx="15.5" cy="15.5" r="1" fill="currentColor"/>'),
  lock: svg('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'),
  unlock: svg('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 7.5-2"/>'),
  back: svg('<line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/>'),
  out: svg('<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>'),
  next: svg('<polyline points="9 18 15 12 9 6"/>'),
  userplus: svg('<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><line x1="19" y1="8" x2="19" y2="14"/><line x1="16" y1="11" x2="22" y2="11"/>'),
  users: svg('<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>'),
  link: svg('<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>'),
  chart: svg('<line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/>'),
  raz: svg('<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>'),   // tout remettre à placer
  pen: svg('<path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4z"/>')
};
function majLock(){ const b = $('#lock'); b.hidden = !estAdmin; b.innerHTML = ICO.lock; b.setAttribute('aria-label', 'Entrer en mode admin');
  document.body.classList.toggle('adm', modeNico);   // en-tête jaune et rubriques admin
  document.querySelector('meta[name=theme-color]').content = modeNico ? '#edc406' : '#173889'; }

let joueurs = [], moi = null, seances = [], code = null, modeNico = false, estAdmin = false;   // code : plus utilisé (v18, droits portés par le profil)

async function rpc(fn, args, reessai = true){
  const h = {apikey:CLE,'Content-Type':'application/json'};
  const t = await jetonValide();
  if(t) h.Authorization = 'Bearer ' + t;   // session anonyme rattachée à un joueur : le serveur sait qui parle
  const r = await fetch(`${URL_API}/rest/v1/rpc/${fn}`, {method:'POST', headers:h, body:JSON.stringify(args || {}), keepalive: fn === 'admin_garder_equipes'});   // keepalive : part même si l'appli se ferme
  const j = await r.json().catch(() => null);
  if(r.status === 401 && t && reessai){ await rafraichir(true); return rpc(fn, args, false); }   // jeton refusé : on le renouvelle une fois
  if(!r.ok) throw new Error((j && j.message) || 'Erreur réseau');
  return j;
}

// ---------- Avatar et pseudo (espace perso, v16) ----------
// Avatar style manga = petits entiers, dessiné en SVG ici (rien de stocké en image) :
// t teint, c coiffure (0-4 femme, 5-9 homme), h cheveux, b barbe, y yeux, e expression, a accessoire, f fond, k chapeau (tout le monde porte le maillot du club),
// s thème (0 classique, 1 manga : coiffures et couleurs propres, mêmes numéros), v forme du visage (v31)
// m (v35) : éléments pris dans le thème manga, à mélanger avec le classique : 1 coiffure, 2 couleur des cheveux, 4 visage (yeux, expression, oreilles, traits épais) ;
// sans m, s décide de tout (s = 1 : m = 7). s ne sert plus qu'à rouvrir l'éditeur sur le dernier onglet.
const AV = {
  peau: [['#fbe3cf', '#efc4a6'], ['#f1c8a4', '#dfa47e'], ['#d79f74', '#b87d55'], ['#a46b44', '#82512f'], ['#6e4429', '#55321c']],
  chev: [['#24201f', '#4a4442'], ['#5a3620', '#8a5a3a'], ['#9b6a35', '#c89a5e'], ['#efc75e', '#fff0b0'], ['#c9502a', '#f08a5a'], ['#b9bcc4', '#e6e8ee']],
  iris: ['#5b3a22', '#8a6a2a', '#3f8a4e', '#3a78c8', '#6f7d8c'],
  max: {t: 4, c: 9, h: 9, b: 9, y: 4, e: 4, a: 8, f: 7, k: 10, s: 1, v: 4, m: 7},   // h : 5 en classique (voir avMax)
  noms: {t: ['Très clair', 'Clair', 'Mat', 'Foncé', 'Très foncé'],
    c: ['Carré', 'Queue haute', 'Macarons', 'Long', 'Afro', 'Chauve', 'Ébouriffé', 'Dégradé', 'Chignon', 'Brosse'],
    h: ['Noir', 'Brun', 'Châtain', 'Blond', 'Roux', 'Gris'], b: ['Aucune', 'Bouc et moustache', 'Courte', 'Bouc', 'Moustache', '3 jours', 'Sensei', 'Favoris', 'Morse', 'Tresse'],
    bf: ['Aucun', 'Pendantes du club', 'Rouge à lèvres', 'Supporter', 'Eye-liner', 'Joues roses', 'Pansement', 'Étincelles', 'Boucles ballon', 'Moustaches de chat'],   // même clé b : bijoux et maquillage quand la coiffure est une coiffure femme
    y: ['Marron', 'Noisette', 'Vert', 'Bleu', 'Gris'], e: ['Normal', 'Grand sourire', 'Concentré', 'Cri d’attaque', 'Clin d’œil'],
    a: ['Aucun', 'Bandeau éponge', 'Lunettes de sport', 'Bandana', 'Solaires', 'Lunettes à reflet', 'Visière', 'Hachimaki', 'Goutte de sueur'], f: ['Ballon', 'Club', 'Beach', 'Terrain de volley', 'Rayons', 'Ciel étoilé', 'Coucher de soleil', 'Sakura'],
    k: ['Aucun', 'Casquette', 'Cowboy', 'Bonnet de Noël', 'Oreilles de chat', 'Sorcier', 'Couronne', 'Cornes de diable', 'Panda', 'Auréole', 'Viking']}
};
const AV_DEF = {t: 1, c: 6, h: 1, b: 0, y: 0, e: 0, a: 0, f: 1, k: 0, s: 0, v: 0, m: 0};
const AV_NAVY = '#173889', AV_YEL = '#edc406', AV_INK = '#1b1726';
const AV_L = `stroke="${AV_INK}" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"`;
const AV_COIF = ['f_carre', 'f_queue', 'f_odango', 'f_long', 'f_afro', 'h_chauve', 'h_ebou', 'h_degrade', 'm_chignon', 'h_brosse'];   // 8 : chignon au dessin manga (v35)
let avN = 0;
// Fonds ajoutés en v36 : 3 terrain de volley (classique), 4 à 7 manga (rayons, ciel étoilé, coucher de soleil, sakura)
const AV_FONDS = {
    filet: () => { let o = `<rect width="100" height="100" fill="#dfe7f2"/><rect y="0" width="100" height="20" fill="#c3cfe2"/><path d="M0 58 L100 58 L100 100 L0 100Z" fill="#e8823a"/><path d="M-10 100 L18 58 H82 L110 100" fill="#f19a52"/>`
      + `<path d="M18 58 H82 M-10 100 L18 58 M110 100 L82 58 M7 75 H93" stroke="#fff" stroke-width="1.6" fill="none"/><rect y="30" width="100" height="3" fill="#fff" stroke="${AV_INK}" stroke-width=".5"/><rect y="49" width="100" height="1.6" fill="#fff"/>`;
      for(let x = 2; x < 100; x += 4.5) o += `<path d="M${x} 33 V49" stroke="${AV_INK}" stroke-width=".55" opacity=".55"/>`; for(let y = 37; y < 49; y += 4) o += `<path d="M0 ${y} H100" stroke="${AV_INK}" stroke-width=".55" opacity=".55"/>`;
      return o + `<rect x="3" y="27" width="3.2" height="40" fill="${AV_NAVY}"/><rect x="93.8" y="27" width="3.2" height="40" fill="${AV_NAVY}"/><rect x="2" y="21" width="1.6" height="12" fill="#e33"/><rect x="96.4" y="21" width="1.6" height="12" fill="#e33"/>`; },
    rayons: () => { let o = `<rect width="100" height="100" fill="#fff6d0"/>`; for(let i = 0; i < 28; i++){ const a = i * Math.PI * 2 / 28, d = .06; o += `<path d="M50 45 L${(50 + 90 * Math.cos(a - d)).toFixed(1)} ${(45 + 90 * Math.sin(a - d)).toFixed(1)} L${(50 + 90 * Math.cos(a + d)).toFixed(1)} ${(45 + 90 * Math.sin(a + d)).toFixed(1)}Z" fill="${AV_YEL}" opacity="${i % 2 ? .45 : .8}"/>`; } return o; },
    etoile: () => { const id = 'avg' + (++avN); let o = `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b1440"/><stop offset="1" stop-color="#2b3f9a"/></linearGradient></defs><rect width="100" height="100" fill="url(#${id})"/>`;
      [[12, 14, 1.1], [24, 30, .7], [8, 44, .8], [20, 58, 1], [88, 12, .8], [78, 28, 1.2], [92, 44, .7], [84, 60, 1], [36, 8, .7], [64, 6, .9], [6, 26, .6], [94, 30, .6], [14, 72, .7], [88, 76, .8]].forEach(([x, y, r]) => o += `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff"/>`);
      [[16, 20, 3.4], [83, 20, 2.6], [90, 52, 2.8], [10, 52, 2.4]].forEach(([x, y, r]) => o += `<path d="M${x} ${y - r} Q${x} ${y} ${x + r} ${y} Q${x} ${y} ${x} ${y + r} Q${x} ${y} ${x - r} ${y} Q${x} ${y} ${x} ${y - r}Z" fill="${AV_YEL}"/>`);
      return o + `<path d="M74 4 A9 9 0 1 0 86 16 A7 7 0 1 1 74 4Z" fill="#fff3b0"/>`; },
    soleil: () => { const id = 'avg' + (++avN), cs = 'avs' + avN; return `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7a4fc4"/><stop offset=".45" stop-color="#ff5e7e"/><stop offset=".8" stop-color="#ff9a4a"/></linearGradient><clipPath id="${cs}"><path d="M0 0 H100 V50 H0Z M0 53 H100 V57 H0Z M0 60.5 H100 V63.5 H0Z M0 66.5 H100 V68.5 H0Z M0 71 H100 V72.5 H0Z"/></clipPath></defs>`
      + `<rect width="100" height="100" fill="url(#${id})"/><circle cx="50" cy="62" r="30" fill="#ffd34d" clip-path="url(#${cs})"/><rect y="74" width="100" height="26" fill="${AV_NAVY}"/><path d="M20 80 H40 M58 86 H84 M8 92 H26" stroke="#5c7ccf" stroke-width="1.6" stroke-linecap="round"/>`; },
    sakura: () => { let o = `<rect width="100" height="100" fill="#ffe3ec"/>`; const pet = (x, y, r, a) => `<path d="M0 0 Q${r} ${-r} ${r * 1.6} 0 Q${r} ${r} 0 0Z" transform="translate(${x} ${y}) rotate(${a})" fill="#ff8fb3" stroke="#e0628d" stroke-width=".6"/>`;
      [[10, 16, 5, 20], [26, 6, 4, 70], [80, 10, 5, 140], [92, 30, 4, 200], [6, 40, 4, 300], [86, 52, 5, 40], [14, 64, 4, 110], [70, 24, 3, 250], [32, 26, 3, 160], [92, 70, 4, 330]].forEach(p => o += pet(...p)); return o; }
};
function avFond(f){
  const F5 = [AV_FONDS.filet, AV_FONDS.rayons, AV_FONDS.etoile, AV_FONDS.soleil, AV_FONDS.sakura][f - 3]; if(F5) return F5();
  // Blanc façon ballon de volley : fond blanc, coutures foncées (trois groupes de bandes courbes qui se rejoignent au centre)
  if(f === 0) return '<rect width="100" height="100" fill="#fff"/><g fill="none" stroke="#4a5270" stroke-width="1.7" stroke-linecap="round">'
    + '<path d="M22 10 Q24 36 49 51"/><path d="M9 24 Q13 50 47 64"/><path d="M2 42 Q12 68 40 80"/>'
    + '<path d="M49 51 Q64 38 97 38"/><path d="M26 35 Q52 20 92 23"/><path d="M23 12 Q52 4 82 11"/>'
    + '<path d="M49 51 Q50 76 29 93"/><path d="M65 43 Q68 76 55 98"/><path d="M84 39 Q88 68 74 92"/></g>';
  if(f === 2) return '<rect width="100" height="100" fill="#8fd6ef"/><circle cx="80" cy="20" r="10" fill="#ffe066"/><path d="M0 62 Q25 56 50 62 T100 62 V100 H0Z" fill="#2aa1c4"/><path d="M0 78 Q30 72 60 78 T100 77 V100 H0Z" fill="#f1d9a7"/>';
  return `<rect width="100" height="100" fill="${AV_NAVY}"/><path d="M100 0 V100 H0Z" fill="${AV_YEL}"/>`;
}
function avDerriere(c, h, chapeau = false){
  if(c === 'f_long') return `<path d="M24 46 Q22 18 50 15 Q78 18 76 46 L80 96 L70 88 L64 98 L58 90 L42 90 L36 98 L30 88 L20 96Z" fill="${h}" ${AV_L}/>`;
  if(c === 'f_carre') return `<path d="M25 46 Q23 18 50 16 Q77 18 75 46 L77 74 L70 68 L66 76 L60 70 H40 L34 76 L30 68 L23 74Z" fill="${h}" ${AV_L}/>`;
  if(c === 'f_queue') return `<path d="M66 22 Q92 18 90 46 Q88 64 76 80 L78 66 L70 72 Q80 50 70 34Z" fill="${h}" ${AV_L}/>`;
  if(c === 'f_odango') return `<circle cx="28" cy="20" r="11" fill="${h}" ${AV_L}/><circle cx="72" cy="20" r="11" fill="${h}" ${AV_L}/>`;
  if(c === 'f_afro') return [[26,34],[34,20],[50,14],[66,20],[74,34],[78,48],[22,48],[20,62],[80,62]].filter(([x, y]) => !chapeau || y >= 34).map(([x, y]) => `<circle cx="${x}" cy="${y}" r="15" fill="${h}" ${AV_L}/>`).join('');   // sous un chapeau : sans les boules du haut, les côtés restent ronds
  if(c === 'h_bun') return `<circle cx="50" cy="13" r="8" fill="${h}" ${AV_L}/>`;
  return '';
}
const AV_DEVANT = {
  h_ebou: 'M26 48 Q20 32 27 23 L20 17 L32 17 L30 7 L41 13 L45 3 L53 12 L61 4 L63 14 L75 9 L71 20 L81 21 L73 29 Q79 38 74 48 L70 38 L66 45 L62 34 L56 41 L52 30 L46 40 L40 31 L36 43 L31 36Z',
  h_degrade: 'M29 38 Q29 19 50 18 Q71 19 71 38 L67 32 L61 34 L56 28 L49 32 L43 27 L38 33 L33 30Z',
  h_brosse: 'M29 40 Q27 26 31 19 L33 15 L37 18 L41 13 L45 17 L50 12 L55 17 L59 13 L63 18 L67 15 L69 19 Q73 26 71 40 L67 33 L62 30 L56 32 L50 29 L44 32 L38 30 L33 33Z',
  h_bun: 'M27 44 Q25 18 50 17 Q75 18 73 44 Q66 30 50 29 Q34 30 27 44Z',
  f_carre: 'M25 56 Q22 18 50 16 Q78 18 75 56 L71 44 L68 50 L64 36 L58 44 L52 32 L46 44 L40 34 L35 46 L31 40Z',
  f_long: 'M25 54 Q22 18 50 16 Q78 18 75 54 L71 42 L67 48 L62 34 L57 42 L50 30 L44 42 L38 34 L34 46 L29 40Z',
  f_queue: 'M26 50 Q24 18 50 16 Q76 18 74 50 L70 40 L66 46 L62 32 L55 41 L49 30 L44 41 L38 33 L34 45 L30 39Z',
  f_odango: 'M26 50 Q24 19 50 17 Q76 19 74 50 L70 40 L66 46 L61 33 L55 41 L50 31 L45 41 L39 33 L34 45 L30 39Z',
  f_afro: 'M28 42 Q30 24 50 22 Q70 24 72 42 L66 36 L60 42 L54 34 L48 41 L42 34 L36 42Z'
};
function avDevant(c, h, hl){
  let o = '';
  const d = AV_DEVANT[c]; if(!d) return o;
  o += `<path d="${d}" fill="${h}" ${AV_L}/>`;
  o += `<path d="M34 26 Q42 20 52 21 L50 24 Q42 24 36 29Z" fill="${hl}" opacity=".8"/>`;
  return o;
}
function avOeil(x, iris, e, droit){
  if(e === 1) return `<path d="M${x-6} 54 Q${x} 46 ${x+6} 54" fill="none" stroke="${AV_INK}" stroke-width="2.4" stroke-linecap="round"/>`;
  if(e === 4 && droit) return `<path d="M${x-6} 50 L${x+5} 53 L${x-6} 56" fill="none" stroke="${AV_INK}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`;
  const top = e === 2 ? 50 : 47;
  let o = `<path d="M${x-7} 52 Q${x-7} ${top} ${x} ${top} Q${x+7} ${top} ${x+7} 52 Q${x+7} 60 ${x} 60 Q${x-7} 60 ${x-7} 52Z" fill="#fff"/>`
    + `<ellipse cx="${x}" cy="54" rx="5" ry="6" fill="${iris}"/><ellipse cx="${x}" cy="55" rx="2.6" ry="3.2" fill="${AV_INK}"/>`
    + `<circle cx="${x-2}" cy="51.5" r="1.8" fill="#fff"/><circle cx="${x+2}" cy="57" r=".9" fill="#fff"/>`
    + `<path d="M${x-7} 52 Q${x-7} ${top} ${x} ${top} Q${x+7} ${top} ${x+7} 52" fill="none" stroke="${AV_INK}" stroke-width="1.7" stroke-linecap="round"/>`   // contour collé à l'œil (plus fin : ne se confond plus avec le sourcil)
    + `<path d="M${x + (droit ? 6.5 : -6.5)} 50 L${x + (droit ? 8.6 : -8.6)} 48.6" stroke="${AV_INK}" stroke-width="1.3" stroke-linecap="round"/>`;   // petit cil au coin extérieur
  if(e === 2) o += `<path d="M${x-7} 51 H${x+7}" stroke="${AV_INK}" stroke-width="2"/>`;
  return o;
}
function avVisage(e, iris){
  let o = (e === 4 ? `<g transform="translate(0 -1.5)">${avOeilM(41, iris, 0, false)}</g>` : avOeil(41, iris, e, false)) + avOeil(59, iris, e, true);   // clin d'œil : œil ouvert au dessin manga
  o += e === 2 || e === 3 ? `<path d="M34 41 L45 44 M66 41 L55 44" stroke="${AV_INK}" stroke-width="2" stroke-linecap="round"/>`
    : `<path d="M35 42 Q40 40 45 42 M55 42 Q60 40 65 42" stroke="${AV_INK}" stroke-width="1.5" fill="none" stroke-linecap="round"/>`;
  o += `<path d="M50 61 L48.5 64 H50.5" stroke="${AV_INK}" stroke-width="1.1" fill="none" stroke-linecap="round" opacity=".6"/>`;
  if(e === 1) o += `<path d="M43 68 Q50 70 57 68 Q55 76 50 76 Q45 76 43 68Z" fill="#8c2232" ${AV_L}/><path d="M46 73 Q50 71 54 73 Q50 76 46 73Z" fill="#f08a96"/>`;
  else if(e === 3) o += `<path d="M43 67 L57 67 L50 79Z" fill="#8c2232" ${AV_L}/><path d="M46 74 L54 74 L50 78Z" fill="#f08a96"/>`;
  else if(e === 2) o += `<path d="M46 70 H54" stroke="${AV_INK}" stroke-width="1.8" stroke-linecap="round"/>`;
  else if(e === 4) o += `<path d="M45 68 Q50 72 55 68" stroke="${AV_INK}" stroke-width="1.8" fill="none" stroke-linecap="round"/><path d="M51 70 Q53 74 55 70" fill="#f08a96" stroke="${AV_INK}" stroke-width="1"/>`;
  else o += `<path d="M46 69 Q50 71.5 54 69" stroke="${AV_INK}" stroke-width="1.8" fill="none" stroke-linecap="round"/>`;
  o += '<ellipse cx="35" cy="63" rx="4" ry="2" fill="#ff7b8a" opacity=".35"/><ellipse cx="65" cy="63" rx="4" ry="2" fill="#ff7b8a" opacity=".35"/>';
  return o;
}
// Barbes manga (v36, b 5 à 9) : coordonnées classiques, descendues de 2 sur le visage manga comme les autres
const avClipBas = inner => { const id = 'avx' + (++avN); return `<defs><clipPath id="${id}"><path d="M10 56 Q30 68 42 67 Q50 63 58 67 Q70 68 90 56 V100 H10Z"/></clipPath></defs><g clip-path="url(#${id})">${inner}</g>`; };
const AV_BARBES_M = [
(h, v) => { let tr = ''; for(let x = 24; x < 78; x += 2.3) for(let y = 58; y < 86; y += 4.6) tr += `M${(x + (y % 9.2 > 4 ? 1.1 : 0)).toFixed(1)} ${y} l-1 2.6 `;
      const id = 'avx' + (++avN); return `<defs><clipPath id="${id}"><path d="${v}"/></clipPath></defs><g clip-path="url(#${id})">${avClipBas(`<rect width="100" height="100" fill="${h}" opacity=".16"/><path d="${tr}" stroke="${h}" stroke-width=".9" stroke-linecap="round"/>`)}</g>`; },
h => { const F = `stroke="${AV_INK}" stroke-width=".9" stroke-linejoin="round" stroke-linecap="round"`;   // trait fin : la couleur reste visible
      return `<path d="M50 65.3 Q44.5 63.3 41.8 68.3 Q40.2 76 41.6 87.5 Q35.6 77.5 36.2 68.8 Q39.5 60.6 50 63.2 Q60.5 60.6 63.8 68.8 Q64.4 77.5 58.4 87.5 Q59.8 76 58.2 68.3 Q55.5 63.3 50 65.3Z" fill="${h}" ${F}/><path d="M45 74.6 Q50 77.4 55 74.6 Q54.6 85 50 97.5 Q45.4 85 45 74.6Z" fill="${h}" ${F}/><path d="M48.3 79 Q49.2 87 50 93" stroke="${AV_INK}" stroke-width=".6" fill="none" opacity=".7"/>`; },
h => `<path d="M29.5 48 L36 48 L36.5 64 Q37 70 39.5 73 Q33 72 31 64Z" fill="${h}" ${AV_L}/><path d="M70.5 48 L64 48 L63.5 64 Q63 70 60.5 73 Q67 72 69 64Z" fill="${h}" ${AV_L}/>`,
h => `<path d="M50 63 Q40 61.4 36.4 65.4 Q34.6 68.4 35.6 72.6 Q38 70 41.5 70.6 Q44 69 46 70.8 Q48 69.4 50 70.4 Q52 69.4 54 70.8 Q56 69 58.5 70.6 Q62 70 64.4 72.6 Q65.4 68.4 63.6 65.4 Q60 61.4 50 63Z" fill="${h}" stroke="${AV_INK}" stroke-width=".9" stroke-linejoin="round" stroke-linecap="round"/>`,   // remplace la moustache horizontale,
(h, v) => { const t = [0, 1, 2, 3].map(i => `<ellipse cx="50" cy="${80 + i * 5.2}" rx="4.4" ry="3.4" fill="${h}" ${AV_L}/><path d="M46.6 ${79 + i * 5.2} Q50 ${81.5 + i * 5.2} 53.4 ${79 + i * 5.2}" stroke="${AV_INK}" stroke-width=".7" fill="none"/>`).join('');
      return avClipBas(`<path d="${v}" transform="translate(50 52) scale(1.07) translate(-50 -52)" fill="${h}" ${AV_L}/>`) + `<path d="M44 70 Q50 72 56 70" stroke="${AV_INK}" stroke-width="1.6" fill="none"/>` + t
        + `<rect x="46.4" y="96.5" width="7.2" height="3.6" rx="1.2" fill="${AV_YEL}" stroke="${AV_INK}" stroke-width="1"/>`; }
];
function avBarbe(b, h, visage){
  if(b >= 5) return AV_BARBES_M[b - 5](h, visage);
  if(b === 1) return avBarbe(4, h) + avBarbe(3, h);   // bouc et moustache
  if(b === 2){   // barbe courte : le bas du visage choisi (forme du visage), un peu élargi, sous les joues et autour de la bouche
    const id = 'avb' + (++avN);
    return `<defs><clipPath id="${id}"><path d="M10 54 Q30 67 42 66 Q50 62 58 66 Q70 67 90 54 V100 H10Z"/></clipPath></defs>`
      + `<g clip-path="url(#${id})"><path d="${visage}" transform="translate(50 52) scale(1.07) translate(-50 -52)" fill="${h}" ${AV_L}/></g>`
      + `<path d="M44 70 Q50 72 56 70" stroke="${AV_INK}" stroke-width="1.6" fill="none"/>`;
  }
  if(b === 3) return `<path d="M44 74 Q50 88 56 74 Q50 77 44 74Z" fill="${h}" ${AV_L}/>`;
  if(b === 4) return `<path d="M40 67 Q45 61 50 65 Q55 61 60 67 Q55 65 50 67 Q45 65 40 67Z" fill="${h}" ${AV_L}/>`;
  return '';
}
// Bijoux et maquillage (v36) : 1 pendantes du club, 2 rouge à lèvres rose, 3 supporter, 4 eye-liner ; manga : 5 joues roses, 6 pansement, 7 étincelles, 8 boucles ballon, 9 moustaches de chat
const BORD66_CL = [33.5, 35.2, 35, 31.8, 30.2];
const tatouageSupporter = v => { const x = BORD66_CL[v] + 5.5, y = 65.5;
  const f = (x, s) => `<g transform="translate(${x} ${y}) rotate(${s * 18})"><rect x="-3.4" y="-2.6" width="6.8" height="2.6" fill="${AV_NAVY}"/><rect x="-3.4" y="0" width="6.8" height="2.6" fill="${AV_YEL}"/><rect x="-3.4" y="-2.6" width="6.8" height="5.2" fill="none" stroke="${AV_INK}" stroke-width=".6" opacity=".6"/></g>`;
  return f(x, -1) + f(100 - x, 1); };
const avPendantes = (m, dx) => [m ? [27.8 + dx, 61] : [27.5 + dx, 59.5], m ? [72.2 - dx, 61] : [72.5 - dx, 59.5]].map(([x, y]) =>
  `<path d="M${x} ${y} V${y + 3.4}" stroke="${AV_YEL}" stroke-width="1.3"/><circle cx="${x}" cy="${y}" r="1.5" fill="${AV_YEL}" stroke="${AV_INK}" stroke-width=".8"/><circle cx="${x}" cy="${y + 5.6}" r="3" fill="${AV_NAVY}" stroke="${AV_INK}" stroke-width="1"/><circle cx="${x - 1}" cy="${y + 4.6}" r=".8" fill="#fff" opacity=".8"/>`).join('');
const avBallonB = (x, y, r) => { const id = 'avb' + (++avN); return `<defs><clipPath id="${id}"><circle cx="${x}" cy="${y}" r="${r}"/></clipPath></defs><circle cx="${x}" cy="${y}" r="${r}" fill="#fff"/><g clip-path="url(#${id})"><g transform="translate(${x} ${y}) scale(${r / 10})"><path d="M-10 -3 Q0 -6 9 -9 M-10 2 Q1 -1 10 -4 M-4 10 Q-3 1 4 -3 M1 10 Q2 4 8 1 M4 -3 Q6 -6 5 -10" stroke="${AV_INK}" stroke-width="1.3" fill="none"/></g></g><circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${AV_INK}" stroke-width="1"/>`; };
// dessous = sous la bouche, dessus = après les yeux ; dx : décalage des oreilles (boucles), m : visage manga, v : forme du visage
function avBijoux(b, dessus, dx = 0, m = false, v = 0){
  if(!dessus) return b === 2 ? `<path d="M45.2 69.2 Q47.6 67.3 50 68.5 Q52.4 67.3 54.8 69.2 Q50 70.4 45.2 69.2Z" fill="#d94a72" stroke="${AV_INK}" stroke-width=".6" stroke-linejoin="round"/><path d="M45.2 69.2 Q50 70.4 54.8 69.2 Q53 72.6 50 72.6 Q47 72.6 45.2 69.2Z" fill="#ec5f86" stroke="${AV_INK}" stroke-width=".6" stroke-linejoin="round"/><ellipse cx="51.6" cy="71.2" rx="1.2" ry=".5" fill="#fff" opacity=".7"/>` : '';
  const I = AV_INK, x0 = BORD66_CL[v];
  if(b === 1) return avPendantes(m, dx);
  if(b === 3) return tatouageSupporter(v);
  if(b === 4) return m ? [40, 60].map(x => { const s = x > 50 ? 1 : -1; return `<path d="M${x - s * 8} ${54.5} Q${x} ${47.2} ${x + s * 8.4} ${53.2} L${x + s * 12.5} ${49.5} L${x + s * 8.2} ${55.2}" fill="none" stroke="${AV_INK}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/>`; }).join('') : [41, 59].map(x => { const s = x > 50 ? 1 : -1; return `<path d="M${x - s * 7} 52.5 Q${x} 45.8 ${x + s * 7.4} 51.4 L${x + s * 11} 48 L${x + s * 7.2} 53.2" fill="none" stroke="${AV_INK}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>`; }).join('');
  if(b === 5) return `<g fill="#ff6f91" opacity=".55"><ellipse cx="${x0 + 5}" cy="66" rx="4" ry="2.6"/><ellipse cx="${95 - x0}" cy="66" rx="4" ry="2.6"/></g>`;
  if(b === 6) return `<g transform="translate(${93 - x0} 66) rotate(-25)"><rect x="-5" y="-2" width="10" height="4" rx="2" fill="#f4d3a8" stroke="${I}" stroke-width=".9"/><rect x="-1.8" y="-2" width="3.6" height="4" fill="#e9b884"/></g>`;
  if(b === 7) return (() => { const sp = (x, y, r) => `<path d="M${x} ${y - r} Q${x + r * .18} ${y - r * .18} ${x + r} ${y} Q${x + r * .18} ${y + r * .18} ${x} ${y + r} Q${x - r * .18} ${y + r * .18} ${x - r} ${y} Q${x - r * .18} ${y - r * .18} ${x} ${y - r}Z" fill="#fff6b0" stroke="${AV_INK}" stroke-width=".7" stroke-linejoin="round"/>`; return sp(70.5, 47, 3.6) + sp(67, 66.5, 2.4) + sp(73, 61, 1.7); })();
  if(b === 8) return (m ? [[27.8 + dx, 61], [72.2 - dx, 61]] : [[27.5 + dx, 59.5], [72.5 - dx, 59.5]]).map(([x, y]) => `<path d="M${x} ${y} V${y + 2.6}" stroke="${AV_YEL}" stroke-width="1.3"/><circle cx="${x}" cy="${y}" r="1.4" fill="${AV_YEL}" stroke="${I}" stroke-width=".8"/>` + avBallonB(x, y + 6.2, 3.8)).join('');
  if(b === 9) return (() => `<g stroke="${AV_INK}" stroke-width="1.05" stroke-linecap="round" fill="none"><path d="M43 64.2 Q33 60 25.5 61.5 M43 67 Q33.5 65 24.5 68 M43.5 69.8 Q34 70 26.5 75.5 M57 64.2 Q67 60 74.5 61.5 M57 67 Q66.5 65 75.5 68 M56.5 69.8 Q66 70 73.5 75.5"/></g><path d="M48 64.2 H52 L50 66.6Z" fill="#f07aa8" stroke="${AV_INK}" stroke-width=".9" stroke-linejoin="round"/>`)();
  return '';
}
// Accessoires manga (v36) : 5 lunettes à reflet, 6 visière, 7 hachimaki, 8 goutte de sueur
const avLunettesReflet = (fond, bord, reflet) => [41, 59].map(x => { const id = 'avl' + (++avN);
    return `<defs><clipPath id="${id}"><circle cx="${x}" cy="54" r="9"/></clipPath></defs><circle cx="${x}" cy="54" r="9" fill="${fond}"/>`
      + `<g clip-path="url(#${id})"><path d="M${x - 9} ${54 + 3} L${x + 3} ${54 - 9} L${x + 7} ${54 - 9} L${x - 9} ${54 + 7}Z M${x - 3} ${54 + 9} L${x + 9} ${54 - 3} L${x + 9} ${54 - 1} L${x - 1} ${54 + 9}Z" fill="${reflet}"/></g>`
      + `<circle cx="${x}" cy="54" r="9" fill="none" stroke="${bord}" stroke-width="1.9"/>`; }).join('')
    + `<path d="M49.5 52.5 Q50 51.5 50.5 52.5 M32 52.5 L27 50 M68 52.5 L73 50" stroke="${AV_INK}" stroke-width="1.7" fill="none"/>`;
function avAccessoire(a){
  if(a === 5) return avLunettesReflet('#e8f1ff', AV_INK, '#fff');
  if(a === 6) return `<path d="M24 47 Q50 42 76 47 L74.5 60 Q50 64 25.5 60Z" fill="#35d0ff" fill-opacity=".6" ${AV_L}/><path d="M29 49.5 Q50 45.5 71 49.5" stroke="#fff" stroke-width="1.6" fill="none" opacity=".8"/><path d="M32 58 L36 52 M36.5 58.5 L39 54.5" stroke="#fff" stroke-width="1.2" opacity=".6" stroke-linecap="round"/><path d="M24 50 L19 48 M76 50 L81 48" stroke="${AV_INK}" stroke-width="2.2"/>`;
  if(a === 7) return `<rect x="26.5" y="41" width="47" height="7" rx="3" fill="#fff" ${AV_L}/><circle cx="50" cy="44.5" r="2.4" fill="#d6304a"/><path d="M73 43 L84 38 L80 45 Z M73 46 L83 51 L77 47Z" fill="#fff" ${AV_L}/>`;
  if(a === 8) return `<g transform="translate(1 7)"><path d="M66 34 Q71 41 70 45 Q69 48.5 66 48.5 Q63 48.5 62.5 45 Q62 41 66 34Z" fill="#9fd8ff" stroke="${AV_INK}" stroke-width="1.2" stroke-linejoin="round"/><path d="M64.3 44 Q64.2 46 65.4 47" stroke="#fff" stroke-width="1" fill="none" stroke-linecap="round"/></g>`;
  if(a === 1) return `<rect x="26.5" y="40.5" width="47" height="8.5" rx="3.5" fill="#fff" ${AV_L}/><rect x="27.5" y="43.7" width="45" height="2.2" fill="${AV_NAVY}"/>`;   // sous le bord des chapeaux
  if(a === 2) return `<path d="M26 48 Q50 42 74 48 L72 57 Q62 60 54 56 L50 54 L46 56 Q38 60 28 57Z" fill="${AV_NAVY}" ${AV_L}/><path d="M31 49 Q38 47 45 49" stroke="#8fd6ef" stroke-width="2" fill="none"/>`;
  if(a === 3) return `<g transform="translate(0 12.5)"><path d="M25 38 Q24 17 50 16 Q76 17 75 38 Q50 30 25 38Z" fill="#c93d3d" ${AV_L}/><g fill="#fff"><circle cx="38" cy="26" r="1.5"/><circle cx="50" cy="23" r="1.5"/><circle cx="62" cy="26" r="1.5"/></g><path d="M74 34 L86 30 L82 42Z" fill="#c93d3d" ${AV_L}/></g>`;   // descendu : passe sous les chapeaux
  if(a === 4) return `<g fill="${AV_INK}"><path d="M31 49 H47 L45 58 Q39 61 33 58Z"/><path d="M53 49 H69 L67 58 Q61 61 55 58Z"/></g><path d="M47 51 H53 M31 50 L25 48 M69 50 L75 48" stroke="${AV_INK}" stroke-width="2"/><path d="M34 51 L38 51" stroke="#fff" stroke-width="1.5" opacity=".7"/>`;
  return '';
}
function avBas(peauOmbre, cou = 'M42 76 H58 V90 H42Z'){
  return `<path d="${cou}" fill="${peauOmbre}" ${AV_L}/><path d="M14 100 Q16 84 50 82 Q84 84 86 100Z" fill="${AV_NAVY}" ${AV_L}/>`
    + `<path d="M39 83 L50 93 L61 83" stroke="${AV_YEL}" stroke-width="3.5" fill="none"/>`;
}
// Chapeaux : 1 à 4 couvrent le crâne : les cheveux sont masqués dans le rectangle [gauche, droite, bord] au-dessus du bord ;
// ce qui dépasse sur les côtés (queue, afro) ou descend sous le bord reste. 5 (oreilles) se pose par-dessus.
// valeur k (0-4) → dessin de avChapeau ; la casquette à l'envers (dessin 2) est gardée pour remplacer plus tard le bonnet de Noël (mettre 2 à la place de 4)
const AV_KCHOIX = [0, 1, 3, 4, 5, 6, 7, 8, 9, 10, 11];   // v36 : 5 à 10 = chapeaux manga
const AV_KPENTE = ['m_carre', 'm_meche', 'm_princesse', 'm_criniere'];   // cheveux aussi masqués en pente à côté du chapeau (du bord jusqu'à 14 plus bas au bord de l'image)
const AV_KBORD = [null, [23, 77, 32], [24, 76, 32], [12, 88, 33], [25, 75, 34], null, [14, 86, 33], null, null, [22, 78, 37], null, [24, 76, 32]];   // couronne, cornes, auréole : posées sur les cheveux
function avChapeau(k){
  const L = AV_L;
  if(k === 1) return `<path d="M26 32 Q25 11 50 10 Q75 11 74 32Z" fill="${AV_NAVY}" ${L}/><path d="M50 10 V31 M37 13 Q34 22 35 31 M63 13 Q66 22 65 31" stroke="#0e2563" stroke-width="1.2" fill="none"/><circle cx="50" cy="10.5" r="2" fill="${AV_YEL}" ${L}/>`
    + `<path d="M22 32 Q50 25 78 32 Q79 39 50 38 Q21 39 22 32Z" fill="#0e2563" ${L}/><circle cx="50" cy="22" r="4.5" fill="${AV_YEL}" ${L}/>`;
  if(k === 2) return `<path d="M33 15 Q50 1 67 15 Q50 10 33 15Z" fill="#0e2563" ${L}/><path d="M26 32 Q25 11 50 10 Q75 11 74 32Z" fill="${AV_NAVY}" ${L}/><path d="M37 13 Q34 22 35 31 M63 13 Q66 22 65 31" stroke="#0e2563" stroke-width="1.2" fill="none"/>`
    + `<path d="M41 32 Q41 23 50 23 Q59 23 59 32Z" fill="#f1e6c8" ${L}/><path d="M42 28 H58" stroke="${AV_YEL}" stroke-width="2.4"/><path d="M25 31.5 Q50 28 75 31.5" stroke="${AV_INK}" stroke-width="1.6" fill="none"/>`;
  if(k === 3) return `<path d="M30 32 Q27 13 38 8 Q44 7 50 12 Q56 7 62 8 Q73 13 70 32Z" fill="#9a6232" ${L}/><path d="M50 12 Q49 20 50 26" stroke="#7a4a22" stroke-width="1.4" fill="none"/>`
    + `<path d="M30 27 Q50 31 70 27 L70 32 Q50 35 30 32Z" fill="#3b2414"/>`
    + `<path d="M7 31 Q13 25 22 30 Q50 38 78 30 Q87 25 93 31 Q86 41 50 40 Q14 41 7 31Z" fill="#b07440" ${L}/><path d="M16 33 Q50 40 84 33" stroke="#7a4a22" stroke-width="1.2" fill="none"/>`;
  if(k === 4) return `<g transform="translate(0 3.5)"><path d="M29 25 Q34 6 58 5 Q72 5 74 12 Q66 10 62 14 Q68 18 71 25Z" fill="#d62f2f" ${L}/><path d="M40 10 Q50 6 60 8" stroke="#fff" stroke-width="2" fill="none" opacity=".35" stroke-linecap="round"/>`
    + `<rect x="25" y="22" width="50" height="10" rx="5" fill="#fff" ${L}/><circle cx="74" cy="12" r="5.5" fill="#fff" ${L}/></g>`;
  if(k === 5) return `<g transform="translate(0 4)"><path d="M28 33 Q30 14 50 13 Q70 14 72 33" stroke="${AV_INK}" stroke-width="3" fill="none" stroke-linecap="round"/>`
    + `<path d="M27 24 L25 5 L42 15Z" fill="${AV_INK}" ${L}/><path d="M29.5 19 L28.5 10 L37 15Z" fill="#f59ab0"/>`
    + `<path d="M73 24 L75 5 L58 15Z" fill="${AV_INK}" ${L}/><path d="M70.5 19 L71.5 10 L63 15Z" fill="#f59ab0"/></g>`;
  // manga (v36) : 6 sorcier, 7 couronne, 8 cornes de diable, 9 bonnet panda, 10 auréole, 11 casque viking
  { const L = AV_L, I = AV_INK, N = AV_NAVY, Y = AV_YEL;
  if(k === 6) return `<path d="M30 31 Q38 20 45 9 Q51 0 66 1 Q57 6 57 15 Q61 23 70 31Z" fill="#5b3a9e" ${L}/><path d="M31.5 27.5 Q50 31 68.5 27.5 L70 31 Q50 34.5 30 31Z" fill="${Y}" ${L}/><path d="M52 13 L53.3 16.2 L56.6 16.4 L54 18.5 L54.9 21.8 L52 20 L49.1 21.8 L50 18.5 L47.4 16.4 L50.7 16.2Z" fill="${Y}" stroke="${I}" stroke-width=".7" stroke-linejoin="round"/><path d="M10 33.5 Q14 28 30 30 Q50 34 70 30 Q86 28 90 33.5 Q84 39 50 38.5 Q16 39 10 33.5Z" fill="#4a2e85" ${L}/>`;
  if(k === 7) return `<path d="M32 30 L30 14 L39.5 21 L50 8.5 L60.5 21 L70 14 L68 30Z" fill="#f2c230" ${L}/><circle cx="30" cy="13.5" r="2" fill="#f2c230" ${L}/><circle cx="50" cy="8" r="2.2" fill="#f2c230" ${L}/><circle cx="70" cy="13.5" r="2" fill="#f2c230" ${L}/><path d="M32 25 H68 L68 30 H32Z" fill="#e0a800" ${L}/><circle cx="50" cy="20" r="2.6" fill="#d6304a" stroke="${I}" stroke-width=".8"/><circle cx="40" cy="27.5" r="1.5" fill="${N}"/><circle cx="60" cy="27.5" r="1.5" fill="${N}"/><path d="M36 17 L37.5 23" stroke="#fff" stroke-width="1.2" opacity=".6" stroke-linecap="round"/>`;
  if(k === 8) return `<g transform="translate(0 6)"><path d="M34 31 Q26 21 31 9 Q33 19 42 26Z" fill="#d6304a" ${L}/><path d="M31 14 Q31 21 35 25" stroke="#fff" stroke-width="1.1" fill="none" opacity=".55" stroke-linecap="round"/><path d="M66 31 Q74 21 69 9 Q67 19 58 26Z" fill="#d6304a" ${L}/></g>`;
  if(k === 9) return `<g transform="translate(0 3.5)"><circle cx="28" cy="12" r="7.5" fill="${I}"/><circle cx="72" cy="12" r="7.5" fill="${I}"/><path d="M23 38 Q20 6 50 5 Q80 6 77 38 Q71 32 61 31 Q50 34 39 31 Q29 32 23 38Z" fill="#fff" ${L}/><ellipse cx="39.5" cy="19.5" rx="7" ry="5.8" fill="${I}" transform="rotate(-22 39.5 19.5)"/><ellipse cx="60.5" cy="19.5" rx="7" ry="5.8" fill="${I}" transform="rotate(22 60.5 19.5)"/><circle cx="40.5" cy="18.8" r="2.4" fill="#fff"/><circle cx="59.5" cy="18.8" r="2.4" fill="#fff"/><circle cx="41.3" cy="18.2" r=".8" fill="${I}"/><circle cx="58.7" cy="18.2" r=".8" fill="${I}"/><ellipse cx="50" cy="26" rx="2.4" ry="1.6" fill="${I}"/><path d="M47.6 28 Q50 30 52.4 28" stroke="${I}" stroke-width="1" fill="none" stroke-linecap="round"/><path d="M33 11 Q41 7.5 49 7.5" stroke="#cfd6e4" stroke-width="2" fill="none" stroke-linecap="round"/></g>`;
  if(k === 10) return `<ellipse cx="50" cy="13" rx="21" ry="4.8" fill="none" stroke="${I}" stroke-width="5"/><ellipse cx="50" cy="13" rx="21" ry="4.8" fill="none" stroke="#ffe066" stroke-width="2.8"/><path d="M35 11 Q42 9.2 50 9" stroke="#fff" stroke-width="1.1" fill="none" opacity=".8" stroke-linecap="round"/>`;
  if(k === 11) return `<path d="M27.5 27 Q13 21 14.5 1.5 Q20 15 32 19Z" fill="#f5efe0" ${L}/><path d="M72.5 27 Q87 21 85.5 1.5 Q80 15 68 19Z" fill="#f5efe0" ${L}/><path d="M19 14 Q21 18 26 20.5 M81 14 Q79 18 74 20.5" stroke="#d8cfb8" stroke-width="1.2" fill="none" stroke-linecap="round"/><path d="M26 33 Q25 12 50 11 Q75 12 74 33Z" fill="#9aa4b5" ${L}/><path d="M50 11 V31" stroke="#6d7789" stroke-width="3"/><path d="M25 29 Q50 25 75 29 L75 34 Q50 30 25 34Z" fill="#c39a3c" ${L}/><circle cx="33" cy="31" r="1" fill="#6d4f12"/><circle cx="50" cy="29" r="1" fill="#6d4f12"/><circle cx="67" cy="31" r="1" fill="#6d4f12"/><path d="M36 17 Q42 14 48 13.5" stroke="#fff" stroke-width="1.6" fill="none" opacity=".6" stroke-linecap="round"/>`; }
  return '';
}
// ---------- Thème manga (v31) ----------
// Clé s : 0 classique, 1 manga. Clé v : forme du visage (les deux thèmes). En manga, c et h désignent les coiffures et couleurs de AV_COIF_M et AV.chevM.
const AV_LM = `stroke="${AV_INK}" stroke-width="2.1" stroke-linejoin="round" stroke-linecap="round"`;
// [visage, cou] : 0 ovale (visage d'origine, par défaut), 1 allongé, 2 pointu, 3 manga (mâchoire basse), 4 rond
// décalage horizontal des oreilles par forme de visage (bord du visage à hauteur des oreilles, comparé à l'ovale)
const AV_OREILLE_DX = [0, 2.5, 0.9, -1.7, -3.2];
const AV_FORMES = [
  ['M30 44 Q29 64 40 75 Q46 81 50 81 Q54 81 60 75 Q71 64 70 44 Q70 24 50 24 Q30 24 30 44Z', 'M42 76 H58 V90 H42Z'],
  ['M32.5 43 Q32 67 42 78 Q46.5 84.5 50 84.5 Q53.5 84.5 58 78 Q68 67 67.5 43 Q67.5 21 50 21 Q32.5 21 32.5 43Z', 'M44.5 79 H55.5 V90 H44.5Z'],
  ['M30 43 Q30 59 37 69 Q44 78 50 84.5 Q56 78 63 69 Q70 59 70 43 Q70 23 50 23 Q30 23 30 43Z', 'M45 74 H55 V90 H45Z'],
  ['M28.5 44 Q28 60 32 66 L42 77 Q50 81 58 77 L68 66 Q72 60 71.5 44 Q71 23 50 23 Q29 23 28.5 44Z', 'M44 75 H56 V90 H44Z'],
  ['M27 47 Q26.5 66.5 37 74 Q43 78.5 50 78.5 Q57 78.5 63 74 Q73.5 66.5 73 47 Q72.5 23 50 23 Q27.5 23 27 47Z', 'M42.5 74 H57.5 V90 H42.5Z']
];
const AV_COIF_M = ['m_carre', 'm_couettes', 'm_meche', 'm_princesse', 'm_criniere', 'h_chauve', 'm_heros', 'm_degrade', 'm_crete', 'm_rebelle'];   // 8 : crête (v35, le chignon est passé en classique)
AV.chevM = [['#1f2340', '#4a5a96'], ['#5a3620', '#8a5a3a'], ['#f2cf5b', '#fff3b8'], ['#c8283a', '#f06a6e'], ['#f07aa8', '#ffc8de'],
  ['#7a4fc4', '#b99cf2'], ['#2f7fe0', '#94c8ff'], ['#1fa89e', '#8ef0e2'], ['#3c9e4a', '#a2e394'], ['#bfc5d4', '#ffffff']];
Object.assign(AV.noms, {s: ['Classique', 'Manga'], v: ['Ovale', 'Allongé', 'Pointu', 'Manga', 'Rond'],
  cm: ['Carré', 'Couettes', 'Mèche sur l’œil', 'Princesse', 'Crinière', 'Chauve', 'Héros', 'Dégradé', 'Crête', 'Rebelle'],
  hm: ['Noir bleuté', 'Brun', 'Blond', 'Rouge', 'Rose', 'Violet', 'Bleu', 'Turquoise', 'Vert', 'Argent']});
function avOeilM(x, iris, e, droit, peau){
  const y = 56, sx = droit ? 1 : -1;
  if(e === 1) return `<path d="M${x-7} ${y+1} Q${x} ${y-6} ${x+7} ${y+1}" fill="none" stroke="${AV_INK}" stroke-width="2.2" stroke-linecap="round"/>`;
  if(e === 4 && droit) return `<path d="M${x-7} ${y-3} L${x+5} ${y} L${x-7} ${y+3}" fill="none" stroke="${AV_INK}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`;
  const id = 'avo' + (++avN), forme = `M${x-7} ${y-2} Q${x-5} ${y-7} ${x} ${y-7} Q${x+5} ${y-7} ${x+7} ${y-2.5} Q${x+6} ${y+6.5} ${x} ${y+6.5} Q${x-6} ${y+6.5} ${x-7} ${y-2}Z`;
  let o = `<defs><clipPath id="${id}"><path d="${forme}"/></clipPath></defs><path d="${forme}" fill="#fff"/>`
    + `<g clip-path="url(#${id})"><ellipse cx="${x}" cy="${y}" rx="5" ry="6.6" fill="${iris}"/>`
    + `<path d="M${x-7} ${y-8} H${x+7} V${y-2} Q${x} ${y-5} ${x-7} ${y-2}Z" fill="${AV_INK}" opacity=".45"/>`
    + `<ellipse cx="${x}" cy="${y+0.5}" rx="2.3" ry="3.2" fill="${AV_INK}"/><ellipse cx="${x}" cy="${y+4}" rx="3.4" ry="1.6" fill="#fff" opacity=".35"/></g>`
    + `<circle cx="${x-2}" cy="${y-2.6}" r="2" fill="#fff"/><circle cx="${x+2.2}" cy="${y+2.6}" r=".9" fill="#fff"/><circle cx="${x+1.6}" cy="${y-3.6}" r=".6" fill="#fff"/>`
    + `<path d="M${x-8} ${y-1} Q${x-5.5} ${y-7.8} ${x} ${y-7.8} Q${x+5.5} ${y-7.8} ${x+8} ${y-2.5}" fill="none" stroke="${AV_INK}" stroke-width="1.7" stroke-linecap="round"/>`   // contour du haut affiné, comme l'œil classique
    + `<path d="M${x+sx*8} ${y-2.5+(droit?0:1.5)} L${x+sx*9.8} ${y-4.2}" stroke="${AV_INK}" stroke-width="1.4" stroke-linecap="round"/>`
    + `<path d="M${x-4} ${y+7} Q${x} ${y+7.6} ${x+4} ${y+7}" stroke="${AV_INK}" stroke-width=".8" fill="none" stroke-linecap="round"/>`;
  if(e === 2) o += `<path d="M${x-8} ${y-1} Q${x} ${y-3} ${x+8} ${y-1} L${x+8} ${y-9} H${x-8}Z" fill="${peau}"/><path d="M${x-8} ${y-1} Q${x} ${y-3} ${x+8} ${y-1}" stroke="${AV_INK}" stroke-width="1.8" fill="none" stroke-linecap="round"/>`;
  return o;
}
function avVisageM(e, iris, peau){
  let o = avOeilM(40, iris, e, false, peau) + avOeilM(60, iris, e, true, peau);
  o += e === 2 || e === 3
    ? `<path d="M32 43 Q38 43.5 46 46.5 M68 43 Q62 43.5 54 46.5" stroke="${AV_INK}" stroke-width="1.4" stroke-linecap="round" fill="none"/>`
    : `<path d="M33 45 Q38.5 42 46 43.5 M67 45 Q61.5 42 54 43.5" stroke="${AV_INK}" stroke-width="1.3" stroke-linecap="round" fill="none"/>`;
  o += `<path d="M50.3 64.5 L51.3 65.8" stroke="${AV_INK}" stroke-width="1" fill="none" stroke-linecap="round"/>`;
  o += '<path d="M34 66.5 L35.3 64.5 M36.3 66.5 L37.6 64.5 M62.4 66.5 L63.7 64.5 M64.7 66.5 L66 64.5" stroke="#d65c6a" stroke-width="1" stroke-linecap="round"/>';   // joues : hachures seulement
  if(e === 1) o += `<path d="M45 70.5 Q50 71.5 55 70.5 Q53.5 77 50 77 Q46.5 77 45 70.5Z" fill="#8c2232" ${AV_L}/><path d="M47 74.6 Q50 73 53 74.6 Q50 77 47 74.6Z" fill="#f08a96"/>`;
  else if(e === 3) o += `<path d="M45 70 L55 70 L50 78Z" fill="#8c2232" ${AV_L}/>`;
  else if(e === 2) o += `<path d="M47.5 72 H52.5" stroke="${AV_INK}" stroke-width="1.8" stroke-linecap="round"/>`;
  else if(e === 4) o += `<path d="M46.5 71 Q50 74 53.5 71" stroke="${AV_INK}" stroke-width="1.8" fill="none" stroke-linecap="round"/><path d="M50.8 72.8 Q52.3 76 53.6 72.4" fill="#f08a96" stroke="${AV_INK}" stroke-width="1"/>`;
  else o += `<path d="M46.5 71 Q50 72.5 53.5 71" stroke="${AV_INK}" stroke-width="1.1" fill="none" stroke-linecap="round"/>`;
  return o;
}
// Coiffures manga : silhouettes à grandes mèches pointues (pointes et creux reliés par des courbes légèrement bombées)
const avR = v => Math.round(v * 10) / 10;
const avArc = (p, q, k) => { const mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2; return ` Q${avR(mx - (q[1] - p[1]) * k)} ${avR(my + (q[0] - p[0]) * k)} ${avR(q[0])} ${avR(q[1])}`; };
// mèches : suite de points depuis le dernier point de « debut », sans fermer le chemin
const avMeches = (debut, pts, k = .1) => { const m = debut.match(/(-?[\d.]+) (-?[\d.]+)$/); let d = debut, prev = [+m[1], +m[2]]; pts.forEach((p, i) => { d += avArc(prev, p, i % 2 ? -k : k); prev = p; }); return d; };
const avSil = (dome, pts, k) => avMeches(dome, pts, k) + 'Z';
const avPoly = (pts, k = .1) => avMeches(`M${pts[0][0]} ${pts[0][1]}`, pts.slice(1), k) + 'Z';
const AVM_DF = 'M78 52 Q81 9 50 8 Q19 9 22 52', AVM_DH = 'M74 46 Q77 11 50 10 Q23 11 26 46';
// devant : [dôme, mèches, courbure, traits de mèches] ; le dôme part de la tempe droite et finit à la tempe gauche
const AVM_DEVANT = {
  m_carre: [AVM_DF, [[25, 70], [31, 40], [34, 54], [40, 33], [45, 50], [50, 32], [56, 51], [61, 33], [66, 54], [69, 40], [75, 70]], .1, 'f'],
  m_couettes: [AVM_DF, [[26, 66], [31, 38], [35, 50], [41, 32], [45, 51], [50, 33], [55, 51], [59, 32], [65, 50], [69, 38], [74, 66]], .1, 'f'],
  m_meche: [AVM_DF, [[24, 86], [29, 44], [31, 56], [36, 36], [45.5, 57.5], [58, 30], [63, 44], [67, 34], [71, 48], [76, 86]], .08, 'meche'],
  m_princesse: [AVM_DF, [[23, 92], [29, 46], [33, 52], [41, 31], [44, 47], [50, 34], [56, 47], [59, 31], [67, 52], [71, 46], [77, 92]], .1, 'f'],
  m_criniere: [AVM_DF, [[24, 74], [29, 40], [32, 54], [38, 32], [43, 52], [48, 30], [54, 53], [60, 31], [65, 52], [70, 40], [76, 74]], .14, 'f'],
  m_heros: [AVM_DH, [[27, 52], [31, 32], [35, 46], [42, 28], [46, 48], [53, 27], [57, 44], [62, 29], [67, 42], [70, 32], [73, 52]], .14, 'h'],
  m_degrade: [AVM_DH, [[28, 52], [31, 33], [35, 45], [41, 28], [44, 44], [52, 27], [55, 44], [61, 28], [66, 42], [70, 31], [72, 50]], .1, 'h'],
  m_rebelle: [AVM_DH, [[27, 58], [31, 32], [34, 44], [41, 27], [46, 39], [51, 25], [66.5, 58.5], [69, 36], [73, 58]], .07, 'rebelle']
};
const AVM_TRAITS = {
  f: [[41, 32, 43, 16], [50, 33, 50, 14], [59, 32, 57, 16], [31, 40, 34, 24], [69, 40, 66, 24]],
  h: [[42, 28, 44, 17], [53, 27, 52, 15], [62, 29, 59, 17]],
  meche: [[36, 40, 40, 22], [63, 42, 60, 22]],
  rebelle: [[60, 52, 50, 18], [41, 27, 43, 16]],
  chignon: [[36, 31, 44, 17], [50, 30, 50, 16], [64, 31, 56, 17]]
};
const AVM_DOS = {
  m_carre: avSil('M78 50 Q82 8 50 7 Q18 8 22 50', [[17, 80], [25, 72], [28, 82], [36, 74], [64, 74], [72, 82], [75, 72], [83, 80]], .1),
  m_couettes: 'M23 50 Q20 10 50 9 Q80 10 77 50 L78 62 H22Z',
  m_meche: avSil('M78 50 Q83 8 50 7 Q17 8 22 50', [[15, 100], [22, 92], [26, 102], [33, 94], [67, 94], [74, 102], [78, 92], [85, 100]], .1),
  m_princesse: avSil('M79 50 Q86 6 50 5 Q14 6 21 50', [[10, 100], [16, 88], [20, 102], [27, 92], [33, 104], [67, 104], [73, 92], [80, 102], [84, 88], [90, 100]], .1),
  m_criniere: avPoly([[9.9, 78.1], [14.6, 60.9], [-2, 49.4], [14.9, 38.2], [6.6, 17.9], [28.4, 20], [33.1, -2.4], [50, 13], [66.6, -1.4], [71.6, 20], [91.8, 19.1], [85.1, 38.2], [99, 49.4], [85.4, 60.9], [90.1, 78.1]], .12),
  m_heros: avPoly([[26, 46], [9, 26], [27, 26], [22, 7], [39, 16], [50, 2], [61, 16], [78, 7], [73, 26], [91, 26], [74, 46]], .1),
  m_degrade: 'M25 48 Q22 10 50 9 Q78 10 75 48Z',
  m_chignon: 'M25 50 Q22 13 50 12 Q78 13 75 50Z',
  m_rebelle: avSil('M75 48 Q78 10 50 9 Q22 10 25 48', [[24, 62], [29, 56], [30, 66], [36, 58], [64, 58], [70, 66], [71, 56], [76, 62]], .1)
};
function avDerriereM(c, h){
  const P = d => `<path d="${d}" fill="${h}" ${AV_LM}/>`;
  let o = '';
  if(c === 'm_couettes') o += [-1, 1].map(s => { const x = 50 + s * 25; return P(avPoly([[x, 16], [x + s * 10, 22], [x + s * 15, 46], [x + s * 13, 76], [x + s * 16, 98], [x + s * 9, 88], [x + s * 6, 100], [x + s * 4, 80], [x - s * 1, 92], [x + s * 1, 56], [x - s * 3, 26], [x, 16]], .1))
    + `<circle cx="${x + s}" cy="19" r="3.2" fill="${AV_YEL}" stroke="${AV_INK}" stroke-width="1.4"/>`; }).join('');
  if(c === 'm_chignon') o += P(avSil('M58 9 Q58 0 50 0 Q42 0 42 9', [[42, 9], [45, 13], [50, 10], [55, 13], [58, 9]], .1));
  if(AVM_DOS[c]) o += P(AVM_DOS[c]);
  return o;
}
function avDevantM(c, h, hl){
  const reflet = y => `<path d="M31 ${y + 3} L36 ${y} L39 ${y + 3} L45 ${y - 1} L48 ${y + 2} L54 ${y - 1} L57 ${y + 2} L63 ${y} L69 ${y + 3}" stroke="${hl}" stroke-width="2.6" fill="none" opacity=".9" stroke-linejoin="round"/>`;
  const traits = t => `<g stroke="${AV_INK}" stroke-width="1.1" fill="none" stroke-linecap="round">${AVM_TRAITS[t].map(([a, b, c, d]) => `<path d="M${a} ${b} Q${avR((a + c) / 2 + (a < 50 ? -1.5 : 1.5))} ${avR((b + d) / 2)} ${c} ${d}"/>`).join('')}</g>`;
  const ahoge = c === 'm_princesse' || c === 'm_rebelle' ? `<path d="M49 10 Q50 -1 60 -2 Q66 -2 66 4 Q62 0 57 2 Q53 4 53 10Z" fill="${h}" ${AV_LM}/>` : '';   // mèche rebelle sur le dessus
  let d, contour, t;
  if(c === 'm_crete') return `<path d="M36 31 Q41 27 46 28" stroke="#fff" stroke-width="2" fill="none" opacity=".55" stroke-linecap="round"/>`   // crâne rasé (reflet) et crête d'une seule pointe, penchée
    + `<path d="M41 31 Q37 18 56 6 L58 0 L60 6 Q63 18 59 31 Q50 27.5 41 31Z" fill="${h}" ${AV_LM}/><path d="M45.5 29 Q44 18 57 6 M54.5 29 Q56 18 59 6" stroke="${AV_INK}" stroke-width="1" fill="none" stroke-linecap="round"/>`
    + `<path d="M48.5 26 Q48 17 57.5 9" stroke="${hl}" stroke-width="1.8" fill="none" opacity=".85" stroke-linecap="round"/>`;
  if(c === 'm_chignon'){ d = contour = 'M74 48 Q76 16 50 15 Q24 16 26 48 L28 54 Q30 34 50 31 Q70 34 72 54Z'; t = 'chignon'; }
  else if(AVM_DEVANT[c]){
    const [dome, pts, k, tr] = AVM_DEVANT[c], m = avMeches(dome, pts, k);
    d = m + 'Z'; t = tr;
    contour = c === 'm_heros' ? avMeches('M26 46', pts, k) : d;   // Héros : pas de contour sur le dessus de la tête (les pics continuent derrière)
  } else return '';
  const id = 'avh' + (++avN);
  return `<defs><clipPath id="${id}"><path d="${d}"/></clipPath></defs><path d="${d}" fill="${h}"/><g clip-path="url(#${id})">${reflet(t === 'f' || t === 'meche' ? 20 : 22)}${traits(t)}</g><path d="${contour}" fill="none" ${AV_LM}/>` + ahoge;
}
// Vignette du choix « Forme du visage » : le contour seul (cou et visage au teint choisi), sans cheveux ni rien par-dessus
function avFormeSvg(v, px, t){
  const [visage, cou] = AV_FORMES[v], p = AV.peau[t];
  return `<svg class="av" width="${px}" height="${px}" viewBox="15 17 70 70" aria-hidden="true"><path d="${cou}" fill="${p[1]}" stroke="${AV_INK}" stroke-width="3" stroke-linejoin="round"/><path d="${visage}" fill="${p[0]}" stroke="${AV_INK}" stroke-width="3.5" stroke-linejoin="round"/></svg>`;
}
// Valeur entière dans [0, max] sinon valeur par défaut (données venant du serveur ou anciennes versions) ; couleurs de cheveux selon le thème
// éléments manga (clé m, v35) : sans m, déduits de l'ancien thème s
const AV_SANS_AUCUN = ['b', 'a', 'k'];   // pas de case « Aucun » : valeur 0 = retaper le choix actif
const AV_MBIT = {c: 1, h: 2, e: 4};
let AV_MECHE_DESSUS = ['m_meche', 'm_rebelle'];
// couleurs manga retirées du choix (numéros gardés) → couleur classique qui les remplace (noir bleuté → noir, brun → brun, blond → blond, argent → gris)
const AV_CHEVM_VERS_CL = {0: 0, 1: 1, 2: 3, 9: 5};
// expressions manga retirées du choix → expression manga qui les remplace (clin d'œil → normal)
const AV_EXPRM_VERS = {4: 0};
const avM = a => Number.isInteger(a.m) && a.m >= 0 && a.m <= 7 ? a.m : a.s === 1 ? 7 : 0;
const avMax = (a, k) => k === 'h' && !(avM(a) & 2) ? AV.chev.length - 1 : AV.max[k];
const avVal = (a, k) => k === 'm' ? avM(a) : Number.isInteger(a[k]) && a[k] >= 0 && a[k] <= avMax(a, k) ? a[k] : AV_DEF[k];
// lignes de choix qui défilent (v36) : flèches ‹ › visibles seulement s'il reste des choix de ce côté, bord estompé du côté qui continue
function lierDefil(root){
  root.querySelectorAll('.chw').forEach(w => {
    const ch = w.querySelector('.ch'), g = w.querySelector('.fl.g'), d = w.querySelector('.fl.d');
    const maj = () => { const fin = ch.scrollWidth - ch.clientWidth; g.hidden = ch.scrollLeft < 4; d.hidden = fin <= 4 || ch.scrollLeft >= fin - 4;
      w.classList.toggle('sg', !g.hidden); w.classList.toggle('sd', !d.hidden); };
    g.onclick = () => ch.scrollBy({left: -ch.clientWidth * .8, behavior: 'smooth'});
    d.onclick = () => ch.scrollBy({left: ch.clientWidth * .8, behavior: 'smooth'});
    ch.addEventListener('scroll', maj, {passive: true});
    if(window.ResizeObserver) new ResizeObserver(maj).observe(ch);   // accordéon ouvert : la largeur change
    maj();
  });
}
function avatarSvg(a, px = 24, ini = '?'){
  if(!a) return `<svg class="av" width="${px}" height="${px}" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="30" fill="#173889" stroke="#edc406" stroke-width="4"/><text x="32" y="42" text-anchor="middle" font-family="Barlow Condensed,Arial Narrow,sans-serif" font-weight="700" font-size="30" fill="#edc406">${esc(ini)}</text></svg>`;
  const v = k => avVal(a, k), mm = avM(a), mc = !!(mm & 1), m = !!(mm & 4), p = AV.peau[v('t')], [hc, hl] = mm & 2 ? (v('h') in AV_CHEVM_VERS_CL ? AV.chev[AV_CHEVM_VERS_CL[v('h')]] : AV.chevM[v('h')]) : AV.chev[v('h')], c = (mc ? AV_COIF_M : AV_COIF)[v('c')], cid = 'avc' + (++avN);
  // m : visage manga (yeux, oreilles, traits épais) ; mc : coiffure manga
  const [visage, cou] = AV_FORMES[v('v')];
  // masque des cheveux sous le chapeau : toute la largeur pour les coiffures homme (pointes de l'ébouriffé) et les macarons ; coiffures femme manga sauf couettes : masque en pente sous le bord (AV_KPENTE), sinon des mèches dépassent sur les côtés du chapeau ; l'afro n'est pas masqué mais perd ses boules du haut
  const k = AV_KCHOIX[v('k')], afro = c === 'f_afro', bord = AV_KBORD[k] && !afro && (v('c') >= 5 || c === 'f_odango' ? [0, 100, AV_KBORD[k][2]] : AV_KBORD[k]),
    cheveux = x => bord ? `<g clip-path="url(#${cid}k)">${x}</g>` : x;   // cheveux masqués au-dessus du bord du chapeau
  let g = avFond(v('f')) + cheveux(c.startsWith('m_') ? avDerriereM(c, hc) : avDerriere(c, hc, afro && !!AV_KBORD[k])) + avBas(p[1], cou);
  g += `<path d="${visage}" fill="${p[0]}" ${AV_L}/>`;
  const odx = AV_OREILLE_DX[v('v')], oreilles = (gauche, droite) => `<g transform="translate(${odx} 0)">${gauche}</g><g transform="translate(${-odx} 0)">${droite}</g>`;   // oreilles collées au bord de chaque forme de visage
  if(m) g += oreilles(`<path d="M30.5 51 Q25 48 26 55 Q27 61 31.5 61" fill="${p[0]}" ${AV_L}/><path d="M26.5 55 Q24.5 57 26.5 60" stroke="${AV_INK}" stroke-width="1.2" fill="none" stroke-linecap="round"/>`,
    `<path d="M69.5 51 Q75 48 74 55 Q73 61 68.5 61" fill="${p[0]}" ${AV_L}/><path d="M73.5 55 Q75.5 57 73.5 60" stroke="${AV_INK}" stroke-width="1.2" fill="none" stroke-linecap="round"/>`);
  else g += oreilles(`<path d="M28 52 Q24 50 26 56 Q27 60 31 60" fill="${p[0]}" ${AV_L}/>`, `<path d="M72 52 Q76 50 74 56 Q73 60 69 60" fill="${p[0]}" ${AV_L}/>`)
    + `<path d="M31 44 Q40 40 50 46 Q60 40 69 44 L69 40 Q50 32 31 40Z" fill="${p[1]}" opacity=".6"/>`;
  if(c === 'h_chauve') g += '<path d="M38 30 Q44 26 50 27" stroke="#fff" stroke-width="2.4" fill="none" opacity=".7" stroke-linecap="round"/>';
  const femme = v('c') <= 4;   // coiffures 0-4 : femme (bijoux et maquillage) ; 5-9 : homme (barbe)
  const bas = x => m && x ? `<g transform="translate(0 2)">${x}</g>` : x;   // manga : bouche plus basse (rouge à lèvres, moustache)
  g += (femme ? bas(avBijoux(v('b'), false)) : bas(avBarbe(v('b'), hc, visage))) + cheveux(c.startsWith('m_') ? avDevantM(c, hc, hl) : avDevant(c, hc, hl)) + (m || [0, 2, 3].includes(v('e')) ? avVisageM(v('e') in AV_EXPRM_VERS ? AV_EXPRM_VERS[v('e')] : v('e'), AV.iris[v('y')], p[0]) : avVisage(v('e'), AV.iris[v('y')]))   // Normal, Concentré et Cri d'attaque : dessin manga dans les deux thèmes;
  if(AV_MECHE_DESSUS.includes(c)){   // mèche qui tombe sur l'œil : redessinée par-dessus les yeux, seulement sur la zone des yeux et avec un trait fin (sinon la pointe fait une tache noire)
    const id = 'avm' + (++avN);
    g += `<defs><clipPath id="${id}"><rect x="${c === 'm_meche' ? 35 : 55}" y="45" width="16" height="20"/></clipPath></defs><g clip-path="url(#${id})">${cheveux(avDevantM(c, hc, hl).replaceAll('stroke-width="2.1"', 'stroke-width=".9"'))}</g>`;
  }
  if(femme) g += avBijoux(v('b'), true, odx, m, v('v'));   // manga : fard sur les yeux plus bas
  const acc = avAccessoire(v('a'));
  g += (m && [2, 4, 5].includes(v('a')) ? `<g transform="translate(0 3)">${acc}</g>` : acc) + ((c === 'h_chauve' || c === 'm_crete') && k ? `<g transform="translate(0 3.5)">${avChapeau(k)}</g>` : avChapeau(k));   // crâne chauve plus bas que les cheveux : chapeau descendu
  if(m) g = g.replaceAll(AV_L, AV_LM);   // manga : traits plus épais
  return `<svg class="av" width="${px}" height="${px}" viewBox="0 0 100 100" aria-hidden="true"><defs><clipPath id="${cid}"><circle cx="50" cy="50" r="50"/></clipPath>${bord ? `<clipPath id="${cid}k"><path clip-rule="evenodd" d="M0 0H100V100H0Z M${bord[0]} 0H${bord[1]}V${bord[2]}H${bord[0]}Z${AV_KPENTE.includes(c) ? ` M0 0H${bord[0]}V${bord[2]}L0 ${bord[2] + 14}Z M100 0H${bord[1]}V${bord[2]}L100 ${bord[2] + 14}Z` : ''}"/></clipPath>` : ''}</defs><g clip-path="url(#${cid})">${g}</g><circle cx="50" cy="50" r="48.5" fill="none" stroke="${AV_INK}" stroke-width="3"/></svg>`;
}
const parPrenom = n => joueurs.find(j => j.prenom === n);
// Nom affiché côté joueur : le pseudo s'il existe (le prénom reste la clé partout, et ce que voit le mode Nico)
const aff = n => { const j = parPrenom(n); return j && j.pseudo ? j.pseudo : n; };
const nomAv = (n, px = 26) => { const j = parPrenom(n); return (j ? avatarSvg(j.avatar, px, (j.pseudo || j.prenom)[0].toUpperCase()) : '') + esc(aff(n)); };

// ---------- Session (lien personnel) ----------
// Connexion anonyme Supabase (sans mot de passe), rattachée au joueur par claim(code). Jetons gardés dans le stockage local.
let sess = null;
try{ sess = JSON.parse(store.get('sess') || 'null'); }catch(e){}
function garderSession(d){
  sess = d ? {at: d.access_token, rt: d.refresh_token, exp: Date.now() + (d.expires_in || 3600) * 1000} : null;
  sess ? store.set('sess', JSON.stringify(sess)) : store.del('sess');
}
async function auth(chemin, corps){
  const r = await fetch(`${URL_API}/auth/v1/${chemin}`, {method:'POST', headers:{apikey:CLE,'Content-Type':'application/json'}, body:JSON.stringify(corps)});
  const j = await r.json().catch(() => null);
  if(!r.ok){
    const e = new Error(j && j.error_code === 'anonymous_provider_disabled' ? 'Connexion par lien pas encore activée sur ce site'
      : r.status === 429 ? 'Trop d’essais depuis ce réseau, réessaie dans un moment' : (j && (j.msg || j.error_description || j.message)) || 'Erreur réseau');
    e.status = r.status; throw e;
  }
  return j;
}
let refreshEnCours = null;
async function rafraichir(force){
  if(!sess) return null;
  if(!force && Date.now() < sess.exp - 60000) return sess.at;
  if(!refreshEnCours) refreshEnCours = auth('token?grant_type=refresh_token', {refresh_token: sess.rt})
    .then(d => { garderSession(d); return sess.at; })
    .catch(e => { if(e.status >= 400 && e.status < 500) garderSession(null); return null; })   // jeton révoqué : session perdue
    .finally(() => { refreshEnCours = null; });
  return refreshEnCours;
}
const jetonValide = () => rafraichir(false);
// Rattache cet appareil au joueur du code (jeton long du lien ou code court de 8 caractères)
async function rattacher(c){
  if(!sess) garderSession(await auth('signup', {}));   // crée la session anonyme seulement quand on a un code
  const p = await rpc('claim', {p_code: c});
  moi = p.id; store.set('moi', p.id); store.set('lie', '1'); majNouvelles();
  return p;
}
async function oublierSession(){
  if(sess) await rpc('quitter').catch(() => {});
  garderSession(null); store.del('lie'); store.del('moi'); moi = null; majNouvelles();
}
function lireCodeUrl(){
  const m = location.hash.match(/[#&]c=([^&]+)/);
  if(!m) return null;
  history.replaceState(null, '', location.pathname + location.search);   // le lien est un secret : on l’enlève de la barre d’adresse
  return decodeURIComponent(m[1]);
}
window.addEventListener('hashchange', () => { if(/[#&]c=/.test(location.hash)) location.reload(); });   // lien ouvert dans un onglet déjà sur le site
async function edge(body, fn = 'equipes'){
  const h = {apikey:CLE,'Content-Type':'application/json'};
  const t = await jetonValide();
  if(t) h.Authorization = 'Bearer ' + t;   // la fonction reconnaît l'administrateur par sa session
  const r = await fetch(`${URL_API}/functions/v1/${fn}`, {method:'POST', headers:h, body:JSON.stringify(body)});
  const j = await r.json().catch(() => null);
  if(!r.ok) throw new Error((j && (j.erreur || j.message)) || 'Erreur réseau');
  return j;
}
function toast(m){ const t = $('#toast'); t.textContent = m; t.style.display = 'block'; clearTimeout(toast.t); toast.t = setTimeout(() => t.style.display = 'none', 3000); }
async function run(f){ try{ await f() }catch(e){ toast(e.message) } }

async function init(){
  try{ joueurs = await rpc('liste_joueurs'); }
  catch(e){ $('#app').innerHTML = `<div class="box">Impossible de charger les données : ${esc(e.message)}</div>`; return; }
  store.del('code');   // ancien code admin mémorisé : plus utilisé depuis la v18
  majLock(); $('#lock').onclick = basculerNico;
  majNouvelles();
  let alerte = '';
  const c = lireCodeUrl();
  if(c){
    try{ const p = await rattacher(c); toast(`Bienvenue ${p.prenom} !`); return charger(); }
    catch(e){ return choisir(`Ce lien ne marche pas : ${e.message}. Demande un nouveau lien à Nico ou saisis ton code.`); }
  }
  if(sess){
    // un échec réseau au démarrage (appli rouverte avant que le réseau soit prêt) ne doit pas faire croire à une déconnexion : on réessaie
    let p;
    for(let i = 0; i < 3 && p === undefined; i++){
      if(i) await new Promise(r => setTimeout(r, 1500 * i));
      p = await rpc('mon_profil').catch(e => { console.warn('mon_profil :', e); return undefined; });
    }
    if(p === undefined && sess){ $('#app').innerHTML = '<div class="box">Connexion au serveur impossible pour le moment. <button class="prim" id="rload">Réessayer</button></div>'; $('#rload').onclick = () => location.reload(); return; }
    if(p && p.id){ moi = p.id; store.set('moi', p.id); return charger(); }
    if(p === null || !sess){ garderSession(null); store.del('moi'); alerte = 'Ton lien personnel a changé : ouvre le nouveau lien envoyé par Nico ou saisis ton code.'; }
  } else if(store.get('lie')){ store.del('lie'); store.del('moi'); alerte = 'Session expirée : rouvre ton lien personnel ou saisis ton code.'; }
  // lien personnel obligatoire : un prénom mémorisé sans session (ancien choix dans la liste) ne suffit plus
  const ancien = store.get('moi'); store.del('moi'); moi = null;
  choisir(alerte, ancien && !alerte ? 'Nouveau : chacun se connecte maintenant avec son lien personnel.' : '');
}

// ---------- Connexion (lien personnel ou code, obligatoire) ----------
function choisir(alerte = '', info = ''){
  $('#who').textContent = ''; majMoib(); mt = {equipes: [], matchs: [], autres: []}; majOngletsEquipe(); estAdmin = false; modeNico = false; majLock();
  $('#app').innerHTML = `<div class="box"><h2>Qui es-tu ?</h2>
    ${alerte ? `<p class="err">${esc(alerte)}</p>` : ''}${info ? `<p><b>${esc(info)}</b></p>` : ''}
    <p class="mut">Ouvre le lien personnel envoyé par Nico, ou saisis le code à 8 caractères qui l’accompagne. Pas de lien ? Demande-le à Nico.</p>
    ${PWA.installee() ? '<p class="mut"><b>Appli installée :</b> elle ne partage pas toujours la connexion du navigateur (iPhone surtout). Saisis ton code une fois ici.</p>' : ''}
    <form class="codef" id="cf"><input id="cc" placeholder="Saisir mon code" autocomplete="one-time-code" autocapitalize="characters" spellcheck="false" maxlength="70" aria-label="Mon code personnel"><button class="prim">Valider</button></form>
    </div>`;
  $('#cf').onsubmit = e => { e.preventDefault(); const v = $('#cc').value.trim(); if(!v) return;
    run(async () => { const b = $('#cf button'); b.disabled = true;
      try{ const p = await rattacher(v); toast(`Bienvenue ${p.prenom} !`); await charger(); } finally{ b.disabled = false; } }); };
}

// ---------- Vue joueur ----------
async function maj(){
  const [l, cm, pm, mc] = await Promise.all([rpc('seances_liste', {p_joueur: moi, p_jours_arriere: 0}), rpc('equipes_du_jour').catch(() => ({})), rpc('passeurs_du_jour').catch(() => ({})),
    rpc('matchs_liste', {p_joueur: moi}).catch(() => null)]);
  const lb = l.some(s => cm[s.id] && cm[s.id].libre) ? await rpc('equipes_libres_liste').catch(() => ({})) : {};
  seances = l; seances.forEach(s => { s.compo = cm[s.id] || null; s.passeurs = pm[s.id] || []; s.libres = lb[s.id] || []; });
  mt = mc && mc.equipes ? mc : {equipes: [], matchs: [], autres: []};
  majOngletsEquipe();
  dessiner();
}
setInterval(() => {
  const a = document.activeElement;
  if(!moi || modeNico || document.hidden || (a && /INPUT|TEXTAREA|SELECT/.test(a.tagName))) return;
  if(ongletActif() !== 'entr' || !seances.some(s => enCours(s) || (s.compo && s.compo.libre && !s.annulee && avantDebut(s)))) return;   // pendant la séance, ou équipes libres ouvertes
  maj().catch(() => {});
}, 30000);
async function charger(){
  const p = joueurs.find(j => j.id === moi);
  if(!p){ moi = null; store.del('moi'); return choisir(); }
  entete(p);
  majAdmin();
  await run(maj);
}
// En-tête « Salut … » avec le mini avatar et le pseudo
function entete(p){
  const lie = !!sess && store.get('lie');
  majMoib();
  $('#who').innerHTML = `Salut ${esc(p.pseudo || p.prenom)} · <button id="chg">${lie ? 'ce n’est pas moi' : 'changer'}</button>`;
  $('#chg').onclick = () => run(async () => {
    if(lie && !confirm('Déconnecter cet appareil ? Il faudra rouvrir ton lien personnel.')) return;
    await oublierSession(); marquerTab('entr'); choisir();
  });
}
const GR = [['present','✓','ok','Présents'], ['pas_sur','?','ps','Pas sûr(e)'], ['match','M','mt','Match'], ['absent','✕','ko','Absents']];
const groupes = s => groupesDe(s.participants);
function groupesDe(parts){
  const g = GR.map(([k,c,cl,l]) => ({k, c, cl, l, L: parts.filter(p => p.statut === k)})).filter(x => x.L.length);
  if(!g.length) return '<p class="mut">Personne n’a encore répondu.</p>';
  return `<div class="grp">${g.map(x => `<div class="gr ${x.cl} ${x.k === 'absent' ? 'mute' : ''}"><div class="gi" aria-hidden="true"><b>${x.c}</b><small>${x.L.length}</small></div><span class="sr">${x.l} : </span><ul>${x.L.map(p => `<li>${nomAv(p.prenom)}</li>`).join('')}</ul></div>`).join('')}</div>`;
}
const NOM = t => String.fromCharCode(65 + t);   // équipes A, B, C, D, E, F
// Clé de tirage stable (identique à cle_tirage() en SQL) : somme des codes des caractères × position
const cleTirage = t => Array.from(t).reduce((a, c, i) => a + c.codePointAt(0) * (i + 1), 0);
const LEG_PASSEUR = '<p class="leg mut"><i aria-hidden="true"></i>Passeur</p>';
function terrainsHtml(eq, C, me, pas = []){
  let h = '';
  for(let t = 0; t < C; t++){
    const a = eq[2*t] || [], b = eq[2*t + 1] || [];
    if(!a.length && !b.length) continue;
    const z = (L, cls, lab) => `<div class="zone st ${cls}"><div class="zl"><span>${lab}</span></div><div class="zc">${L.map(n => { const p = pas.includes(n); const j = parPrenom(n); return `<span class="chip ${n === me ? 'moi' : ''} ${p ? 'pas' : ''} ${j ? (j.avatar ? 'avj' : 'avi') : ''}"${p ? ' title="Passeur"' : ''}>${nomAv(n)}${p ? '<span class="sr"> (passeur)</span>' : ''}</span>`; }).join('')}</div></div>`;
    h += `<div class="court"><div class="ch">Terrain ${t + 1}</div><div class="cb">${z(a, 'g', NOM(2 * t))}<div class="net" title="Filet"></div>${z(b, 'd', NOM(2 * t + 1))}</div></div>`;
  }
  return h;
}
const resumeQui = s => { const c = k => s.participants.filter(p => p.statut === k).length; return `${c('present')} ✓ · ${c('pas_sur')} ? · ${c('match')} M · ${c('absent')} ✕`; };
// Date et minutes à Paris (même règle que le serveur)
function parisMaintenant(){
  const p = Object.fromEntries(new Intl.DateTimeFormat('fr-CA', {timeZone:'Europe/Paris', year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit', hourCycle:'h23'})
    .formatToParts(new Date()).map(x => [x.type, x.value]));
  return {date: `${p.year}-${p.month}-${p.day}`, min: +p.hour * 60 + +p.minute};
}
const minutes = h => { const [a, b] = h.split(':'); return +a * 60 + +b; };
const enCours = s => { const n = parisMaintenant(); return s.date === n.date && n.min >= minutes(s.debut) && n.min < minutes(s.fin); };
// Équipes libres par invitations (v38) : avant le début, chacun crée son équipe et invite des présents ;
// au début de la séance, l'appli garde les équipes formées, les complète et publie (Edge Function « equipes », action debut).
const avantDebut = s => { const n = parisMaintenant(); return s.date > n.date || (s.date === n.date && n.min < minutes(s.debut)); };
const libTailleMax = s => ((s.nb ? s.nb.present : 0) + (s.nb_invites || 0)) <= 24 ? 4 : 5;
// Terrains disponibles : 1 le mardi, sinon 3, ou 2 s'il y a un match à domicile (un match à l'extérieur n'en occupe pas ; lieu inconnu = domicile)
const terrainsDispo = s => new Date(s.date + 'T12:00:00').getDay() === 2 ? 1 : matchsDu(s).some(x => !x.M.length || x.M.some(m => m.domicile)) ? 2 : 3;
// 2 équipes par terrain, et pas plus d'une pour 3 inscrits (nombre pair, 2 au moins) : même calcul que libre_nb_max (v39)
const libNbMax = s => 2 * Math.max(1, Math.min(terrainsDispo(s), Math.floor(((s.nb ? s.nb.present : 0) + (s.nb_invites || 0)) / 6)));
function libreBloc(s){
  const me = (joueurs.find(j => j.id === moi) || {}).prenom, eqs = s.libres || [];
  const ouvert = avantDebut(s), present = s.moi === 'present', peut = ouvert && present;
  eqs.forEach(e => { e.demandes = e.demandes || []; });
  const mon = eqs.find(e => e.membres.includes(me)), invs = eqs.filter(e => e.invites.some(i => i.prenom === me));
  const tmax = libTailleMax(s), nbmax = libNbMax(s), taille = e => e.membres.length + e.invites.length + e.demandes.length;
  const idDe = n => (parPrenom(n) || {}).id;
  const ch = (n, k = '', attrs = '', note = 'en attente') => `<span class="chip ${k}"${attrs}>${nomAv(n)}${k.includes('att') ? `<i>${note}</i>` : ''}</span>`;
  const cpt = e => `${e.membres.length}${taille(e) > e.membres.length ? ` + ${taille(e) - e.membres.length} en attente` : ''}`;
  const nomEq = e => e === mon ? 'Mon équipe' : `Équipe de ${esc(aff(e.membres[0]))}`;
  // Demander à rejoindre (v39) : joueur présent sans équipe ; un membre accepte ou refuse
  const boutonDem = e => !peut || mon || invs.includes(e) || (eqs.some(x => x.demandes.includes(me)) && !e.demandes.includes(me)) ? '' : e.demandes.includes(me) ? `<button class="lnkq" data-lda="${e.id}">Annuler ma demande</button>`
    : taille(e) < tmax ? `<button class="dem" data-ld="${e.id}">Demander à rejoindre</button>` : '<p class="hint">Équipe complète, réponses en attente comprises.</p>';
  const carteEq = (e, mine) => `<div class="teq ${mine ? 'mine' : ''}"${mine && peut ? ` data-ldrop="${s.id}"` : ''}><div class="th">${nomEq(e)}<small>${cpt(e)}</small></div><div class="zc">`
    + e.membres.map(n => ch(n, n === me ? 'moi' : '')).join('')
    + e.invites.map(i => ch(i.prenom, 'att', mine && peut ? ` data-lx="${s.id}" data-j="${idDe(i.prenom)}" role="button" tabindex="0" title="Retirer l’invitation"` : '')).join('')
    + e.demandes.map(n => ch(n, 'att dem', '', n === me ? 'ta demande' : 'demande')).join('')
    + (mine && peut && taille(e) < tmax ? '<span class="slot">Glisse un nom ici</span>' : '')
    + `</div>${mine && peut ? `<p class="hint">${taille(e) < tmax ? `Glisse un prénom de la liste dans ton équipe, ou touche-le, pour l’inviter (${tmax} joueurs maximum, invitations et demandes comprises).` : `Ton équipe est complète (${tmax} joueurs, invitations et demandes comprises).`} Touche un nom en attente pour retirer l’invitation.</p><button class="lnkq" data-lq="${s.id}">Quitter l’équipe</button>` : ''}${mine ? '' : boutonDem(e)}</div>`;
  const places = new Set(eqs.flatMap(e => e.membres)), attMon = new Set(mon ? mon.invites.map(i => i.prenom) : []);
  const libres = s.participants.filter(p => p.statut === 'present' && p.prenom !== me && !places.has(p.prenom) && !attMon.has(p.prenom) && !(mon && mon.demandes.includes(p.prenom))).map(p => p.prenom);
  const peutInviter = peut && (mon ? taille(mon) < tmax : eqs.length < nbmax);
  let h = `<p style="margin:0">Chacun forme son équipe. Les joueurs restants viendront compléter automatiquement au début de la séance en fonction des inscrits.</p>`;
  if(!ouvert) h += '<p class="hint">La séance a commencé : les équipes sont en cours de constitution.</p>';
  else if(!present) h += '<p class="hint">Réponds « Présent » pour créer ton équipe ou en rejoindre une.</p>';
  if(peut) h += invs.map(e => { const par = (e.invites.find(i => i.prenom === me) || {}).par || e.membres[0];
    return `<div class="invt"><b>${esc(aff(par))}</b> t’invite dans son équipe<div class="zc">${e.membres.map(n => ch(n)).join('')}${ch(me, 'att')}</div>
      <div class="r2"><button class="ok" data-lok="${e.id}">Rejoindre</button><button class="no" data-lno="${e.id}">Refuser</button></div>${mon ? '<p class="hint" style="color:#fff">Tu es déjà dans une équipe : quitte-la pour rejoindre celle-ci.</p>' : ''}</div>`; }).join('');
  if(peut && mon) h += mon.demandes.map(n => `<div class="invt"><b>${esc(aff(n))}</b> veut rejoindre ton équipe
      <div class="r2" style="margin-top:8px"><button class="ok" data-ldok="${mon.id}" data-j="${idDe(n)}">Accepter</button><button class="no" data-ldno="${mon.id}" data-j="${idDe(n)}">Refuser</button></div></div>`).join('');
  if(peut && !mon) h += eqs.length < nbmax
    ? `<button class="prim big" data-lc="${s.id}" data-ldrop="${s.id}">Créer mon équipe</button><p class="hint">Ou glisse directement un prénom de la liste sur ce bouton : ton équipe est créée et l’invitation part.</p>`
    : `<p class="hint">Plus de place pour une nouvelle équipe (${nbmax} au maximum) : demande à en rejoindre une ci-dessous.</p>`;
  if(mon) h += `<div class="eqf">${carteEq(mon, true)}</div>`;
  const autres = eqs.filter(e => e !== mon);
  if(autres.length) h += `<h3 class="sech" style="margin:14px 0 0">${mon ? 'Autres équipes' : 'Équipes en formation'}</h3><div class="eqf">${autres.map(e => carteEq(e, false)).join('')}</div>`;
  if(libres.length) h += `<div class="lib2"><h3 class="sech" style="margin:14px 0 6px">Pas encore dans une équipe</h3><div class="zc">${libres.map(n => ch(n, peutInviter && idDe(n) ? 'libre' : '',   // invité extérieur : pas de compte, pas d'invitation possible
    peutInviter && idDe(n) ? ` data-li="${s.id}" data-j="${idDe(n)}" data-n="${esc(aff(n))}" role="button" tabindex="0" title="Inviter dans mon équipe"` : '')).join('')}</div></div>`;
  const res = mon ? (peut && mon.demandes.length ? `${mon.demandes.length} demande${mon.demandes.length > 1 ? 's' : ''} à traiter` : 'tu es dans une équipe') : invs.length && peut ? `${invs.length} invitation${invs.length > 1 ? 's' : ''}` : `${eqs.length} équipe${eqs.length > 1 ? 's' : ''}`;
  return `<div data-libre="${s.id}">${acc('e:' + s.id, 'Équipes libres', res, h, peut && (!mon || invs.length > 0 || mon.demandes.length > 0))}</div>`;
}
function equipesBloc(s){
  if(s.compo && s.compo.libre && !s.annulee) return libreBloc(s);
  if(!s.compo || !s.compo.equipes){
    // Pas d'équipes : un joueur « Présent » peut les générer une fois la séance commencée
    if(s.moi !== 'present' || s.annulee || !enCours(s)) return '';
    return `<section class="box"><p class="mut" style="margin:0 0 8px">Les équipes n’ont pas encore été composées.</p>
      <button class="prim" data-gen="${s.id}">Générer les équipes</button></section>`;
  }
  const me = (joueurs.find(j => j.id === moi) || {}).prenom;
  const pas = s.passeurs || [];
  let h = terrainsHtml(s.compo.equipes, s.compo.terrains, me, pas);
  if(!h) return '';
  if(pas.length) h += LEG_PASSEUR;
  if(s.compo.remplacants && s.compo.remplacants.length) h += `<p class="mut">Remplaçants : ${s.compo.remplacants.map(esc).join(', ')}</p>`;
  if(s.compo.auto) h += `<p class="mut"><i>${s.compo.formees ? 'Équipes formées par les joueurs, complétées automatiquement' : 'Équipes générées automatiquement'}</i></p>`;
  return acc('e:' + s.id, 'Équipes du jour', '', h, false);
}
function aperoBloc(s){
  const L = s.apero_liste;
  let corps;
  if(!s.moi_apero){
    corps = `<p>Tu restes pour l’apéro ?</p>
      <div class="ap2"><button class="oui" data-ao="${s.id}">🍻 Je reste</button><button data-an="${s.id}">Pas cette fois</button></div>
      <div class="apf" hidden><input maxlength="80" placeholder="Tu apportes quoi ? (facultatif)"><button class="prim" data-av="${s.id}">Valider</button></div>`;
  } else {
    corps = (L.length ? `<ul class="al">${L.map(x => x.id === moi
        ? `<li class="mine"><div class="nm">${nomAv(x.prenom)}<button class="x" data-ad="${s.id}" aria-label="Me désinscrire de l’apéro" title="Me désinscrire">✕</button></div><input data-ap="${s.id}" value="${esc(x.apporte || '')}" maxlength="80" placeholder="Ce que tu apportes" aria-label="Ce que tu apportes"></li>`
        : `<li><div class="nm">${nomAv(x.prenom)}</div><span class="ap">${x.apporte ? esc(x.apporte) : '<i>à définir</i>'}</span></li>`).join('')}</ul>`
      : '<p class="mut">Personne pour l’instant.</p>')
      + (s.moi_apero === 'non' ? `<p class="mut" style="margin-top:8px">Tu as répondu non. <button class="lnk" data-ar="${s.id}">Finalement, je viens</button></p>` : '');
  }
  if(!s.moi_apero) return `<section class="aperobox"><div class="ban"><span aria-hidden="true">🍻</span>Apéro après la séance<span aria-hidden="true">🎉</span></div><div class="apbody">${corps}</div></section>`;
  const key = 'a:' + s.id, nb = L.length;
  return `<section class="aperobox"><details data-acc="${key}" ${etat.get(key) ? 'open' : ''}><summary class="ban sum"><span>🍻 Apéro après la séance 🎉</span><small>${nb} partant${nb > 1 ? 's' : ''} · ${s.moi_apero === 'oui' ? 'tu viens' : 'tu ne viens pas'}</small></summary><div class="apbody">${corps}</div></details></section>`;
}
function inviteBloc(s){
  const mes = s.mes_invites.length ? `<ul class="mes">${s.mes_invites.map(i => `<li>${esc(i.prenom)} : <span class="${i.statut}">${LIB[i.statut]}</span></li>`).join('')}</ul>` : '';
  return `<details class="inviter"><summary>Demander d’inviter quelqu’un</summary>
    <div class="inv"><input placeholder="Prénom de l’invité" maxlength="40"><button class="prim" data-inv="${s.id}">Envoyer</button></div></details>${mes}`;
}
function carte(s){
  const n = s.nb || {present:0, pas_sur:0, absent:0, match:0, apero:0};
  const hrs = `<div class="hrs">${hh(s.debut)}–${hh(s.fin)}${s.note ? `<span class="msg">${esc(s.note)}</span>` : ''}</div>`;
  if(s.annulee) return `<article class="card off">${bloc(s.date)}<div>${hrs}<p class="mut">Séance annulée</p></div></article>`;
  const appel = s.mon_match && s.moi !== 'match';
  const btns = ST.map(([k,l]) => `<button class="${k} ${s.moi === k ? 'on' : ''} ${k === 'match' && appel ? 'call' : ''}" data-s="${s.id}" data-k="${k}" aria-pressed="${s.moi === k}">${l}</button>`).join('');
  return `<article class="card">${bloc(s.date)}<div>${hrs}
    <div class="cnt">${pl(n.present,'présent','présents')}${pl(n.pas_sur,'pas sûr','pas sûrs')}${pl(n.absent,'absent','absents')}${pl(n.match,'match','matchs')}${s.nb_invites ? pl(s.nb_invites,'invité','invités') : ''}</div>
    ${appel ? '<p class="alert">Tu as un match ce jour-là : pense à répondre « Match ».</p>' : ''}
    <div class="btns">${btns}</div></div>
    <div class="full">
      ${acc('q:' + s.id, 'Qui vient ?', resumeQui(s), groupes(s) + inviteBloc(s), false)}
      ${equipesBloc(s)}
      ${s.apero ? aperoBloc(s) : ''}</div></article>`;
}
function dessiner(){
  const A = $('#app');
  // Entraînements et matchs à venir, dans l'ordre chronologique (un bloc par événement)
  const j0 = ajd();
  const ev = [...seances.map(s => ({d: s.date, h: s.debut, html: () => carte(s)})),
    ...mt.matchs.filter(m => m.date >= j0).map(m => ({d: m.date, h: m.heure, html: () => carteMatch(m)})),
    ...(mt.autres || []).filter(m => m.date >= j0).map(m => ({d: m.date, h: m.heure, html: () => carteAutre(m)}))]
    .sort((a, b) => a.d.localeCompare(b.d) || a.h.localeCompare(b.h));
  A.innerHTML = (ev.length ? ev.map(e => e.html()).join('') : '<div class="box mut">Aucune séance programmée pour le moment.</div>');
  lierMatchs(A);
  A.querySelectorAll('details[data-acc]').forEach(d => d.ontoggle = () => etat.set(d.dataset.acc, d.open));
  const act = (sel, f) => A.querySelectorAll(sel).forEach(b => b.onclick = () => f(b));
  const ap = (id, choix, apporte) => run(async () => {
    if(choix) etat.set('a:' + id, true);   // reste ouvert après la réponse
    await rpc('repondre_apero', {p_seance: id, p_joueur: moi, p_choix: choix, p_apporte: apporte || null}); await maj();
  });
  act('button[data-k]', b => {
    const s = seances.find(x => x.id === b.dataset.s);
    run(async () => { await rpc('repondre', {p_seance: s.id, p_joueur: moi, p_statut: s.moi === b.dataset.k ? '' : b.dataset.k}); await maj(); });
  });
  act('[data-gen]', b => {
    if(!confirm('Générer les équipes maintenant ? Le résultat sera définitif (seuls les admins pourront le modifier).')) return;
    run(async () => { b.disabled = true; etat.set('e:' + b.dataset.gen, true); const r = await edge({action: 'auto', seance: b.dataset.gen, joueur: moi}); toast(r.deja ? 'Les équipes existaient déjà' : 'Équipes générées'); await maj(); });
  });
  // Équipes libres (v38) : créer, inviter (toucher ou glisser un prénom), répondre, quitter, retirer une invitation
  const lib = (sid, f, msg) => run(async () => { etat.set('e:' + sid, true); await f(); if(msg) toast(msg); await maj(); });
  const inviter = (sid, j) => lib(sid, () => rpc('libre_inviter', {p_seance: sid, p_joueur: moi, p_invite: j}), 'Invitation envoyée');
  act('[data-lc]', b => lib(b.dataset.lc, () => rpc('libre_creer', {p_seance: b.dataset.lc, p_joueur: moi}), 'Équipe créée : invite tes partenaires'));
  act('[data-lq]', b => { if(confirm('Quitter ton équipe ?')) lib(b.dataset.lq, () => rpc('libre_quitter', {p_seance: b.dataset.lq, p_joueur: moi})); });
  act('[data-lok]', b => lib(b.closest('[data-libre]').dataset.libre, () => rpc('libre_repondre', {p_equipe: b.dataset.lok, p_joueur: moi, p_ok: true}), 'Tu as rejoint l’équipe'));
  act('[data-lno]', b => lib(b.closest('[data-libre]').dataset.libre, () => rpc('libre_repondre', {p_equipe: b.dataset.lno, p_joueur: moi, p_ok: false})));
  act('[data-lx]', b => { if(confirm('Retirer cette invitation ?')) lib(b.dataset.lx, () => rpc('libre_annuler', {p_seance: b.dataset.lx, p_joueur: moi, p_invite: b.dataset.j})); });
  const sidDe = b => b.closest('[data-libre]').dataset.libre;
  act('[data-ld]', b => lib(sidDe(b), () => rpc('libre_demander', {p_equipe: b.dataset.ld, p_joueur: moi}), 'Demande envoyée'));
  act('[data-lda]', b => lib(sidDe(b), () => rpc('libre_annuler_demande', {p_equipe: b.dataset.lda, p_joueur: moi}), 'Demande annulée'));
  act('[data-ldok]', b => lib(sidDe(b), () => rpc('libre_repondre_demande', {p_equipe: b.dataset.ldok, p_joueur: moi, p_demandeur: b.dataset.j, p_ok: true}), 'Joueur ajouté à ton équipe'));
  act('[data-ldno]', b => lib(sidDe(b), () => rpc('libre_repondre_demande', {p_equipe: b.dataset.ldno, p_joueur: moi, p_demandeur: b.dataset.j, p_ok: false})));
  let lg = null, sansClic = false;
  A.querySelectorAll('[data-li]').forEach(c => {
    const sid = c.dataset.li, box = c.closest('[data-libre]');
    c.onclick = () => { if(sansClic){ sansClic = false; return; } if(confirm(`Inviter ${c.dataset.n} dans ton équipe ?`)) inviter(sid, c.dataset.j); };
    c.onkeydown = e => { if(e.key === 'Enter' || e.key === ' '){ e.preventDefault(); c.onclick(); } };
    const cible = (x, y) => { const el = document.elementFromPoint(x, y), z = el && el.closest('[data-ldrop]'); return z && box.contains(z) ? z : null; };
    const marquer = z => { box.querySelectorAll('.over').forEach(e => e.classList.remove('over')); if(z) z.classList.add('over'); };
    c.onpointerdown = e => { lg = {x: e.clientX, y: e.clientY, pid: e.pointerId, moved: false, ghost: null}; try{ c.setPointerCapture(e.pointerId); }catch(err){} };
    c.onpointermove = e => {
      if(!lg || e.pointerId !== lg.pid) return;
      if(!lg.moved){ if(Math.hypot(e.clientX - lg.x, e.clientY - lg.y) < 8) return; lg.moved = true; lg.ghost = c.cloneNode(true); lg.ghost.classList.add('ghost'); document.body.appendChild(lg.ghost); c.classList.add('dragging'); }
      lg.ghost.style.left = e.clientX + 'px'; lg.ghost.style.top = e.clientY + 'px'; marquer(cible(e.clientX, e.clientY));
    };
    const fin = e => {
      if(!lg || e.pointerId !== lg.pid) return;
      const d = lg; lg = null; if(d.ghost) d.ghost.remove(); marquer(null); c.classList.remove('dragging');
      if(!d.moved || e.type === 'pointercancel') return;
      sansClic = true; setTimeout(() => { sansClic = false; }, 400);
      if(cible(e.clientX, e.clientY)) inviter(sid, c.dataset.j);
    };
    c.onpointerup = fin; c.onpointercancel = fin;
  });
  act('[data-ao]', b => { const f = b.closest('.aperobox').querySelector('.apf'); f.hidden = false; f.querySelector('input').focus(); });
  act('[data-an]', b => ap(b.dataset.an, 'non'));
  act('[data-av]', b => ap(b.dataset.av, 'oui', b.previousElementSibling.value.trim()));
  act('[data-ad]', b => ap(b.dataset.ad, 'non'));
  act('[data-ar]', b => ap(b.dataset.ar, ''));
  A.querySelectorAll('[data-ap]').forEach(i => i.onchange = () => ap(i.dataset.ap, 'oui', i.value.trim()));
  act('[data-inv]', b => {
    const p = b.previousElementSibling.value.trim();
    if(!p) return toast('Entre le prénom de ton invité.');
    run(async () => { await rpc('demander_invite', {p_seance: b.dataset.inv, p_joueur: moi, p_prenom: p}); toast('Demande envoyée à Nico'); await maj(); });
  });
}

// ---------- Matchs de championnat (v17) : un bloc par match dans l'onglet Entraînements ----------
// Carte complète pour les membres de l'équipe (joueurs.equipe) ; les autres joueurs voient une version courte (mt.autres, v30). Capitaine et adjoint : score, joueurs ayant joué, calendrier.
let mt = {equipes: [], matchs: [], autres: []};
const clt = {};   // classement Volley34 par équipe (chargé à l'ouverture de l'onglet de l'équipe)
const jrs = {};   // résultats de chaque journée de la poule (Volley34), par équipe
const eqDe = m => mt.equipes.find(e => e.id === m.equipe);
const titre = t => String(t || '').toLowerCase().replace(/(^|[\s'-])\p{L}/gu, c => c.toUpperCase());
const advDe = m => { const i = m.adversaire.indexOf('/'); return i < 0 ? {ville: '', nom: m.adversaire} : {ville: m.adversaire.slice(0, i).trim(), nom: m.adversaire.slice(i + 1).trim()}; };
const lieuDe = (m, E) => m.domicile ? [m.salle || E.salle_domicile, 'Beaulieu 34160'].filter(Boolean).join(', ') : [m.salle, titre(m.ville)].filter(Boolean).join(', ');
const capOk = E => !!(E && (E.cap || code));
const DSP = [['oui', 'Présent', 'present'], ['pas_sur', 'Pas sûr(e)', 'pas_sur'], ['non', 'Absent', 'absent']];
const ICO_M = {
  pin: svg('<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>'),
  cal: svg('<rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>'),
  nav: svg('<polygon points="3 11 22 2 13 21 11 13 3 11"/>')
};
function agendaUrl(m, E){
  const [h, mi] = m.heure.split(':').map(Number), d = m.date.replace(/-/g, ''), p = n => String(n).padStart(2, '0');
  const fin = Math.min(h * 60 + mi + 120, 23 * 60 + 59), a = advDe(m);
  return 'https://calendar.google.com/calendar/render?' + new URLSearchParams({action: 'TEMPLATE',
    text: `Match ${E.nom} contre ${a.nom}`, dates: `${d}T${p(h)}${p(mi)}00/${d}T${p(Math.floor(fin / 60))}${p(fin % 60)}00`,
    ctz: 'Europe/Paris', location: m.domicile ? '' : lieuDe(m, E), details: `Journée ${m.journee} · ${m.domicile ? 'à domicile' : 'à l’extérieur'}`});
}
function grpMatch(m, E){
  const D = m.dispos, vu = new Set(D.map(x => x.prenom));
  const g = [['oui', '✓', 'ok', 'Présents'], ['pas_sur', '?', 'ps', 'Pas sûr(e)'], ['non', '✕', 'ko', 'Absents']].map(([k, c, cl, l]) => ({c, cl, l, L: D.filter(x => x.statut === k).map(x => x.prenom)}));
  g.push({c: '…', cl: 'no mute', l: 'Pas répondu', L: E.membres.filter(n => !vu.has(n))});
  return `<div class="grp">${g.filter(x => x.L.length).map(x => `<div class="gr ${x.cl}"><div class="gi" aria-hidden="true"><b>${x.c}</b><small>${x.L.length}</small></div><span class="sr">${x.l} : </span><ul>${x.L.map(n => `<li>${nomAv(n)}</li>`).join('')}</ul></div>`).join('')}</div>`;
}
function carteMatch(m){
  const E = eqDe(m); if(!E) return '';
  const D = m.dispos, n = k => D.filter(x => x.statut === k).length, oui = n('oui'), a = advDe(m), q = lieuDe(m, E), u = encodeURIComponent(q);
  const btns = DSP.map(([k, l, c]) => `<button class="${c} ${m.moi === k ? 'on' : ''}" data-mk="${m.id}" data-mv="${k}" aria-pressed="${m.moi === k}">${l}</button>`).join('');
  const nr = E.membres.length - D.length;
  const cap = capOk(E) ? `<div class="capf"><select data-cj="${m.id}" aria-label="Répondre pour un joueur"><option value="">Répondre pour…</option>${E.membres.map(p => { const j = parPrenom(p); return j ? `<option value="${j.id}">${esc(aff(p))}</option>` : ''; }).join('')}</select>
      ${DSP.map(([k, l]) => `<button class="prim sec" data-cd="${m.id}" data-cv="${k}">${l}</button>`).join('')}</div>
      <div class="acts"><button class="prim sec" data-me="${m.id}">Modifier le match</button></div>` : '';
  return `<article class="card mch">${bloc(m.date)}<div>
    <div class="mh"><span class="mtit">Match ${esc(E.nom)}</span><span class="dx ${m.domicile ? 'dom' : 'ext'}">${m.domicile ? 'Domicile' : 'Extérieur'}</span><span class="bd">${m.journee >= E.retour ? 'Retour' : 'Aller'} · J${m.journee}</span></div>
    <div class="hrs">${hh(m.heure)}</div>
    <p class="adv">contre <b>${esc(a.nom)}</b>${a.ville ? ` <small>(${esc(titre(a.ville))})</small>` : ''}</p>
    <div class="jg ${oui >= E.min ? 'ok' : ''}"><div class="jgb" role="meter" aria-valuemin="0" aria-valuemax="${E.min}" aria-valuenow="${Math.min(oui, E.min)}" aria-label="Joueurs disponibles"><i style="width:${Math.min(100, oui * 100 / E.min)}%"></i></div><span><b>${oui}</b> / ${E.min} présents</span></div>
    <div class="btns b3">${btns}</div></div>
    <div class="full">
      <div class="ou">${m.domicile ? '' : `<span class="lieu ic">${ICO_M.pin}${esc(q)}</span>
        <a class="lb" href="https://www.google.com/maps/search/?api=1&query=${u}" target="_blank" rel="noopener">${ICO_M.pin}Maps</a>
        <a class="lb" href="https://waze.com/ul?q=${u}&navigate=yes" target="_blank" rel="noopener">${ICO_M.nav}Waze</a>`}
        <a class="lb" href="${esc(agendaUrl(m, E))}" target="_blank" rel="noopener">${ICO_M.cal}Agenda</a></div>
      ${acc('mq:' + m.id, 'Qui vient ?', `${oui} ✓ · ${n('pas_sur')} ? · ${n('non')} ✕${nr > 0 ? ` · ${nr} sans réponse` : ''}`, grpMatch(m, E) + cap, false)}
    </div></article>`;
}
// Match d'une équipe dont le joueur ne fait pas partie : même bloc que carteMatch, sans jauge, réponses, liens ni « Qui vient ? »
function carteAutre(m){
  const ville = m.domicile ? 'Beaulieu' : titre(m.ville).replace(/\bGde\b/, 'La Grande');
  return `<article class="card mch">${bloc(m.date)}<div>
    <div class="mh"><span class="mtit">Match ${esc(m.nom)}</span><span class="dx ${m.domicile ? 'dom' : 'ext'}">${m.domicile ? 'Domicile' : 'Extérieur'}</span><span class="bd">${m.retour ? 'Retour' : 'Aller'} · J${m.journee}</span></div>
    <div class="hrs">${hh(m.heure)} · ${esc(ville)}</div>
    <p class="adv" style="margin-bottom:0">contre <b>${esc(advDe(m).nom)}</b></p></div></article>`;
}
// Saison : classement Volley34, résultats (du plus récent au plus ancien), stats ; actions du capitaine
// Ville d'une équipe du classement : prise dans nos matchs (adversaire « VILLE / Nom »), noms rapprochés sans accents ni « les »
const nrm = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/^les?\s+/, '').replace(/[^a-z0-9]/g, '');
function villeV34(nom, E, nous){
  if(nous) return 'Beaulieu';
  const n = nrm(String(nom).split('/').pop());
  const m = n && mt.matchs.find(x => { if(x.equipe !== E.id) return false; const a = nrm(advDe(x).nom); return a && (n.includes(a) || a.includes(n) || n.startsWith(a) || a.startsWith(n)); });
  return m ? titre(advDe(m).ville || m.ville).replace(/\bGde\b/, 'La Grande').replace(/\bMtp\b/, 'Montpellier') : '';
}
function cltHtml(c, E){
  if(!c) return '<p class="mut">Chargement du classement…</p>';
  if(c.erreur) return `<p class="mut">${esc(c.erreur)}</p>`;
  const quand = new Date(c.maj_le).toLocaleString('fr-FR', {day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'});
  return `<table class="clt"><thead><tr><th>#</th><th>Équipe</th><th>Pts</th><th>J</th><th>G</th><th>P</th><th>Sets</th></tr></thead><tbody>${c.lignes.map(l =>
    `<tr class="${l.nous ? 'nous' : ''}"><td>${l.rang}</td><td>${esc(titre(l.equipe.split('/').pop()))}${(v => v ? `<small class="vil">${esc(v)}</small>` : '')(villeV34(l.equipe, E, l.nous))}</td><td>${l.pts}</td><td>${l.j}</td><td>${l.g}</td><td>${l.p}</td><td>${l.ds > 0 ? '+' : ''}${l.ds}</td></tr>`).join('')}</tbody></table>
    <p class="mut sm">Source <a style="color:var(--ink)" href="${esc(c.source)}" target="_blank" rel="noopener">volley34.fr</a>, mis à jour le ${quand}${c.perime ? ' (site indisponible, dernière version connue)' : ''}</p>`;
}
// Journées de la poule : une ligne par journée (accordéon), matchs et scores lus sur volley34.fr ;
// une journée pas encore publiée affiche seulement notre match (date, adversaire)
const nomV34 = n => titre(String(n).split('/').pop());
function jrHtml(c, E){
  if(!c) return '<p class="mut">Chargement des résultats de la poule…</p>';
  const site = c.journees || [], nos = mt.matchs.filter(m => m.equipe === E.id);
  // Seulement les journées qui ont un résultat (publié sur volley34, ou notre score saisi par le capitaine)
  const nums = [...new Set([...site.map(j => j.journee), ...nos.filter(m => m.sets_pour != null).map(m => m.journee)])].sort((a, b) => a - b);
  if(!nums.length) return `<p class="mut">${esc(c.erreur || 'Aucun résultat pour l’instant.')}</p>`;
  const dt = d => new Date(d + 'T12:00:00').toLocaleDateString('fr-FR', {day: 'numeric', month: 'short'});
  // Notre résultat d'une journée : volley34 d'abord, sinon le score saisi par le capitaine
  const info = n => {
    const J = site.find(j => j.journee === n), m = nos.find(x => x.journee === n), moi = J && J.matchs.find(x => x.nous);
    let p = null, q = null;
    if(moi){ const dom = moi.dom.toUpperCase().includes('VLB34'); p = dom ? moi.sd : moi.se; q = dom ? moi.se : moi.sd; }
    else if(m && m.sets_pour != null){ p = m.sets_pour; q = m.sets_contre; }
    return {J, m, moi, p, q, cl: p == null ? (J && !m ? 'x' : '') : p > q ? 'v' : p < q ? 'd' : ''};
  };
  const sel = etat.get('jrsel:' + E.id);
  const puces = nums.map(n => { const I = info(n);
    return `<button class="jp ${I.cl} ${n === sel ? 'on' : ''}" data-jn="${n}" aria-pressed="${n === sel}">J${n}<small>${I.p != null ? `${I.p}-${I.q}` : I.cl === 'x' ? 'exempt' : I.m ? dt(I.m.date).replace('.', '') : '–'}</small></button>`; }).join('');
  let pan = '';
  if(sel != null && nums.includes(sel)){
    const {J, m, moi, p, q} = info(sel);
    const nous = m && !moi ? `<p class="mut sm" style="margin:${J ? '6px 0 0' : '0'}">${m.sets_pour != null ? `Notre score saisi : ${m.sets_pour}-${m.sets_contre}, pas encore publié sur volley34` : m.date < ajd() ? 'Notre résultat n’est pas encore publié' : 'Notre match est à venir'} · contre ${esc(advDe(m).nom)} ${m.domicile ? '(domicile)' : '(extérieur)'}</p>` : '';
    const liste = J ? `<ul class="jr">${J.matchs.map(x => `<li class="${x.nous ? 'nous' : ''}">
        <span class="${x.sd > x.se ? 'g' : ''}">${esc(nomV34(x.dom))}</span><b>${x.sd}-${x.se}</b><span class="${x.se > x.sd ? 'g' : ''}">${esc(nomV34(x.ext))}</span>
        ${x.sets ? `<small>${esc(x.sets)}</small>` : ''}</li>`).join('')}</ul>` : m ? '' : '<p class="mut sm" style="margin:0">Pas encore de résultats.</p>';
    pan = `<div class="jpan"><div class="jph"><b>Journée ${sel}</b><span class="mut sm">${m ? dt(m.date) : ''}${p != null ? ` · <span class="jsc ${p > q ? 'v' : p < q ? 'd' : ''}">${p > q ? 'Victoire' : p < q ? 'Défaite' : 'Nul'} ${p}-${q}</span>` : ''}</span><button class="jx" data-jx aria-label="Fermer">✕</button></div>${liste}${nous}</div>`;
  }
  const quand = c.maj_le ? new Date(c.maj_le).toLocaleString('fr-FR', {day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'}) : '';
  return `<div class="jsel">${puces}</div>${pan}` + (c.erreur ? `<p class="mut sm">${esc(c.erreur)}</p>` : `<p class="mut sm">Source <a style="color:var(--ink)" href="${esc(c.source)}" target="_blank" rel="noopener">volley34.fr</a>, mis à jour le ${quand}${c.perime ? ' (site indisponible, dernière version connue)' : ''}</p>`);
}
// Une journée à la fois : toucher sa pastille l'ouvre, toucher la même pastille ou ✕ la ferme
function lierJr(z, E, garde){
  const re = () => { const g = z.querySelector('.jsel')?.scrollLeft ?? 0; z.innerHTML = jrHtml(jrs[E.id], E); lierJr(z, E, g); };
  z.querySelectorAll('[data-jn]').forEach(b => b.onclick = () => { const n = +b.dataset.jn;
    etat.set('jrsel:' + E.id, etat.get('jrsel:' + E.id) === n ? null : n); re(); });
  const x = z.querySelector('[data-jx]'); if(x) x.onclick = () => { etat.set('jrsel:' + E.id, null); re(); };
  // La rangée démarre sur la dernière journée (les plus récentes visibles)
  const r = z.querySelector('.jsel');
  if(r) r.scrollLeft = garde != null ? garde : r.scrollWidth;
}
function lierAcc(A){ A.querySelectorAll('details[data-acc]').forEach(d => d.ontoggle = () => etat.set(d.dataset.acc, d.open)); }
async function chargerJr(id){
  if(!jrs[id]){
    try{ jrs[id] = await edge({equipe: id, quoi: 'journees'}, 'classement'); }catch(e){ jrs[id] = {erreur: 'Résultats de la poule indisponibles pour le moment.'}; }
  }
  const E = mt.equipes.find(e => e.id === id), z = document.getElementById('jr-' + id);
  if(z && E){ z.innerHTML = jrHtml(jrs[id], E); lierJr(z, E); }
}
async function chargerClt(id){
  if(clt[id]) return;
  try{ clt[id] = await edge({equipe: id}, 'classement'); }catch(e){ clt[id] = {erreur: 'Classement indisponible pour le moment.'}; }
  const E = mt.equipes.find(e => e.id === id), z = document.getElementById('clt-' + id);
  if(z && E) z.innerHTML = cltHtml(clt[id], E);
}
function saisonHtml(E){
  const j0 = ajd();
  {
    const L = mt.matchs.filter(m => m.equipe === E.id && (m.date < j0 || m.sets_pour != null)).sort((a, b) => b.date.localeCompare(a.date));
    const J = L.filter(m => m.sets_pour != null), V = J.filter(m => m.sets_pour > m.sets_contre).length;
    const sp = J.reduce((t, m) => t + m.sets_pour, 0), sc = J.reduce((t, m) => t + m.sets_contre, 0);
    const parJ = {}; L.forEach(m => m.joue.forEach(p => parJ[p] = (parJ[p] || 0) + 1));
    const cap = capOk(E);
    const res = L.length ? `<ul class="res">${L.map(m => { const a = advDe(m), s = m.sets_pour != null;
      return `<li><span class="sc ${s ? (m.sets_pour > m.sets_contre ? 'v' : 'd') : 'n'}">${s ? `${m.sets_pour}-${m.sets_contre}` : 'à saisir'}</span>
        <span>J${m.journee} · ${new Date(m.date + 'T12:00:00').toLocaleDateString('fr-FR', {day: 'numeric', month: 'short'})} · <b>${esc(a.nom)}</b> <span class="dx ${m.domicile ? 'dom' : 'ext'}">${m.domicile ? 'Dom.' : 'Ext.'}</span></span>
        ${cap ? `<button class="ib" data-sc="${m.id}" aria-label="${s ? 'Modifier le score' : 'Saisir le score'}" title="${s ? 'Modifier le score' : 'Saisir le score'}">${ICO.pen}</button>` : '<span></span>'}
        ${m.joue.length ? `<small>Ont joué : ${m.joue.map(p => esc(aff(p))).join(', ')}</small>` : ''}</li>`; }).join('')}</ul>` : '<p class="mut">Aucun match joué pour l’instant.</p>';
    const stats = J.length ? `<div class="stat"><span class="pill">${J.length} joué${J.length > 1 ? 's' : ''}</span><span class="pill">${V} victoire${V > 1 ? 's' : ''}</span><span class="pill">${J.length - V} défaite${J.length - V > 1 ? 's' : ''}</span><span class="pill">Sets ${sp}-${sc}</span></div>
      ${Object.keys(parJ).length ? `<p class="sm" style="margin:0">Matchs joués : ${Object.entries(parJ).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'fr')).map(([p, k]) => `${esc(aff(p))} <b>${k}</b>`).join(' · ')}</p>` : ''}` : '';
    const corps = `<h4 class="sech" style="margin-top:4px">Classement</h4><div id="clt-${E.id}">${cltHtml(clt[E.id], E)}</div>
      <h4 class="sech">Résultats</h4>${res}
      <h4 class="sech">Journées de la poule</h4><div id="jr-${E.id}">${jrHtml(jrs[E.id], E)}</div>${stats ? `<h4 class="sech">Bilan</h4>${stats}` : ''}
      <p class="mut sm">Capitaine : ${esc(aff(E.capitaine || '?'))}${E.adjoint ? ` · adjoint : ${esc(aff(E.adjoint))}` : ''}</p>
      ${cap ? `<div class="acts"><button class="prim sec" data-mnew="${E.id}">Ajouter un match</button></div>` : ''}`;
    return `<h2>${esc(E.nom)}</h2><p class="mut" style="margin:-6px 0 12px">${esc(E.poule || '')} · saison ${V} V · ${J.length - V} D</p><div class="box">${corps}</div>`;
  }
}
// Onglet au nom de l'équipe (entre Entraînements et Actus), seulement pour ses membres
function majOngletsEquipe(){
  const nav = $('.tabs'), ids = mt.equipes.map(E => 'eq:' + E.id);
  nav.querySelectorAll('[data-t^="eq:"]').forEach(b => { if(!ids.includes(b.dataset.t)) b.remove(); });
  mt.equipes.forEach(E => {
    if(nav.querySelector(`[data-t="eq:${E.id}"]`)) return;
    const b = document.createElement('button'); b.setAttribute('role', 'tab'); b.dataset.t = 'eq:' + E.id; b.setAttribute('aria-selected', 'false'); b.textContent = E.nom;
    b.onclick = () => aller(b.dataset.t);
    nav.insertBefore(b, nav.querySelector('[data-t=actus]'));
  });
  nav.classList.toggle('t3', nav.children.length > 2);
}
async function pageEquipe(id){
  const A = $('#app');
  try{ const mc = await rpc('matchs_liste', {p_joueur: moi}); if(mc && mc.equipes) mt = mc; }catch(e){ toast(e.message); }
  majOngletsEquipe();
  const E = mt.equipes.find(e => e.id === id);
  if(!E) return aller('entr');
  A.innerHTML = saisonHtml(E);
  lierMatchs(A);
  lierAcc(A);
  chargerClt(id);
  chargerJr(id);
}
function lierMatchs(A){
  const trouve = id => mt.matchs.find(m => m.id === id);
  A.querySelectorAll('[data-mk]').forEach(b => b.onclick = () => run(async () => {
    const m = trouve(b.dataset.mk);
    await rpc('maj_ma_dispo', {p_match: m.id, p_joueur: moi, p_statut: m.moi === b.dataset.mv ? '' : b.dataset.mv}); await maj();
  }));
  A.querySelectorAll('[data-cd]').forEach(b => b.onclick = () => {
    const j = A.querySelector(`[data-cj="${b.dataset.cd}"]`).value;
    if(!j) return toast('Choisis d’abord le joueur.');
    run(async () => { await rpc('cap_dispo', {p_code: code || null, p_match: b.dataset.cd, p_joueur: j, p_statut: b.dataset.cv}); etat.set('mq:' + b.dataset.cd, true); await maj(); });
  });
  A.querySelectorAll('[data-me]').forEach(b => b.onclick = () => formMatch(trouve(b.dataset.me)));
  A.querySelectorAll('[data-mnew]').forEach(b => b.onclick = () => formMatch(null, b.dataset.mnew));
  A.querySelectorAll('[data-sc]').forEach(b => b.onclick = () => formScore(trouve(b.dataset.sc)));
}
function formMatch(m, eqId){
  const E = mt.equipes.find(e => e.id === (m ? m.equipe : eqId)), a = m ? advDe(m) : {ville: '', nom: ''};
  const prochaine = Math.max(0, ...mt.matchs.filter(x => x.equipe === E.id).map(x => x.journee)) + 1;
  const A = $('#app');
  A.innerHTML = bar(m ? `Modifier le match (J${m.journee})` : `Nouveau match ${esc(E.nom)}`) + `<div class="box"><form class="mf" id="mf">
    <label class="fld">Journée<input type="number" name="j" min="1" max="60" required value="${m ? m.journee : prochaine}"></label>
    <label class="fld">Lieu<select name="dom"><option value="1" ${m && m.domicile ? 'selected' : ''}>Domicile</option><option value="0" ${m && !m.domicile ? 'selected' : ''}>Extérieur</option></select></label>
    <label class="fld">Date<input type="date" name="d" required value="${m ? m.date : ''}"></label>
    <label class="fld">Heure<input type="time" name="h" required value="${m ? m.heure : '20:15'}"></label>
    <label class="fld">Ville du match<input name="v" required maxlength="60" value="${esc(m ? m.ville : 'BEAULIEU')}"></label>
    <label class="fld">Gymnase<input name="s" maxlength="120" value="${esc(m ? m.salle || '' : '')}" placeholder="Inutile à domicile"></label>
    <label class="fld">Ville de l’adversaire<input name="av" required maxlength="30" value="${esc(a.ville)}"></label>
    <label class="fld">Nom de l’adversaire<input name="an" required maxlength="45" value="${esc(a.nom)}"></label>
    <div class="acts full"><button class="prim">Enregistrer</button>${m ? '<button type="button" class="prim sec" id="msup">Supprimer le match</button>' : ''}</div>
  </form></div>`;
  $('#ret').onclick = () => aller(ongletActif());
  const F = $('#mf');
  F.dom.onchange = () => { if(F.dom.value === '1' && !F.v.value.trim()) F.v.value = 'BEAULIEU'; };
  F.onsubmit = e => { e.preventDefault(); run(async () => {
    await rpc('cap_enregistrer_match', {p_code: code || null, p_id: m ? m.id : null, p_equipe: E.id, p_journee: +F.j.value, p_date: F.d.value, p_heure: F.h.value,
      p_domicile: F.dom.value === '1', p_ville: F.v.value, p_salle: F.s.value, p_adversaire: `${F.av.value.trim().toUpperCase()} / ${F.an.value.trim()}`});
    toast('Match enregistré'); aller(ongletActif());
  }); };
  if(m) $('#msup').onclick = () => { if(confirm('Supprimer ce match et toutes les réponses ?')) run(async () => { await rpc('cap_supprimer_match', {p_code: code || null, p_match: m.id}); toast('Match supprimé'); aller(ongletActif()); }); };
}
function formScore(m){
  const E = eqDe(m), a = advDe(m), opt = v => `<option value="">–</option>` + Array.from({length: E.sets + 1}, (_, k) => `<option ${v === k ? 'selected' : ''}>${k}</option>`).join('');
  let choisis = new Set(m.joue.length ? m.joue : m.dispos.filter(x => x.statut === 'oui').map(x => x.prenom));
  const A = $('#app');
  const dessinerF = () => {
    const noms = [...new Set([...E.membres, ...choisis])];
    A.querySelector('#jck').innerHTML = noms.map(p => `<label><input type="checkbox" value="${esc(p)}" ${choisis.has(p) ? 'checked' : ''}>${nomAv(p)}</label>`).join('');
    A.querySelector('#jadd').innerHTML = '<option value="">Ajouter un joueur du club…</option>' + joueurs.filter(j => !noms.includes(j.prenom)).map(j => `<option>${esc(j.prenom)}</option>`).join('');
  };
  A.innerHTML = bar(`Score J${m.journee} contre ${esc(a.nom)}`) + `<div class="box">
    <p class="mut" style="margin-top:0">${esc(fmt(m.date))} · ${m.domicile ? 'à domicile' : 'à l’extérieur'} · ${E.sets} sets gagnants</p>
    <div class="sco"><label class="fld">${esc(E.nom)}<select id="sp">${opt(m.sets_pour)}</select></label><b style="margin-top:18px">–</b><label class="fld">${esc(a.nom)}<select id="sc">${opt(m.sets_contre)}</select></label></div>
    <h4 class="sech">Ont joué</h4><div class="jck" id="jck"></div>
    <div class="sel"><select id="jadd" aria-label="Ajouter un joueur"></select></div>
    <div class="acts"><button class="prim" id="ok">Enregistrer</button>${m.sets_pour != null ? '<button class="prim sec" id="eff">Effacer le score</button>' : ''}</div></div>`;
  dessinerF();
  $('#ret').onclick = () => aller(ongletActif());
  A.querySelector('#jck').onchange = e => { e.target.checked ? choisis.add(e.target.value) : choisis.delete(e.target.value); };
  $('#jadd').onchange = e => { if(e.target.value){ choisis.add(e.target.value); dessinerF(); } };
  const ids = () => [...choisis].map(p => (parPrenom(p) || {}).id).filter(Boolean);
  const env = (p, c) => run(async () => { await rpc('cap_resultat', {p_code: code || null, p_match: m.id, p_pour: p, p_contre: c, p_joue: ids()}); toast('Résultat enregistré'); aller(ongletActif()); });
  $('#ok').onclick = () => { const p = $('#sp').value, c = $('#sc').value; if((p === '') !== (c === '')) return toast('Saisis les deux scores.'); env(p === '' ? null : +p, c === '' ? null : +c); };
  if(m.sets_pour != null) $('#eff').onclick = () => env(null, null);
}

// ---------- Incarner un joueur (outil de test, preprod seulement, v19) ----------
// Réservé au joueur de reglages.incarnation_joueur : sa session est « prêtée » au joueur choisi (moi_id() le suit).
function majBandeau(p){
  const b = $('#envban'); if(!b) return;
  let x = $('#incb');
  if(!(p && p.peut_incarner)){ if(x) x.remove(); return; }
  if(!x){ x = document.createElement('button'); x.id = 'incb'; x.className = 'incb'; b.appendChild(x); x.onclick = pageIncarner; }
  x.innerHTML = p.vrai_prenom ? `👤 ${esc(p.prenom)} <small>(toi : ${esc(p.vrai_prenom)})</small>` : '👤 Incarner';
  x.setAttribute('aria-label', p.vrai_prenom ? `Tu joues ${p.prenom} : changer de joueur` : 'Incarner un joueur');
}
function pageIncarner(){
  marquerTab('moi'); $('#moib').classList.remove('on'); modeNico = false; majLock();
  const A = $('#app');
  A.innerHTML = bar('Incarner un joueur') + `<div class="box"><p class="mut" style="margin-top:0">Outil de test (preprod) : tu vois et agis comme le joueur choisi, droits compris.</p>
    <div class="acts" style="margin:0 0 10px"><button class="prim sec" id="incmoi">Revenir à moi</button></div>
    <input id="iq" type="search" placeholder="Rechercher un prénom" autocomplete="off" style="width:100%"><div class="list" id="il"></div></div>`;
  $('#ret').onclick = () => aller('entr');
  const draw = () => { const q = $('#iq').value.trim().toLowerCase();
    $('#il').innerHTML = joueurs.filter(j => (j.prenom + ' ' + (j.pseudo || '')).toLowerCase().includes(q))
      .map(j => `<button class="p" data-id="${j.id}">${nomAv(j.prenom)}${j.pseudo ? ` <small class="mut">(${esc(j.prenom)})</small>` : ''}</button>`).join('') || '<p class="mut">Aucun résultat.</p>'; };
  const go = id => run(async () => { const p = await rpc('incarner', {p_joueur: id}); moi = p.id; store.set('moi', p.id); majNouvelles(); toast(p.vrai_prenom ? `Tu es ${p.prenom}` : 'De retour sur ton profil'); aller('entr'); });
  $('#iq').oninput = draw; draw();
  $('#il').onclick = e => { const b = e.target.closest('[data-id]'); if(b) go(b.dataset.id); };
  $('#incmoi').onclick = () => go(null);
}

// ---------- Mode Nico ----------
// Mode Nico (v18) : réservé aux profils administrateurs, reconnus par la session du lien personnel
async function majAdmin(){
  let p = null;
  if(sess) p = await rpc('mon_profil').catch(() => null);
  estAdmin = !!(p && p.admin);
  majBandeau(p);
  if(!estAdmin && modeNico) aller(avantAdmin);
  majLock();
}
function ongletActif(){ const b = document.querySelector('.tabs .on'); return b ? b.dataset.t : 'moi'; }   // 'moi' : espace perso (avatar en haut à droite)
let avantAdmin = 'entr';   // onglet affiché avant l'admin : le cadenas y ramène
async function basculerNico(){
  if(modeNico) return aller(avantAdmin);
  await majAdmin(); if(!estAdmin) return toast('Mode admin réservé aux administrateurs.');
  avantAdmin = ongletActif();
  modeNico = true; majLock(); marquerTab('admin');
  allerAdmin(avantAdmin === 'actus' ? 'actus' : 'seances');   // depuis Actus, le cadenas ouvre la gestion des actus
  majNiveauxAttente(); if(rubrique !== 'actus') majBrouillonsActu();   // l’écran Actus les charge lui-même
}
// Rubriques de l'admin : elles remplacent les onglets du site ; « Quitter » ramène à l'onglet de départ
let rubrique = 'seances', nbInv = 0, nbNiv = 0, nbBrou = 0, etapeN = 0;
const RUB = [['seances', 'Séances', () => nbInv, 'invité(s) à valider'], ['actus', 'Actus', () => nbBrou, 'brouillon(s)'], ['joueurs', 'Joueurs', () => nbNiv, 'niveau(x) à valider'], ['reglages', 'Réglages', () => 0, '']];
// Chaque écran admin prend un numéro : une réponse arrivée après un changement d'écran est ignorée
function etape(){ const n = ++etapeN; return () => modeNico && n === etapeN; }
function dessinerRub(){
  const nav = $('.atabs');
  nav.innerHTML = RUB.map(([k, l, n, lab]) => `<button role="tab" data-r="${k}" class="${k === rubrique ? 'on' : ''}" aria-selected="${k === rubrique}">${l}${n() ? `<i title="${n()} ${lab}">${n()}</i>` : ''}</button>`).join('');
  nav.querySelectorAll('button').forEach(b => b.onclick = () => allerAdmin(b.dataset.r));
}
function allerAdmin(k){
  rubrique = k; passees = false; dessinerRub();
  ({seances: adminListe, actus: pageActus, joueurs: adminJoueurs, reglages: adminReglages})[k]();
  window.scrollTo(0, 0);
}
async function majNiveauxAttente(){
  try{ nbNiv = (await rpc('admin_niveaux_declares', {p_code: code})).length; }catch(e){ return; }
  if(modeNico) dessinerRub();
}
async function majBrouillonsActu(){
  let n; try{ n = (await rpc('admin_brouillons', {p_code: code})).length; }catch(e){ return; }
  if(modeNico && rubrique !== 'actus'){ nbBrou = n; dessinerRub(); }
}
$('#admq').innerHTML = ICO.unlock + 'Quitter'; $('#admq').onclick = () => aller(avantAdmin);
const bar = t => `<div class="tb"><button class="prim sec ic" id="ret">${ICO.back}Retour</button></div><h2>${t}</h2>`;
// Équipes qui ont match le jour d'une séance, avec leurs matchs du calendrier (matchs_liste : tous ceux de l'équipe du joueur,
// ceux à venir pour les autres ; un match passé d'une autre équipe reste donc sans Dom / Ext). Les autres n'ont que leur nom, pas leur id.
function matchsDu(s){
  const E = (mt.equipes || [])[0], T = [...(mt.matchs || []).map(m => ({...m, nom: E.nom, cle: nrm(m.equipe)})), ...(mt.autres || []).map(m => ({...m, cle: nrm(m.nom)}))];
  return s.equipes_match.map(id => { const M = T.filter(m => m.date === s.date && m.cle === nrm(id)); return {nom: M.length ? M[0].nom : id, M}; })
    .sort((a, b) => (a.M.length ? a.M[0].heure : '').localeCompare(b.M.length ? b.M[0].heure : ''));
}
const domExt = x => esc(x.nom) + x.M.map(m => m.domicile ? ' (Dom)' : ' (Ext)').join('');
let passees = false, creerOuvert = false;   // liste des séances : à venir ou passées, formulaire de création ouvert ou non
async function adminListe(){
  const ici = etape();
  let l, cm, mc, au, brs;
  try{ [l, cm, mc, au, brs] = await Promise.all([rpc('seances_liste', {p_joueur: null, p_jours_arriere: 21}), rpc('equipes_du_jour').catch(() => ({})),
    rpc('matchs_liste', {p_joueur: moi}).catch(() => null), rpc('admin_seances_auto', {p_code: code}).catch(() => []), Promise.all([...brEq.keys()].map(envoyerEq)).then(() => rpc('admin_equipes_brouillons', {p_code: code})).catch(() => ({}))]); }
  catch(e){ toast(e.message); return; }
  l.forEach(s => { s.auto = au.includes(s.id); });
  if(mc && mc.equipes) mt = mc;
  if(!ici()) return;   // sorti de l'écran pendant le chargement
  const j0 = ajd();
  const futur = l.filter(s => s.date >= j0), passe = l.filter(s => s.date < j0).reverse();
  nbInv = futur.reduce((n, s) => n + (s.annulee ? 0 : s.nb_attente || 0), 0); dessinerRub();
  const cpt = s => { const n = s.nb || {present:0, pas_sur:0, absent:0, match:0};
    return pl(n.present + (s.nb_invites || 0),'présent','présents') + pl(n.pas_sur,'pas sûr','pas sûrs') + pl(n.absent,'absent','absents') + (n.match ? pl(n.match,'match','matchs') : ''); };
  const badges = (s, h) => { const bd = [];
    if(s.nb_attente) bd.push(`<span class="bd inv">${s.nb_attente} invité${s.nb_attente > 1 ? 's' : ''} à valider</span>`);
    if(s.annulee) bd.push('<span class="bd">Annulée</span>');
    if(cm[s.id]) bd.push(cm[s.id].libre ? '<span class="bd">Équipes libres</span>' : '<span class="bd">Équipes publiées</span>'); else if(s.auto && !s.annulee && s.date >= j0) bd.push(`<span class="bd">Équipes auto à ${hh(s.debut)}</span>`); else if(h && !brs[s.id]) bd.push('<span class="bd">Équipes à faire</span>');
    if(brs[s.id] && !s.annulee) bd.push('<span class="bd">Équipes en brouillon</span>');
    if(s.equipes_match.length) bd.push(`<span class="bd">Match : ${matchsDu(s).map(domExt).join(', ')}</span>`);
    if(s.apero) bd.push('<span class="bd">Apéro</span>');
    return bd.join(''); };
  const ligne = s => { const b = badges(s);
    return `<button class="srow ${s.annulee ? 'off' : ''}" data-d="${s.id}">${bloc(s.date)}<span><span class="hrs">${hh(s.debut)} à ${hh(s.fin)}</span>${s.note ? `<span class="msg">${esc(s.note)}</span>` : ''}
      <span class="cnt">${cpt(s)}</span>${b ? `<span class="badges">${b}</span>` : ''}</span>${ICO.next}</button>`; };
  const p = futur.find(s => !s.annulee);   // prochaine séance, mise en avant
  const hero = p ? `<button class="hero" data-d="${p.id}"><span>${p.date === j0 ? 'Séance d’aujourd’hui' : 'Prochaine séance'}<span class="hd">${fmt(p.date)}, ${hh(p.debut)}</span><span class="hn">${cpt(p)}</span></span><span class="hb">${badges(p, true)}</span></button>` : '';
  const L = passees ? passe : futur.filter(s => s !== p);
  $('#app').innerHTML = `<div class="at"><h2>${passees ? 'Passées' : 'À venir'}</h2><button class="prim sec" id="vp">${passees ? 'À venir' : 'Passées'}</button>${passees ? '' : `<button class="prim" id="cr" aria-expanded="${creerOuvert}">+ Créer</button>`}</div>
    ${passees ? '' : `<div class="box" id="crf" ${creerOuvert ? '' : 'hidden'}><b>Créer les séances</b>
      <p class="mut">Mardis 12h à 14h et jeudis 20h à 22h entre deux dates. Horaires, apéro et message se règlent ensuite séance par séance.</p>
      <div class="dates"><input type="date" id="du" aria-label="Du" value="${j0}"><input type="date" id="au" aria-label="Au"></div>
      <button class="prim" id="gen">Créer les séances</button></div>${hero}`}
    ${L.map(ligne).join('') || (passees || !p ? `<div class="box mut">Aucune séance ${passees ? 'passée depuis 3 semaines' : 'à venir'}.</div>` : '')}`;
  $('#vp').onclick = () => { passees = !passees; adminListe(); window.scrollTo(0, 0); };
  if($('#cr')) $('#cr').onclick = () => { creerOuvert = !creerOuvert; $('#crf').hidden = !creerOuvert; $('#cr').setAttribute('aria-expanded', creerOuvert); };
  if($('#gen')) $('#gen').onclick = () => run(async () => {
    const du = $('#du').value, au = $('#au').value;
    if(!du || !au) throw new Error('Choisis deux dates.');
    const n = await rpc('admin_creer_seances', {p_code: code, p_du: du, p_au: au});
    creerOuvert = false; toast(`${n} séance(s) créée(s)`); adminListe();
  });
  $('#app').querySelectorAll('[data-d]').forEach(b => b.onclick = () => { adminSeance(l.find(s => s.id === b.dataset.d), 'inf'); window.scrollTo(0, 0); });
}
// Une séance = un seul écran, trois parties : Infos (ouvert par défaut), Inscrits, Équipes (séance à venir, non annulée)
const nbPresents = d => d.joueurs.filter(j => j.statut === 'present').length + d.invites.filter(i => i.statut === 'accepte').length;
const PARTIES = s => [['inf', 'Infos'], ['pres', 'Inscrits'], ...(s.date >= ajd() && !s.annulee ? [['eq', 'Équipes']] : [])];
function seanceTete(s, partie, d){
  const n = nbPresents(d);
  return `<div class="sh"><div class="l"><button class="rtb" id="ret" aria-label="Retour aux séances">${ICO.back}</button><div><b class="d">${fmt(s.date)}</b><span class="mut">${hh(s.debut)} à ${hh(s.fin)}${s.annulee ? ', annulée' : ''}</span></div><span class="pill" id="npr">${n} présent${n > 1 ? 's' : ''}</span></div>
    <div class="stabs" role="tablist" aria-label="Parties de la séance">${PARTIES(s).map(([k, l]) => `<button role="tab" data-pa="${k}" class="${k === partie ? 'on' : ''}" aria-selected="${k === partie}">${l}</button>`).join('')}</div></div>`;
}
function lierTete(s){
  $('#ret').onclick = () => { adminListe(); window.scrollTo(0, 0); };
  $('#app').querySelectorAll('[data-pa]').forEach(b => b.onclick = () => { adminSeance(s, b.dataset.pa); window.scrollTo(0, 0); });
}
const adminSeance = (s, partie) => partie === 'eq' ? adminEquipes(s) : partie === 'inf' ? adminInfos(s) : adminPresents(s);
// Nombre de terrains qui donne les meilleures tailles d'équipes (4, puis 3, 5, 6) :
// même calcul que choisirTerrains() dans supabase/functions/equipes/moteur.ts, à garder identiques.
function choisirTerrains(n, max, min = 1){
  const bas = Math.max(1, min);
  let choix = bas, meilleur = null;
  for(let t = bas; t <= Math.max(bas, max); t++){
    const k = 2 * t, places = Math.min(n, k * 6);
    const tailles = Array.from({length: k}, (_, i) => Math.floor(places / k) + (i < places % k ? 1 : 0));
    const nb = x => tailles.filter(y => y === x).length;
    const note = [n - places, tailles.filter(x => x < 3).length, -nb(4), -nb(3), -nb(5)];
    const d = meilleur ? note.map((x, i) => x - meilleur[i]).find(x => x !== 0) ?? 0 : -1;
    if(d < 0){ choix = t; meilleur = note; }   // à égalité : le moins de terrains
  }
  return choix;
}
let nbRemplir = 12;   // dernier nombre choisi dans « Remplir la séance » (outil de test, preprod seulement, v27)
// repris : réglages gardés après « Remplir la séance » ; tout le monde repart alors « à placer »
// Brouillon des équipes (v41) : enregistré en base peu après chaque changement, commun aux admins, invisible des joueurs.
// Par séance : v = version connue (0 = pas de brouillon), c = contenu à envoyer (undefined = rien, null = supprimer),
// t = minuterie, p = file d'attente (un envoi à la fois), maj = l'écran ouvert, prévenu du résultat.
const brEq = new Map(), appareilEq = Array.from(crypto.getRandomValues(new Uint32Array(3)), x => x.toString(36)).join('');
const etatEq = id => { if(!brEq.has(id)) brEq.set(id, {v: 0, c: undefined, t: 0, p: Promise.resolve(), maj: () => {}}); return brEq.get(id); };
function garderEq(id, c){ const e = etatEq(id); e.c = c; clearTimeout(e.t); e.t = setTimeout(() => envoyerEq(id), 600); e.maj('attente'); }
// Renvoie true si le brouillon a changé ailleurs (notre version est alors abandonnée)
function envoyerEq(id){
  const e = etatEq(id); clearTimeout(e.t);
  return e.p = e.p.then(async () => {
    if(e.c === undefined) return false;
    const c = e.c; e.c = undefined;
    if(c === null && !e.v){ e.maj('rien'); return false; }
    try{
      const r = await rpc('admin_garder_equipes', {p_code: code, p_seance: id, p_contenu: c, p_version: e.v, p_appareil: appareilEq});
      if(r.conflit){ clearTimeout(e.t); e.c = undefined; e.maj('conflit', r.par); return true; }
      e.v = r.version;
      if(e.c === undefined) e.maj(c ? 'ok' : 'rien');
    }catch(x){ if(e.c === undefined) e.c = c; e.maj('erreur'); }   // gardé, renvoyé au prochain changement ou au retour du réseau
    return false;
  });
}
const viderEq = () => brEq.forEach((e, id) => { if(e.c !== undefined) envoyerEq(id); });
document.addEventListener('visibilitychange', viderEq); addEventListener('pagehide', viderEq); addEventListener('online', viderEq);
async function adminEquipes(s, repris = null){
  const ici = etape();
  const eb = etatEq(s.id);
  let d, cm, rp, bs;
  await envoyerEq(s.id);   // un envoi en attente part avant de relire
  try{ [d, cm, rp, bs] = await Promise.all([rpc('admin_detail', {p_code: code, p_seance: s.id}), rpc('equipes_du_jour').catch(() => ({})), rpc('admin_passeurs', {p_code: code}).catch(() => ({})),
    rpc('admin_equipes_brouillons', {p_code: code})]); }
  catch(e){ toast(e.message); return; }
  if(!ici()) return;
  const compo = cm[s.id] || null, jour = new Date(s.date + 'T12:00:00').getDay();
  // Cmax : terrains disponibles (choix de Nico ; mardi 1 ; jeudi 3, ou 2 s'il y a match à domicile).
  // C : terrains affichés ; la génération choisit combien en utiliser (équipes de 4, sinon 3, 5 puis 6).
  let Cmax = terrainsDispo(s), C = compo ? compo.terrains : Cmax;
  if(C > Cmax) Cmax = C;
  if(repris) C = Cmax = repris.Cmax;
  const lst = [];
  d.joueurs.filter(j => j.statut === 'present').forEach(j => lst.push({n: j.prenom, k: 'present'}));
  d.invites.filter(i => i.statut === 'accepte').forEach(i => lst.push({n: i.prenom + ' (invité)', k: 'present'}));
  d.joueurs.filter(j => j.statut === 'pas_sur').forEach(j => lst.push({n: j.prenom, k: 'pas_sur'}));
  d.joueurs.filter(j => j.statut !== 'present' && j.statut !== 'pas_sur').forEach(j => lst.push({n: j.prenom, k: j.statut || 'none'}));
  const aff = lst.map(x => compo && !repris ? compo.equipes.findIndex(L => L.includes(x.n)) : -1);
  let selI = -1, drag = null, inclSurs = repris ? repris.inclSurs : false, garder = false, mode = repris ? repris.mode : 'equilibre', avert = [];
  const libre = !!(compo && compo.libre);   // équipes libres (v22) : réglées dans Infos
  const enBase = bs[s.id] || null;
  if(eb.c === undefined) eb.v = enBase ? enBase.version : 0;
  const br = repris ? null : eb.c !== undefined ? eb.c : enBase && enBase.contenu;   // eb.c : pas encore parti (réseau coupé)
  let perdus = [];   // placés dans le brouillon, plus disponibles depuis
  if(br){   // reprend le brouillon ; un joueur qui n'est plus disponible repart « à placer »
    C = br.C; Cmax = br.Cmax; mode = br.mode; inclSurs = br.inclSurs; garder = br.garder; avert = br.avert;
    lst.forEach((x, i) => { const v = br.aff[x.n]; aff[i] = v && (x.k === v.k || x.k === 'present') ? v.t : -1; });
    perdus = Object.keys(br.aff).filter(n => { const i = lst.findIndex(x => x.n === n); return i < 0 || aff[i] < 0; });
  }
  const placé = i => aff[i] >= 0 && aff[i] < 2 * C;
  const calc = () => { const eq = Array.from({length: 2 * C}, () => []); lst.forEach((x, i) => { if(placé(i)) eq[aff[i]].push(x.n); }); return eq; };
  let publie = compo && !repris && !libre ? JSON.stringify([compo.terrains, Array.from({length: 2 * compo.terrains}, (_, t) => (compo.equipes[t] || []).slice().sort()), !!compo.libre]) : null;   // dernière version vue des joueurs
  const signature = () => JSON.stringify([C, calc().map(L => L.slice().sort()), false]);
  // Brouillon à garder : null si rien à publier ou rien de changé. Seuls les joueurs placés y sont.
  const contenu = () => publie !== signature() && (publie || lst.some((x, i) => placé(i)))
    ? {C, Cmax, mode, inclSurs, garder, avert, aff: Object.fromEntries(lst.map((x, i) => [x.n, {t: aff[i], k: x.k}]).filter((x, i) => placé(i)))} : null;
  let dernier;   // dernier brouillon noté (texte) ; indéfini tant que l'écran n'a pas été affiché : ouvrir la séance ne modifie pas le brouillon
  function noter(){ const c = contenu(), t = JSON.stringify(c); if(t === dernier) return; dernier = t; garderEq(s.id, c); }
  eb.maj = (etatBr, par) => {
    if(!ici()) return;
    if(etatBr === 'conflit'){ toast(par ? `Brouillon modifié entre-temps par ${par} : voici sa version` : 'Brouillon publié ou abandonné entre-temps : équipes rechargées'); run(() => adminEquipes(s)); return; }
    const p = $('#bre'); if(!p) return;
    if(etatBr !== 'attente') p.hidden = etatBr !== 'erreur';   // rien à l'écran quand tout va bien
  };
  function majPub(){   // barre du bas, et brouillon enregistré tant qu'il n'est pas publié
    const b = $('#sv'), qq = lst.some((x, i) => placé(i)), change = publie !== signature();
    b.disabled = !qq || !change; b.textContent = !qq ? 'Aucune équipe à publier' : !change ? 'Équipes publiées' : publie ? 'Publier les changements' : 'Publier les équipes';
    $('#cl').hidden = !publie; $('#aba').hidden = !contenu();   // un brouillon existe
    if(dernier !== undefined) noter();
  }
  const certains = lst.filter(x => x.k === 'present').length, surs = lst.filter(x => x.k === 'pas_sur').length;
  // Un seul passeur surligné par équipe : rôle le plus haut (2 puis 1), égalité départagée par
  // cleTirage(id séance:prénom), le même calcul que passeurs_du_jour() côté serveur (migration v12).
  const role = i => rp[lst[i].n] || 0;
  const passeurDe = L => {
    const mx = Math.max(0, ...L.map(role)); if(!mx) return -1;
    const k = i => cleTirage(s.id + ':' + lst[i].n);
    return L.filter(i => role(i) === mx).sort((a, b) => k(a) - k(b) || (lst[a].n < lst[b].n ? -1 : lst[a].n > lst[b].n ? 1 : 0))[0];
  };
  // p : 1 = passeur surligné, 2 = passeur de même rôle non tiré au sort (plus clair), 0 = rien ;
  // la couleur n'apparaît que dans les équipes (terrains), jamais dans « À placer »
  const chip = (i, p = 0) => { const t = p === 1 ? 'Passeur' : 'Passeur de même niveau, non tiré au sort'; return `<div class="chip k-${lst[i].k} ${selI === i ? 'sel' : ''} ${p === 1 ? 'pas' : p === 2 ? 'pas2' : ''}" data-i="${i}" role="button" tabindex="0" aria-pressed="${selI === i}"${p ? ` title="${t}"` : ''}>${lst[i].k === 'pas_sur' ? '? ' : ''}${esc(lst[i].n)}${p ? `<span class="sr"> (${t.toLowerCase()})</span>` : ''}</div>`; };
  const zone = (t, cls) => {
    const L = lst.map((x, i) => i).filter(i => aff[i] === t), ok = L.length >= 4 && L.length <= 6, pi = passeurDe(L);
    return `<div class="zone ${cls}" data-t="${t}"><div class="zl"><span>${NOM(t)}</span><b class="${ok ? 'ok' : 'warn'}">${L.length}</b></div>${ENV === 'preprod' ? `<div class="zsc" data-sc="${t}"></div>` : ''}<div class="zc">${L.map(i => chip(i, i === pi ? 1 : pi >= 0 && role(i) === role(pi) ? 2 : 0)).join('')}</div></div>`;
  };
  function plateau(){
    let h = '';
    for(let k = 0; k < C; k++) h += `<div class="court"><div class="ch">Terrain ${k + 1}</div><div class="cb">${zone(2 * k, 'g')}<div class="net" title="Filet"></div>${zone(2 * k + 1, 'd')}</div></div>`;
    if(Object.keys(rp).length) h += '<p class="leg mut"><i aria-hidden="true"></i>Passeur<i aria-hidden="true" style="background:#ffd3b0;margin-left:10px"></i>Passeur de même niveau, non tiré au sort</p>';
    const libres = lst.map((x, i) => i).filter(i => !placé(i));
    const hauts = libres.filter(i => lst[i].k === 'present' || lst[i].k === 'pas_sur'), bas = libres.filter(i => !hauts.includes(i));
    h += `<div class="apl"><h3 class="sech">À placer</h3><button id="vid" aria-label="Tout remettre à placer" title="Tout remettre à placer" ${libres.length === lst.length ? 'disabled' : ''}>${ICO.raz}</button></div><div class="zone pool" data-t="-1"><div class="zc row">${hauts.map(i => chip(i)).join('') || '<span class="mut">Tout le monde est placé.</span>'}</div></div>`;
    if(bas.length) h += `<details class="autres"><summary>Autres joueurs (${bas.length})</summary><div class="zone pool" data-t="-1"><div class="zc row">${bas.map(i => chip(i)).join('')}</div></div></details>`;
    return h;
  }
  function majPlat(){
    const nonPl = lst.filter((x, i) => x.k === 'present' && !placé(i)).length, moy = certains / (2 * C);
    const conseil = !certains ? '' : moy < 4 ? ` Peu de joueurs pour ${C} terrain${C > 1 ? 's' : ''} (environ ${moy.toFixed(1)} par équipe).` : moy > 6 ? ` Beaucoup de joueurs pour ${C} terrain${C > 1 ? 's' : ''} (environ ${moy.toFixed(1)} par équipe).` : '';
    $('#hint').innerHTML = `<span class="pill">${certains} présent${certains > 1 ? 's' : ''}</span><span class="pill">${surs} pas sûr${surs > 1 ? 's' : ''}</span><span class="pill ${nonPl ? 'w' : ''}">${nonPl} à placer</span>${conseil ? `<span class="pill w">${conseil.trim()}</span>` : ''}`;
    $('#inf').hidden = !avert.length; $('#infn').textContent = avert.length;
    $('#pop').innerHTML = avert.map(a => `<p>${esc(a)}</p>`).join(''); if(!avert.length) $('#pop').hidden = true;
    $('#plateau').innerHTML = plateau();
    majPub();
    if(ENV === 'preprod') majScores();
  }
  // Score des équipes (outil de test, preprod seulement, v28) : le serveur ne renvoie que la somme des niveaux par équipe.
  async function majScores(){
    const eq = calc(), cle = JSON.stringify(eq), nb = x => x.toLocaleString('fr-FR', {maximumFractionDigits: 1});
    const ecrire = f => document.querySelectorAll('#plateau .zsc').forEach(z => { const L = eq[+z.dataset.sc]; z.textContent = L.length ? f(+z.dataset.sc, L.length) : 'Score 0'; });
    ecrire(() => 'Score …');
    let r = null;
    try{ r = await rpc('admin_scores_equipes', {p_code: code, p_equipes: eq}); }catch(e){}
    if(JSON.stringify(calc()) !== cle) return;   // un joueur a bougé entre-temps : un autre calcul est parti
    ecrire((t, n) => r ? `Score ${nb(r[t])} · moy. ${nb(r[t] / n)}` : 'Score indisponible');
  }
  function aleatoire(){
    // Place les joueurs non placés, un par un, dans l'équipe la moins remplie (au hasard en cas d'égalité) :
    // l'écart entre deux équipes ne dépasse jamais 1 joueur.
    const cand0 = lst.map((x, i) => i).filter(i => !placé(i) && (lst[i].k === 'present' || (inclSurs && lst[i].k === 'pas_sur')));
    if(!cand0.length){ toast('Personne à placer.'); return; }
    // terrains selon la taille des équipes (4, puis 3, 5, 6), sans retirer ceux où des joueurs sont déjà placés
    C = Cmax;
    const deja = lst.map((x, i) => i).filter(placé);
    const tFixes = Math.max(0, ...deja.map(i => Math.floor(aff[i] / 2) + 1));
    C = choisirTerrains(deja.length + cand0.length, Cmax, tFixes);
    const cnt = Array(2 * C).fill(0);
    lst.forEach((x, i) => { if(placé(i)) cnt[aff[i]]++; });
    const cand = cand0;
    for(let k = cand.length - 1; k > 0; k--){ const j = Math.floor(Math.random() * (k + 1)); [cand[k], cand[j]] = [cand[j], cand[k]]; }
    cand.forEach(i => {
      const m = Math.min(...cnt), ts = cnt.map((c, t) => c === m ? t : -1).filter(t => t >= 0);
      const t = ts[Math.floor(Math.random() * ts.length)]; aff[i] = t; cnt[t]++;
    });
    selI = -1; majPlat(); toast(`${cand.length} joueur${cand.length > 1 ? 's' : ''} placé${cand.length > 1 ? 's' : ''}`);
  }
  async function generer(){
    // Le serveur applique les niveaux (confidentiels) : on garde les joueurs déjà placés et on reçoit des noms.
    const fixes = {}; if(garder) lst.forEach((x, i) => { if(placé(i)) fixes[x.n] = aff[i]; });
    const b = $('#rnd'); b.disabled = true;
    try{
      const r = await edge({action: 'brouillon', code, seance: s.id, mode, terrains: Cmax, fixes, inclurePasSur: inclSurs});
      if(!b.isConnected) return;   // écran quitté entre-temps
      if(r.terrains) C = r.terrains;   // le moteur choisit le nombre de terrains
      lst.forEach((x, i) => { if(!(x.n in fixes)){ const t = r.equipes.findIndex(L => L.includes(x.n)); aff[i] = t; } });
      avert = r.avertissements || []; selI = -1; majPlat(); $('#pop').hidden = !avert.length;
      toast('Proposition générée : ajuste, puis publie');
    } finally { b.disabled = false; }
  }
  // Publie (ou efface) à son tour dans la file des envois ; la base supprime le brouillon en même temps
  const sauver = p_compo => { const r = eb.p.then(() => rpc('admin_sauver_equipes', {p_code: code, p_seance: s.id, p_compo})); eb.p = r.then(() => { eb.v = 0; return false; }, () => false); return r; };
  const zoneSous = (x, y) => { const el = document.elementFromPoint(x, y); return el && el.closest('.zone:not(.st)'); };
  const surligner = z => { document.querySelectorAll('.zone.over').forEach(e => e.classList.remove('over')); if(z) z.classList.add('over'); };
  const finDrag = () => { if(drag && drag.ghost) drag.ghost.remove(); surligner(null); drag = null; };
  function rendre(){
    aff.forEach((v, i) => { if(v >= 2 * C) aff[i] = -1; });
    $('#app').innerHTML = seanceTete(s, 'eq', d) + `
      ${ENV === 'preprod' ? `<div style="margin-bottom:12px">${acc('rm', 'Remplir la séance', 'test', `<p class="mut" style="margin:0">Outil de test (preprod) : tire au hasard les joueurs présents et remplace les présents actuels.</p>
        <div class="sel"><select id="rnb" aria-label="Nombre de joueurs présents">${Array.from({length: 32}, (_, i) => `<option value="${i + 1}" ${i + 1 === nbRemplir ? 'selected' : ''}>${i + 1} joueur${i ? 's' : ''}</option>`).join('')}</select><button class="prim" id="b4">Remplir la séance</button></div>`, false)}</div>` : ''}
      ${libre ? '<div class="box"><b>Équipes libres</b><p class="mut sm" style="margin-top:2px">Les joueurs « Présent » forment leurs équipes par invitations jusqu’au début de la séance ; à l’heure du début, elles sont complétées et publiées automatiquement. Publier ici avant arrête les équipes libres (les équipes en formation sont perdues).</p></div>'
        : s.auto && !compo ? `<div class="box"><b>Génération automatique à ${hh(s.debut)}</b><p class="mut sm" style="margin-top:2px">Si tu publies des équipes avant, elles sont gardées. Se règle dans Infos.</p></div>` : ''}
      <div class="box">
        <div class="cfg">
          <label class="fld">Terrains (max)<select id="nt">${[1, 2, 3].map(n => `<option value="${n}" ${n === Cmax ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
          <label class="fld">Mode<select id="md">${[['equilibre','Équilibré'], ['competition','Compétition'], ['aleatoire','Aléatoire']].map(([k, l]) => `<option value="${k}" ${k === mode ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
        </div>
        <label class="ck" style="margin-top:12px"><input type="checkbox" id="ps" ${inclSurs ? 'checked' : ''}>Inclure les pas sûr(e)</label>
        <label class="ck"><input type="checkbox" id="kp" ${garder ? 'checked' : ''}>Garder les joueurs déjà placés</label>
        <div class="acts"><button class="prim ic grow" style="justify-content:center;min-height:44px" id="rnd">${ICO.dice}Générer les équipes</button>
          <button class="prim sec" id="inf" hidden aria-label="Messages du générateur">⚠ <span id="infn"></span></button></div>
        <div class="pop" id="pop" hidden></div>
        <p class="mut sm">Équipes de 4 en priorité, sinon 3, 5 puis 6, sans dépasser le nombre de terrains choisi.</p>
      </div>
      <div class="stat" id="hint"></div>
      <p class="mut sm" style="margin:0 0 10px">Fais glisser un joueur dans une moitié de terrain, ou touche-le puis touche la moitié voulue. Pour le retirer, dépose-le dans « À placer ».</p>
      <div id="plateau"></div>
      <div class="acts"><button class="prim sec" id="cl" hidden>Effacer les équipes publiées</button></div>
      <div class="pubb"><p id="bre" role="status" hidden>Brouillon pas encore enregistré : vérifie ta connexion</p><div><button id="aba" hidden>Abandonner</button><button id="sv"></button></div></div>`;
    lierTete(s); lierAcc($('#app'));
    if($('#b4')) $('#b4').onclick = () => run(async () => {
      const b = $('#b4'); nbRemplir = +$('#rnb').value; b.disabled = true;
      try{ await rpc('admin_remplir_seance', {p_code: code, p_seance: s.id, p_nb: nbRemplir}); } finally { b.disabled = false; }
      if(!b.isConnected) return;   // écran quitté entre-temps
      toast(`Séance remplie : ${nbRemplir} joueur${nbRemplir > 1 ? 's' : ''} au hasard`); await adminEquipes(s, {Cmax, mode, inclSurs});
    });
    $('#nt').onchange = e => { C = Cmax = +e.target.value; rendre(); };
    $('#sv').onclick = () => run(async () => { const sig = signature(), b = $('#sv'); b.disabled = true;
      if(libre && !confirm('Publier ces équipes arrête les équipes libres : les équipes en formation des joueurs seront perdues. Continuer ?')){ majPub(); return; }
      const p_compo = {terrains: C, equipes: calc()};
      if(await envoyerEq(s.id)) return;   // brouillon modifié ailleurs : on le relit au lieu de publier une version dépassée
      try{ await sauver(p_compo); publie = sig; noter(); toast('Équipes publiées : les joueurs les voient sur la séance'); }
      finally{ if(b.isConnected) majPub(); } });
    $('#aba').onclick = () => { if(confirm(publie ? 'Abandonner le brouillon et revenir aux équipes publiées ?' : 'Abandonner le brouillon ? Les équipes préparées seront perdues.')) run(async () => {
      garderEq(s.id, null); if(await envoyerEq(s.id)) return;
      if(eb.c !== undefined) throw new Error('Brouillon pas encore supprimé : vérifie ta connexion');
      toast('Brouillon abandonné'); await adminEquipes(s); }); };
    $('#cl').onclick = () => { if(confirm('Effacer les équipes de cette séance ? Les joueurs ne les verront plus.' + (contenu() ? ' Ton brouillon sera effacé aussi.' : ''))) run(async () => { await sauver(null); clearTimeout(eb.t); eb.c = undefined; toast('Équipes effacées'); await adminEquipes(s); }); };
    $('#ps').onchange = e => { inclSurs = e.target.checked; noter(); };
    $('#md').onchange = e => { mode = e.target.value; noter(); };
    $('#inf').onclick = () => { $('#pop').hidden = !$('#pop').hidden; };
    $('#kp').onchange = e => { garder = e.target.checked; noter(); };
    $('#rnd').onclick = () => {
      if(mode === 'aleatoire'){ avert = []; if(!garder) aff.fill(-1); aleatoire(); } else run(generer);
    };
    const pl = $('#plateau');
    pl.onpointerdown = e => {
      const c = e.target.closest('.chip'); if(!c) return;
      drag = {i: +c.dataset.i, x: e.clientX, y: e.clientY, moved: false, el: c, ghost: null, pid: e.pointerId};
      try{ c.setPointerCapture(e.pointerId); }catch(err){}
    };
    pl.onpointermove = e => {
      if(!drag || e.pointerId !== drag.pid) return;
      if(!drag.moved){
        if(Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 8) return;
        drag.moved = true; drag.ghost = drag.el.cloneNode(true); drag.ghost.classList.add('ghost'); document.body.appendChild(drag.ghost); drag.el.classList.add('dragging');
      }
      drag.ghost.style.left = e.clientX + 'px'; drag.ghost.style.top = e.clientY + 'px';
      surligner(zoneSous(e.clientX, e.clientY));
    };
    pl.onpointerup = e => {
      if(!drag || e.pointerId !== drag.pid) return;
      const d = drag, z = d.moved ? zoneSous(e.clientX, e.clientY) : null;
      finDrag();
      if(d.moved){ if(z){ aff[d.i] = +z.dataset.t; selI = -1; } else { d.el.classList.remove('dragging'); return; } }
      else selI = selI === d.i ? -1 : d.i;   // simple tap : (dés)sélection
      majPlat();
    };
    pl.onpointercancel = () => { if(drag){ drag.el.classList.remove('dragging'); finDrag(); } };
    pl.onclick = e => {
      if(e.target.closest('#vid')){ aff.fill(-1); selI = -1; majPlat(); return; }   // touche sur une moitié de terrain alors qu'un joueur est sélectionné
      if(e.target.closest('.chip') || selI < 0) return;
      const z = e.target.closest('.zone'); if(!z) return;
      aff[selI] = +z.dataset.t; selI = -1; majPlat();
    };
    majPlat();
  }
  rendre();
  if(repris || (br && !contenu() && publie)) dernier = '';   // présents retirés au hasard, ou brouillon identique aux équipes publiées : il n'a plus lieu d'être
  else dernier = JSON.stringify(contenu());
  if(dernier === '') noter(); else if(eb.c !== undefined) eb.maj('erreur');
  if(perdus.length) toast(`Plus disponible${perdus.length > 1 ? 's' : ''} : ${perdus.join(', ')}`);
}
// Inscrits : invités à valider, filtres avec les nombres, puis une ligne par joueur ou invité (retoucher la réponse l'enlève)
const FILTRES = [['tous', 'Tous'], ['present', 'Présents'], ['pas_sur', 'Pas sûrs'], ['match', 'Match'], ['absent', 'Absents'], ['', 'Sans réponse']];
async function adminPresents(s, garde = null){
  const ici = etape();
  let d;
  try{ d = await rpc('admin_detail', {p_code: code, p_seance: s.id}); }
  catch(e){ toast(e.message); return; }
  if(!ici()) return;
  let filtre = garde ? garde.filtre : 'present', q = garde ? garde.q : '', vus = null;
  const St = [['present', 'Présent', '✓'], ['pas_sur', 'Pas sûr(e)', '?'], ['absent', 'Absent(e)', '✕']];
  if(s.equipes_match.length || d.joueurs.some(j => j.statut === 'match')) St.push(['match', 'Match', 'M']);
  const att = d.invites.filter(i => i.statut === 'attente').length;
  $('#app').innerHTML = seanceTete(s, 'pres', d) + `
    ${att ? `<div class="box att">${d.invites.filter(i => i.statut === 'attente').map(i => `<div class="itm"><b>${esc(i.prenom)}</b> <span class="mut">invité(e) par ${esc(i.demandeur)}</span>
      <div class="duo"><button class="prim oui" data-i="${i.id}" data-v="accepte">Accepter</button><button class="prim sec" data-i="${i.id}" data-v="refuse">Refuser</button></div></div>`).join('')}</div>` : ''}
    <div class="sai"><input id="rj" type="search" placeholder="Chercher un joueur" autocomplete="off" aria-label="Chercher un joueur" value="${esc(q)}"><button class="prim sec" id="pi" aria-expanded="false">+ Invité(e)</button></div>
    <div class="sai" id="fi" hidden><input id="ninv" maxlength="40" placeholder="Prénom de l’invité(e)" aria-label="Prénom de l’invité(e)"><button class="prim" id="b3">Ajouter</button></div>
    <div class="fil" id="fil" role="group" aria-label="Filtrer"></div>
    <div class="box rep" id="rep"></div>`;
  // invités acceptés parmi les présents ; refusés seulement dans « Tous »
  const lignes = [...d.joueurs, ...d.invites.filter(i => i.statut !== 'attente').map(i => ({id: i.id, prenom: i.prenom, statut: i.statut === 'accepte' ? 'present' : 'refuse', par: i.demandeur}))]
    .sort((a, b) => a.prenom.localeCompare(b.prenom, 'fr'));
  const de = k => lignes.filter(j => k === 'tous' || (j.statut || '') === k);
  const choisirVus = () => { vus = new Set(de(filtre).filter(j => { const x = q.trim().toLowerCase(), p = (joueurs.find(y => y.id === j.id) || {}).pseudo || ''; return (j.prenom + ' ' + p).toLowerCase().includes(x); }).map(j => j.id)); };   // figé jusqu'au prochain filtre : une ligne ne disparaît pas sous le doigt
  function draw(){
    const n = nbPresents(d); $('#npr').textContent = `${n} présent${n > 1 ? 's' : ''}`;
    $('#fil').innerHTML = FILTRES.filter(([k]) => k !== 'match' || St.length > 3).map(([k, l]) => `<button data-f="${k}" class="${k === filtre ? 'on' : ''}" aria-pressed="${k === filtre}">${l} ${de(k).length}</button>`).join('');
    const L = lignes.filter(j => vus.has(j.id));
    $('#rep').innerHTML = L.map(j => j.par ? `<div class="rl"><b>${esc(j.prenom)} <small class="mut">invité(e) par ${esc(j.par)}${j.statut === 'present' ? '' : ', refusé(e)'}</small></b>${j.statut === 'present' ? `<button data-i="${j.id}" data-v="refuse">Refuser</button>` : `<button data-i="${j.id}" data-v="accepte">Accepter</button>`}</div>` : `<div class="rl"><b>${esc(j.prenom)}</b>${St.map(([k, l, c]) => `<button class="${k} ${j.statut === k ? 'on' : ''}" data-j="${j.id}" data-k="${k}" aria-pressed="${j.statut === k}" aria-label="${esc(j.prenom)} : ${l}" title="${l}">${k === 'present' ? '<span class="lg">Présent</span><span class="ct">✓</span>' : c}</button>`).join('')}</div>`).join('') || '<p class="mut">Personne ici.</p>';
  }
  choisirVus(); draw(); lierTete(s);
  $('#rj').oninput = e => { q = e.target.value; if(q.trim()) filtre = 'tous'; choisirVus(); draw(); };   // la recherche porte sur tout le monde
  $('#fil').onclick = e => { const b = e.target.closest('[data-f]'); if(!b) return; const x = $('#fil').scrollLeft; filtre = b.dataset.f; choisirVus(); draw(); $('#fil').scrollLeft = x; };
  $('#rep').onclick = e => {
    const b = e.target.closest('[data-k]'); if(!b) return;
    const j = d.joueurs.find(x => x.id === b.dataset.j), avant = j.statut, st = avant === b.dataset.k ? '' : b.dataset.k;
    if(j.envoi) return;   // réponse précédente encore en route
    j.envoi = true; j.statut = st || null; const x = $('#fil').scrollLeft; draw(); $('#fil').scrollLeft = x;
    run(async () => {
      try{ await rpc('admin_set_reponse', {p_code: code, p_seance: s.id, p_joueur: j.id, p_statut: st}); }
      catch(err){ j.statut = avant; if(ici()) draw(); throw err; }
      finally{ j.envoi = false; }
    });
  };
  const relire = () => adminPresents(s, {filtre, q});
  $('#app').querySelectorAll('.box.att, #rep').forEach(z => z.addEventListener('click', e => { const b = e.target.closest('[data-i]'); if(b) run(async () => {
    const inv = d.invites.find(i => i.id === b.dataset.i); b.disabled = true;
    try{ await rpc('admin_decider_invite', {p_code: code, p_invite: b.dataset.i, p_statut: b.dataset.v}); } finally{ b.disabled = false; }
    if(inv.statut === 'attente' && s.date >= ajd() && !s.annulee){ nbInv = Math.max(0, nbInv - 1); dessinerRub(); }
    toast(b.dataset.v === 'accepte' ? 'Invité(e) accepté(e)' : 'Invité(e) refusé(e)'); if(ici()) await relire();
  }); }));
  $('#pi').onclick = () => { const f = $('#fi'); f.hidden = !f.hidden; $('#pi').setAttribute('aria-expanded', !f.hidden); if(!f.hidden) $('#ninv').focus(); };
  $('#b3').onclick = () => run(async () => {
    const p = $('#ninv').value.trim(); if(!p) throw new Error('Entre le prénom de l’invité(e).');
    const nico = joueurs.find(j => j.prenom === 'Nico');   // Nico est le demandeur de l'invité
    if(!nico) throw new Error('Joueur « Nico » introuvable.');
    await rpc('admin_ajouter_invite', {p_code: code, p_seance: s.id, p_demandeur: nico.id, p_prenom: p}); toast('Invité(e) ajouté(e) aux présents'); filtre = 'present'; q = ''; if(ici()) await relire();
  });
}
// Infos : message, horaires, apéro, annulation (les matchs viennent du calendrier, v33) ; s.brInfos garde la saisie si on passe à une autre partie avant d'enregistrer
async function adminInfos(s){
  const ici = etape();
  let d, cm, au;
  try{ [d, cm, au] = await Promise.all([rpc('admin_detail', {p_code: code, p_seance: s.id}), rpc('equipes_du_jour'), rpc('admin_seances_auto', {p_code: code})]); }
  catch(e){ toast(e.message); return; }
  if(!ici()) return;
  const compo = cm[s.id] || null, reglEq = s.date >= ajd() && !s.annulee; s.auto = au.includes(s.id);
  const enBase = {note: s.note || '', apero: s.apero, debut: s.debut.slice(0, 5), fin: s.fin.slice(0, 5), libre: !!(compo && compo.libre), auto: s.auto};
  const v = s.brInfos || enBase;
  const sw = (id, l, on, sous = '') => `<label class="sw"><span>${l}${sous}</span><input type="checkbox" role="switch" id="${id}" ${on ? 'checked' : ''}></label>`;
  $('#app').innerHTML = seanceTete(s, 'inf', d) + `
    ${s.equipes_match.length ? `<div class="gr mt mj"><div class="gi" aria-hidden="true"><b>M</b></div><div><small class="gt">Match ce jour-là</small>
      ${matchsDu(s).map(x => `<p><b>${domExt(x)}</b>${x.M.map(m => `<span>${hh(m.heure)}, contre ${esc(advDe(m).nom)}</span>`).join('')}</p>`).join('')}</div></div>` : ''}
    <div class="box"><label for="note"><b>Message aux joueurs</b></label><input id="note" placeholder="Facultatif" value="${esc(v.note)}" style="width:100%;margin:6px 0 8px">
      <div class="cfg"><label class="fld">Début<input type="time" id="hd" value="${v.debut}" required></label><label class="fld">Fin<input type="time" id="hf" value="${v.fin}" required></label></div>
      ${sw('apero', 'Apéro après la séance', v.apero)}</div>
    ${reglEq ? `<div class="box"><b>Équipes</b>
      ${sw('libre', 'Équipes libres', v.libre, '<small>Les joueurs forment leurs équipes par invitations ; au début de la séance, elles sont complétées et publiées.</small>')}
      ${sw('auto', 'Générer au début de la séance', v.auto, '<small id="autx"></small>')}</div>` : ''}
    <button class="prim sec" id="ann" style="width:100%;min-height:48px;${s.annulee ? '' : 'color:var(--ko)'}">${s.annulee ? 'Rétablir la séance' : 'Annuler la séance'}</button>
    <div class="pubb"><button id="sav"></button></div>`;
  const A = $('#app'), lire = () => ({note: $('#note').value, apero: $('#apero').checked, debut: $('#hd').value, fin: $('#hf').value, libre: reglEq ? $('#libre').checked : enBase.libre, auto: reglEq ? $('#auto').checked : enBase.auto});
  const cle = x => JSON.stringify([x.note.trim(), !!x.apero, x.debut, x.fin, x.libre, x.auto]);
  const maj = () => { const x = lire(), ch = cle(x) !== cle(enBase);
    if(reglEq){
      $('#auto').closest('.sw').classList.toggle('off', x.libre);
      $('#autx').textContent = x.libre ? 'Avec les équipes libres, la génération du début est automatique.' : compo && !enBase.libre ? 'Sans effet : des équipes sont déjà publiées.'
        : `${x.debut ? `À ${hh(x.debut)}, en` : 'En'} mode équilibré, publiées aussitôt. Il faut au moins 6 présents.`;
    }
    s.brInfos = ch ? x : null; $('#sav').disabled = !ch; $('#sav').textContent = ch ? 'Enregistrer' : 'Tout est enregistré'; };
  const sauver = annulee => run(async () => {
    const x = lire();
    if(compo && !enBase.libre && x.libre && !confirm('Des équipes sont déjà publiées : passer en équipes libres les efface. Continuer ?')) return;
    if(compo && enBase.libre && !x.libre && !confirm('Arrêter les équipes libres efface les équipes en formation. Continuer ?')) return;
    if(!x.debut || !x.fin) throw new Error('Indique l’heure de début et de fin.');
    if(x.fin <= x.debut) throw new Error('L’heure de fin doit être après l’heure de début.');
    await rpc('admin_maj_seance', {p_code: code, p_seance: s.id, p_annulee: annulee, p_note: x.note, p_apero: x.apero, p_debut: x.debut, p_fin: x.fin,
      p_libre: x.libre === enBase.libre ? null : x.libre, p_auto: x.auto === enBase.auto ? null : x.auto});
    toast(annulee !== s.annulee ? (annulee ? 'Séance annulée' : 'Séance rétablie') : 'Enregistré');
    Object.assign(s, {annulee, note: x.note.trim(), apero: x.apero, debut: x.debut, fin: x.fin, auto: x.auto, brInfos: null}); if(ici()) await adminInfos(s);
  });
  maj(); lierTete(s);
  A.querySelectorAll('.box input').forEach(i => i.oninput = maj);
  $('#sav').onclick = () => sauver(s.annulee);
  $('#ann').onclick = () => { if(s.annulee || confirm('Annuler cette séance ? Les joueurs la verront annulée.')) sauver(!s.annulee); };
}

// ---------- Rubrique Joueurs : niveaux à valider, affinités, assiduité, une fiche par joueur ----------
async function adminJoueurs(garde = null){
  const ici = etape();
  let N, As, L, Af, S;
  try{ [N, As, L, Af, S] = await Promise.all([rpc('admin_niveaux_declares', {p_code: code}), rpc('admin_assiduite', {p_code: code}), rpc('admin_liens', {p_code: code}),
    rpc('admin_affinites', {p_code: code}), rpc('admin_souhaits', {p_code: code}).catch(() => [])]); }
  catch(e){ toast(e.message); return; }
  if(!ici()) return;
  nbNiv = N.length; dessinerRub();
  const lib = v => v ? `${v}, ${NIVEAUX[v - 1][1]}` : 'aucun';
  let ouvert = garde && garde.ouvert || null, q = garde && garde.q || '';
  $('#app').innerHTML = `<div class="at"><h2>Joueurs</h2></div>
    ${N.length ? `<div class="box att"><b>Niveau${N.length > 1 ? 'x' : ''} à valider</b>
      <p class="mut sm" style="margin:2px 0 8px">« Garder » laisse le niveau actuel. Dans les deux cas, le joueur verra le niveau retenu.</p>
      ${N.map(x => `<div class="itm"><b>${esc(x.prenom)}</b> <span class="mut">déclare ${lib(x.declare)} (actuel : ${lib(x.actuel)})</span>
        <div class="duo"><button class="prim" data-nv="${x.id}" data-ok="1">Valider</button><button class="prim sec" data-nv="${x.id}" data-ok="0">Garder</button></div></div>`).join('')}</div>` : ''}
    <div class="duo" style="margin:0 0 12px"><button class="prim sec" id="af">Affinités</button><button class="prim sec" id="st">Assiduité</button></div>
    <div id="aal"></div>
    <div class="sai"><input id="rj" type="search" placeholder="Chercher un joueur" autocomplete="off" aria-label="Chercher un joueur" value="${esc(q)}"></div>
    <div class="box nu" id="lj"></div>`;
  const alertes = alertesAffinites(Af, S, joueurs.length);
  $('#aal').innerHTML = alertesHtml(alertes);
  $('#af').onclick = () => { adminAffinites(); window.scrollTo(0, 0); };
  $('#st').onclick = () => { adminStats(); window.scrollTo(0, 0); };
  $('#app').querySelectorAll('[data-nv]').forEach(b => b.onclick = () => run(async () => {
    await rpc('admin_decider_niveau', {p_code: code, p_joueur: b.dataset.nv, p_valider: b.dataset.ok === '1'});
    toast(b.dataset.ok === '1' ? 'Niveau mis à jour' : 'Niveau actuel conservé'); if(ici()) await adminJoueurs({ouvert, q});
  }));
  const pres = new Map(As.joueurs.map(x => [x.prenom, x]));
  // une ligne par type d'affinité, comme « Qui vient ? » : icône et nombre à gauche, noms à droite
  const lg = (cl, ico, titre, L) => L.length ? `<div class="gr ${cl}"><div class="gi" aria-hidden="true"><b>${ico}</b><small>${L.length}</small></div><div><small class="gt">${titre}</small><ul>${L.map(n => { const x = parPrenom(n); return `<li>${x ? avatarSvg(x.avatar, 26, n[0].toUpperCase()) : ''}${esc(n)}</li>`; }).join('')}</ul></div></div>` : '';
  const fiche = j => {
    const a = pres.get(j.prenom), l = L.find(x => x.id === j.id);
    const paires = Af.filter(x => x.id_a === j.id || x.id_b === j.id).map(x => [x.poids, x.id_a === j.id ? x.b : x.a]);
    const vers = p => S.filter(x => x.de === j.prenom && x.poids === p).map(x => x.pour), recus = p => S.filter(x => x.pour === j.prenom && x.poids === p).map(x => x.de);
    const de = p => paires.filter(x => x[0] === p).map(x => x[1]);
    const aff = lg('ok', '👍', 'Bien ensemble (admins)', de(1)) + lg('ps', '⚠️', 'À éviter (admins)', de(-1)) + lg('ko', '⛔', 'Jamais ensemble (admins)', de(-2))
      + lg('ok', '💚', 'S’apprécient tous les deux', vers(1).filter(n => recus(1).includes(n)))
      + lg('ko', '🙅', 'Préfère éviter', vers(-1)) + lg('ko', '🚫', 'Évité(e) par', recus(-1));
    const al = alertes.filter(a => a.ids.includes(j.id));
    return `<div class="jd">${j.pseudo ? `<p>Pseudo : ${esc(j.pseudo)}</p>` : ''}
      ${a && As.total ? `<p>Présences : ${a.present} sur ${As.total} (${a.absent} absence${a.absent > 1 ? 's' : ''}, ${a.sans_reponse} sans réponse)</p>` : ''}
      ${al.length ? `<div class="afal"><ul style="margin:0">${al.map(a => `<li class="${a.r ? 'r' : 'o'}">${a.t}</li>`).join('')}</ul></div>` : ''}
      ${aff ? `<div class="grp">${aff}</div>` : '<p class="mut">Aucune affinité renseignée.</p>'}
      ${l ? `<p class="mut">Lien personnel : ${l.appareils ? `ouvert sur ${l.appareils} appareil${l.appareils > 1 ? 's' : ''}` : 'pas encore ouvert'}</p><div class="acts"><button class="prim sec" data-m="${j.id}">Copier son message</button><button class="prim sec" data-l="${j.id}">Copier son lien</button></div>` : ''}</div>`;
  };
  function draw(){
    const x = q.trim().toLowerCase();
    $('#lj').innerHTML = joueurs.filter(j => (j.prenom + ' ' + (j.pseudo || '')).toLowerCase().includes(x)).map(j => { const a = pres.get(j.prenom), o = ouvert === j.id;
      return `<div class="jf"><button class="jl" data-o="${j.id}" aria-expanded="${o}">${avatarSvg(j.avatar, 34, j.prenom[0].toUpperCase())}<b>${esc(j.prenom)}${alertes.some(a => a.ids.includes(j.id)) ? ' <span title="Affinités à surveiller">⚠️</span>' : ''}</b>${a && As.total ? `<span class="mut" title="Présences">${a.present}/${As.total}</span>` : ''}${ICO.next}</button>${o ? fiche(j) : ''}</div>`; }).join('') || '<p class="mut">Aucun résultat.</p>';
  }
  draw();
  $('#rj').oninput = e => { q = e.target.value; draw(); };
  $('#lj').onclick = e => {
    const b = e.target.closest('button'); if(!b) return;
    if(b.dataset.o){ ouvert = ouvert === b.dataset.o ? null : b.dataset.o; draw(); return; }
    const l = L.find(x => x.id === (b.dataset.m || b.dataset.l));
    run(async () => { await copier(b.dataset.m ? msgPerso(l) : lienPerso(l.token)); toast(b.dataset.m ? `Message de ${l.prenom} copié` : `Lien de ${l.prenom} copié`); });
  };
}
// ---------- Rubrique Réglages ----------
function adminReglages(){
  etape();
  const li = (id, t, x) => `<button class="rg" id="${id}"><span><b>${t}</b><small>${x}</small></span>${ICO.next}</button>`;
  $('#app').innerHTML = `<div class="at"><h2>Réglages</h2></div>
    <div class="box nu">${li('lp', 'Liens personnels', 'Copier, envoyer ou renouveler un lien')}${li('cs', 'Créer les séances', 'Mardis et jeudis entre deux dates')}</div>
    ${$('#incb') ? `<h3 class="sech">Outils de test (preprod)</h3><div class="box nu">${li('inc', 'Incarner un joueur', 'Voir le site à sa place')}</div>` : ''}`;
  $('#lp').onclick = () => { adminLiens(); window.scrollTo(0, 0); };
  $('#cs').onclick = () => { creerOuvert = true; allerAdmin('seances'); };
  if($('#inc')) $('#inc').onclick = pageIncarner;
}
async function adminStats(){
  const ici = etape();
  let d;
  try{ d = await rpc('admin_assiduite', {p_code: code}); }
  catch(e){ toast(e.message); return; }
  if(!ici()) return;
  const COL = [['prenom', 'Joueur'], ['present', '✓', 'ok'], ['pas_sur', '?', 'ps'], ['absent', '✕', 'ko'], ['sans_reponse', '—', 'no']];   // « Match » compte comme présent (v13)
  const pst = ([k, c, cl]) => cl ? `<span class="pst ${cl}" aria-hidden="true">${c}</span>` : c;   // pastille de couleur, comme « Qui vient ? »
  const LEG = {present: 'Présent (match compris)', pas_sur: 'Pas sûr(e)', absent: 'Absent', sans_reponse: 'Pas répondu'};
  let tri = 'present', sens = -1;
  function afficher(){
    const L = d.joueurs.slice().sort((a, b) => (tri === 'prenom' ? a.prenom.localeCompare(b.prenom, 'fr') : a[tri] - b[tri]) * sens || a.prenom.localeCompare(b.prenom, 'fr'));
    $('#app').innerHTML = bar('Assiduité') + `<div class="box">
      <p class="mut" style="margin-top:0">Réponses d’inscription sur les ${d.total} séance${d.total > 1 ? 's' : ''} passée${d.total > 1 ? 's' : ''} (hors annulées). Touche une colonne pour trier.</p>
      <p class="mut sm" style="margin:0 0 8px">${COL.slice(1).map(x => `${pst(x)} ${LEG[x[0]]}`).join(' · ')}</p>
      <table class="stt"><tr>${COL.map(x => { const k = x[0]; return `<th${tri === k ? ` aria-sort="${sens < 0 ? 'descending' : 'ascending'}"` : ''}><button class="srt ${tri === k ? 'on' : ''}" data-s="${k}" aria-label="Trier par ${k === 'prenom' ? 'joueur' : LEG[k]}">${pst(x)}<span class="fl" aria-hidden="true">${tri === k ? (sens < 0 ? '▼' : '▲') : ''}</span></button></th>`; }).join('')}</tr>
      ${L.map(j => `<tr><td>${esc(j.prenom)}</td>${COL.slice(1).map(([k]) => `<td>${j[k]}</td>`).join('')}</tr>`).join('')}</table></div>`;
    $('#ret').onclick = () => { adminJoueurs(); window.scrollTo(0, 0); };
    $('#app').querySelectorAll('[data-s]').forEach(b => b.onclick = () => {
      const k = b.dataset.s; if(tri === k) sens = -sens; else { tri = k; sens = k === 'prenom' ? 1 : -1; }
      afficher();
    });
  }
  afficher();
}

// Liens personnels (mode Nico) : à envoyer à chacun en message privé, jamais dans le groupe
const lienPerso = t => `${location.origin}${location.pathname}#c=${t}`;
const codeLisible = c => c ? c.slice(0, 4) + '-' + c.slice(4) : '';
const msgPerso = j => `Salut ${j.prenom} ! Voici ton lien personnel pour le site des entraînements du volley : ${lienPerso(j.token)}\nOuvre-le une fois sur ton téléphone, il s’en souviendra. Ne le partage pas : il permet de répondre à ta place. Si on te demande un code : ${codeLisible(j.code_court)}`;
async function copier(t){
  try{ await navigator.clipboard.writeText(t); return; }catch(e){}
  const a = document.createElement('textarea'); a.value = t; a.setAttribute('readonly', ''); a.style.position = 'fixed'; a.style.opacity = '0';
  document.body.appendChild(a); a.select(); const ok = document.execCommand('copy'); a.remove();
  if(!ok) throw new Error('Copie impossible sur ce navigateur');
}
async function adminLiens(){
  const ici = etape();
  let L;
  try{ L = await rpc('admin_liens', {p_code: code}); }
  catch(e){ toast(e.message); return; }
  if(!ici()) return;
  const q0 = $('#ql') ? $('#ql').value : '';
  $('#app').innerHTML = bar('Liens personnels') + `<div class="box">
    <p class="mut" style="margin-top:0">Envoie à chaque joueur <b>son</b> message en privé (WhatsApp), jamais dans le groupe. « Renouveler » invalide l’ancien lien et déconnecte ses appareils : à faire si un lien a circulé.</p>
    <input id="ql" type="search" placeholder="Rechercher un joueur" autocomplete="off" style="width:100%" value="${esc(q0)}">
    <div id="ll"></div></div>`;
  $('#ret').onclick = () => { adminReglages(); window.scrollTo(0, 0); };
  const draw = () => {
    const q = $('#ql').value.trim().toLowerCase();
    $('#ll').innerHTML = L.filter(j => j.prenom.toLowerCase().includes(q)).map(j => `<div class="lk"><b>${esc(j.prenom)}</b>
      <span class="mut sm">${j.appareils ? `${j.appareils} appareil${j.appareils > 1 ? 's' : ''}` : 'pas encore ouvert'}</span><code>${esc(codeLisible(j.code_court))}</code>
      <span class="acts"><button class="prim" data-m="${j.id}">Copier le message</button><button class="prim sec" data-l="${j.id}">Lien</button><button class="prim sec" data-r="${j.id}">Renouveler</button></span></div>`).join('')
      || '<p class="mut">Aucun résultat.</p>';
  };
  $('#ql').oninput = draw; draw();
  const J = id => L.find(j => j.id === id);
  $('#ll').onclick = e => {
    const b = e.target.closest('button'); if(!b) return;
    if(b.dataset.m) run(async () => { await copier(msgPerso(J(b.dataset.m))); toast(`Message de ${J(b.dataset.m).prenom} copié`); });
    if(b.dataset.l) run(async () => { await copier(lienPerso(J(b.dataset.l).token)); toast('Lien copié'); });
    if(b.dataset.r){ const j = J(b.dataset.r);
      if(confirm(`Renouveler le lien de ${j.prenom} ? L’ancien lien ne marchera plus et ses appareils seront déconnectés.`))
        run(async () => { await rpc('admin_regenerer_lien', {p_code: code, p_joueur: j.id}); toast(`Nouveau lien pour ${j.prenom} : pense à le lui envoyer`); await adminLiens(); });
    }
  };
}

// Affinités entre joueurs (confidentiel, mode Nico) : pondèrent les modes Équilibré et Compétition
const AFF = [[1, '👍 Bien ensemble'], [-1, '⚠️ À éviter'], [-2, '⛔ Jamais ensemble']];
// Alertes de l'écran Affinités : elles préviennent seulement, rien n'est bloqué
const AF_ECARTE = 3, AF_ECARTE_PART = 0.15;   // joueur trop évité : par ≥ 3 joueurs ou > 15 % des actifs
const AF_TAILLE_EQUIPE = 6;                    // groupe soudé : rouge au-delà d'une équipe complète
const AF_EQUIPES_TYPE = 6, AF_EQUIPES_MIN = 2; // séance type (jeudi, 3 terrains) : il doit rester ≥ 2 équipes possibles
// L : paires des admins ; S : souhaits des joueurs ({de, pour, poids}, par prénom)
function alertesAffinites(L, S, nbActifs){
  const A = [], nom = new Map(), jamais = new Map(), parent = new Map();
  const plus = (m, k, n) => m.set(k, (m.get(k) || 0) + n), plus1 = (m, k) => plus(m, k, 1);
  for(const x of L){ nom.set(x.id_a, x.a); nom.set(x.id_b, x.b); }
  const W = S.map(x => ({id_a: (parPrenom(x.de) || {}).id, id_b: (parPrenom(x.pour) || {}).id, poids: x.poids})).filter(x => x.id_a && x.id_b);
  for(const x of W) for(const id of [x.id_a, x.id_b]) if(!nom.has(id)) nom.set(id, joueurs.find(j => j.id === id).prenom);
  const N = id => esc(nom.get(id));
  const liste = ids => ids.map(N).sort((a, b) => a.localeCompare(b, 'fr')).join(', ');
  // 1. joueur trop évité : affinités négatives des admins et « Préfère éviter » qui le visent (pas ceux qu'il a lui-même déclarés)
  const eviteurs = new Map(), eviter = (cible, par) => { if(!eviteurs.has(cible)) eviteurs.set(cible, new Set()); eviteurs.get(cible).add(par); };
  for(const x of L) if(x.poids < 0){ eviter(x.id_a, x.id_b); eviter(x.id_b, x.id_a); }
  for(const x of W) if(x.poids < 0) eviter(x.id_b, x.id_a);
  for(const [id, P] of eviteurs) if(P.size >= AF_ECARTE || P.size > AF_ECARTE_PART * nbActifs)
    A.push({r: P.size >= 2 * AF_ECARTE, ids: [id], t: `<b>${N(id)}</b> est souvent évité(e) : par ${P.size} joueurs (${liste([...P])}).`});
  // 1 bis. boucles : joueurs qui s'apprécient tous entre eux (trios « Bien ensemble » enchaînés par 2 joueurs communs), avis des joueurs compris
  const G = new Map(), paire = (a, b) => a < b ? a + '|' + b : b + '|' + a, poids = new Map(), regle = new Set(L.map(x => paire(x.id_a, x.id_b)));
  for(const x of L) poids.set(paire(x.id_a, x.id_b), x.poids);
  // même calcul que le moteur (affinites_moteur) : la paire d'un admin prime, sinon « aime » ne compte que s'il est réciproque
  const aime = new Set(W.filter(x => x.poids > 0).map(x => x.id_a + '|' + x.id_b));
  for(const x of W) if(x.poids > 0 && aime.has(x.id_b + '|' + x.id_a) && !regle.has(paire(x.id_a, x.id_b))) poids.set(paire(x.id_a, x.id_b), 1);
  for(const [k, v] of poids) if(v > 0){ const [a, b] = k.split('|'); for(const [i, j] of [[a, b], [b, a]]){ if(!G.has(i)) G.set(i, new Set()); G.get(i).add(j); } }
  let trios = [];
  for(const [a, V] of G) for(const b of V) if(a < b) for(const c of G.get(b)) if(b < c && V.has(c)) trios.push(new Set([a, b, c]));
  for(let i = 0; i < trios.length; i++) for(let j = i + 1; j < trios.length; j++)
    if([...trios[j]].filter(x => trios[i].has(x)).length >= 2){ trios[j].forEach(x => trios[i].add(x)); trios.splice(j, 1); j = i; }
  for(const B of trios) A.push({r: B.size >= 4, ids: [...B], t: `Boucle de ${B.size} joueurs (${liste([...B])}) : ils s’apprécient entre eux et risquent de toujours jouer ensemble${B.size >= 4 ? ', assez pour remplir une équipe' : ''}.`});
  // 2. groupes soudés : paires « Bien ensemble » enchaînées (composantes connexes)
  const rac = id => { while(parent.get(id) !== id) id = parent.get(id); return id; };
  for(const x of L) if(x.poids === 1){
    for(const id of [x.id_a, x.id_b]) if(!parent.has(id)) parent.set(id, id);
    parent.set(rac(x.id_a), rac(x.id_b));
  }
  const blocs = new Map();
  for(const id of parent.keys()){ const r = rac(id); if(!blocs.has(r)) blocs.set(r, []); blocs.get(r).push(id); }
  for(const B of blocs.values()){
    if(B.length >= 3 && !trios.some(T => B.every(x => T.has(x)))) A.push({r: B.length > AF_TAILLE_EQUIPE, ids: B, t: `Groupe soudé de ${B.length} joueurs (${liste(B)})${B.length > AF_TAILLE_EQUIPE ? ' : plus grand qu’une équipe, il ne peut pas tenir' : ' : ils auront tendance à toujours jouer ensemble'}.`});
    // 3. contradiction : deux joueurs du même bloc en « Jamais ensemble »
    const dans = new Set(B);
    for(const x of L) if(x.poids === -2 && dans.has(x.id_a) && dans.has(x.id_b))
      A.push({r: true, ids: [x.id_a, x.id_b], t: `Contradiction : <b>${N(x.id_a)}</b> et <b>${N(x.id_b)}</b> sont « Jamais ensemble » mais reliés par des « Bien ensemble » (${liste(B)}). Une règle sera forcément ignorée.`});
  }
  // 4. trop de contraintes : au pire, chaque « Jamais » bloque une équipe différente
  for(const x of L) if(x.poids === -2){ plus1(jamais, x.id_a); plus1(jamais, x.id_b); }
  for(const [id, n] of jamais) if(AF_EQUIPES_TYPE - n < AF_EQUIPES_MIN)
    A.push({r: true, ids: [id], t: `Trop de contraintes pour <b>${N(id)}</b> : « Jamais ensemble » avec ${n} joueurs, il peut rester moins de ${AF_EQUIPES_MIN} équipes possibles sur une séance à ${AF_EQUIPES_TYPE} équipes.`});
  return A.sort((a, b) => b.r - a.r);
}
const alertesHtml = A => A.length ? `<div class="afal" role="status"><b>⚠️ Affinités : ${A.length} point${A.length > 1 ? 's' : ''} à surveiller</b><ul>${A.map(a => `<li class="${a.r ? 'r' : 'o'}">${a.t}</li>`).join('')}</ul></div>` : '';
async function adminAffinites(){
  const ici = etape();
  let L, S;
  try{ [L, S] = await Promise.all([rpc('admin_affinites', {p_code: code}), rpc('admin_souhaits', {p_code: code}).catch(() => [])]); }
  catch(e){ toast(e.message); return; }
  if(!ici()) return;
  const tri = joueurs.slice().sort((a, b) => a.prenom.localeCompare(b.prenom, 'fr'));
  const opts = tri.map(j => `<option value="${j.id}">${esc(j.prenom)}</option>`).join('');
  const lib = p => (AFF.find(([k]) => k === p) || [0, p])[1];
  const alertes = alertesAffinites(L, S, joueurs.length);
  // souhaits affichés : « aime » réciproques (une ligne par paire ; les autres ne sortent pas du serveur, v43) et tous les « évite »
  const sh = {'1': S.filter(x => x.poids === 1 && x.de < x.pour && S.some(y => y.poids === 1 && y.de === x.pour && y.pour === x.de)), '-1': S.filter(x => x.poids === -1)};
  $('#app').innerHTML = bar('Affinités')
    + alertesHtml(alertes)
    + `<div class="box">
    <p class="mut" style="margin-top:0">Confidentiel, visible seulement en mode admin. Les règles (passeurs, débutants, niveaux, genres) restent prioritaires : les affinités départagent des compositions proches, et « Jamais ensemble » est respecté si c’est possible. Le mode Aléatoire les ignore.</p>
    <p class="gsub">Ajouter ou modifier une paire</p>
    <div class="sel"><select id="fa" aria-label="Premier joueur"><option value="">Joueur…</option>${opts}</select><select id="fb" aria-label="Second joueur"><option value="">Joueur…</option>${opts}</select></div>
    <div class="sel"><select id="fp" aria-label="Affinité">${AFF.map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select><button class="prim" id="fs">Enregistrer</button></div>
    <p class="gsub">Paires renseignées (${L.length})</p>
    ${L.length ? [-2, -1, 1].map(p => {   // une zone repliable par catégorie, de la plus contraignante à la plus souple
      const G = L.filter(x => x.poids === p);
      return G.length ? acc('af:' + p, lib(p), `${G.length} paire${G.length > 1 ? 's' : ''}`,
        `<table class="stt">${G.map(x => `<tr><td>${esc(x.a)} &amp; ${esc(x.b)}</td><td style="text-align:right"><button class="lnk" data-ra="${x.id_a}" data-rb="${x.id_b}">Retirer</button></td></tr>`).join('')}</table>`, false) : '';
    }).join('') : '<p class="mut">Aucune paire pour l’instant.</p>'}
    <p class="gsub">Souhaits des joueurs (${sh[1].length + sh[-1].length})</p>
    <p class="mut" style="margin-top:0;font-size:.88rem">Déclarés par chacun dans « Mon espace », invisibles des autres joueurs. « Aime jouer avec » n’apparaît ici que s’il est réciproque, et compte alors comme « Bien ensemble » ; « Préfère éviter » compte comme « À éviter » même à sens unique. Sauf si tu as renseigné la paire ci-dessus : ton choix prime.</p>
    ${sh[1].length + sh[-1].length ? [1, -1].map(p => { const G = sh[p];
      return G.length ? acc('sh:' + p, p === 1 ? '💚 S’apprécient tous les deux' : '🙅 Préfère éviter', `${G.length}`,
        `<table class="stt">${G.map(x => `<tr><td>${esc(x.de)} ${p === 1 ? '&amp;' : '→'} ${esc(x.pour)}</td></tr>`).join('')}</table>`, false) : ''; }).join('') : '<p class="mut">Aucun souhait à afficher.</p>'}</div>`;
  $('#ret').onclick = () => { adminJoueurs(); window.scrollTo(0, 0); };
  $('#app').querySelectorAll('details[data-acc]').forEach(d => d.ontoggle = () => etat.set(d.dataset.acc, d.open));
  $('#fs').onclick = () => run(async () => {
    const a = $('#fa').value, b = $('#fb').value;
    if(!a || !b || a === b) throw new Error('Choisis deux joueurs différents.');
    const p = Number($('#fp').value);
    await rpc('admin_set_affinite', {p_code: code, p_a: a, p_b: b, p_poids: p});
    etat.set('af:' + p, true);   // ouvre la catégorie de la paire enregistrée
    toast('Enregistré'); adminAffinites();
  });
  $('#app').querySelectorAll('[data-ra]').forEach(b => b.onclick = () => run(async () => {
    await rpc('admin_set_affinite', {p_code: code, p_a: b.dataset.ra, p_b: b.dataset.rb, p_poids: 0});
    toast('Paire retirée'); adminAffinites();
  }));
}

// ---------- Onglets et Actus ----------
// imgApercu : image de l’actu en cours d’édition ; imgSrc : 'photo' (envoyée par Nico, prioritaire) ou 'lien' (Microlink)
// brouillons : actus préparées par les admins, jamais chargées hors du mode admin (null = chargement impossible)
let actus = [], brouillons = [], imgApercu = null, imgSrc = null, urlApercu = '', apercuP = null, enEdition = null;
const lien = t => esc(t).replace(/https?:\/\/[^\s<]+/g, u => `<a href="${u}" target="_blank" rel="noopener">${u}</a>`);
// Nouvelles actus du joueur connecté (v42) : publiées depuis sa dernière ouverture de l’onglet, sur n’importe quel appareil
let nbNouv = 0, nouvN = 0;   // nouvN : une réponse partie avant un changement de joueur ou une lecture est ignorée
function pastille(){
  const n = ongletActif() === 'actus' ? 0 : nbNouv;
  document.querySelector('[data-t=actus]').innerHTML = 'Actus' + (n ? `<i title="${n} nouvelle${n > 1 ? 's' : ''}">${n}</i>` : '');
}
async function majNouvelles(){
  const k = ++nouvN;
  const n = sess ? await rpc('actus_non_vues').catch(() => null) : 0;
  if(k === nouvN && n !== null){ nbNouv = n; pastille(); }
}
function marquerVues(){
  if(!actus.length) return;   // rien à lire, ou chargement raté
  nouvN++; nbNouv = 0; pastille();
  // date renvoyée telle quelle : un objet Date perdrait les microsecondes
  if(sess) rpc('actus_marquer_vues', {p_jusque: actus.reduce((m, a) => new Date(a.created_at) > new Date(m) ? a.created_at : m, actus[0].created_at)}).catch(() => {});
}
async function chargerActus(){ try{ actus = await rpc('actus_liste'); }catch(e){} }
document.addEventListener('visibilitychange', () => { if(!document.hidden && !modeNico) majNouvelles(); });   // retour dans l’appli restée ouverte
function marquerTab(t){ document.querySelectorAll('.tabs button').forEach(b => { const on = b.dataset.t === t; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); }); $('#moib').classList.toggle('on', t === 'moi'); }
// Bouton avatar en haut à droite : ouvre « Mon espace »
function majMoib(){
  const j = joueurs.find(x => x.id === moi);
  $('#moib').innerHTML = j ? avatarSvg(j.avatar, 48, (j.pseudo || j.prenom)[0].toUpperCase())
    : `<svg class="av" width="48" height="48" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="30" fill="rgba(255,255,255,.14)"/><circle cx="32" cy="26" r="9" fill="none" stroke="#edc406" stroke-width="4"/><path d="M16 50 Q32 34 48 50" fill="none" stroke="#edc406" stroke-width="4" stroke-linecap="round"/></svg>`;
}
// Ouvrir un onglet ou Mon espace fait toujours sortir de l'admin
function aller(t){
  if(modeNico){ modeNico = false; majLock(); }
  marquerTab(t);
  if(t === 'actus') pageActus(); else if(t.startsWith('eq:')){ pageEquipe(t.slice(3)); pastille(); } else if(t === 'moi'){ pageMoi(); pastille(); } else { moi ? charger() : choisir(); pastille(); }
  window.scrollTo(0, 0);
}
document.querySelectorAll('.tabs button').forEach(b => b.onclick = () => aller(b.dataset.t));
$('#moib').onclick = () => aller('moi');

// ---------- Mon espace (v16) : pseudo et mini avatar, seulement avec le lien personnel ----------
let brouillonAv = null;
async function pageMoi(){
  const A = $('#app');
  const lie = !!sess && store.get('lie');
  if(!lie){
    A.innerHTML = `<div class="box"><h2>Mon espace</h2>
      <p>Ici tu pourras choisir ton pseudo, te faire un mini avatar, indiquer ton niveau et avec qui tu aimes jouer.</p>
      <p class="mut">Pour que personne ne modifie ton profil à ta place, il faut d’abord ouvrir ton lien personnel envoyé par Nico, ou saisir le code à 8 caractères qui l’accompagne.</p>
      <form class="codef" id="cf"><input id="cc" placeholder="Saisir mon code" autocomplete="one-time-code" autocapitalize="characters" spellcheck="false" maxlength="70" aria-label="Mon code personnel"><button class="prim">Valider</button></form></div>`;
    $('#cf').onsubmit = e => { e.preventDefault(); const v = $('#cc').value.trim(); if(!v) return;
      run(async () => { const b = $('#cf button'); b.disabled = true;
        try{ const p = await rattacher(v); toast(`Bienvenue ${p.prenom} !`); joueurs = await rpc('liste_joueurs'); entete(joueurs.find(j => j.id === p.id) || p); await pageMoi(); } finally{ b.disabled = false; } }); };
    return;
  }
  A.innerHTML = '<p class="mut">Chargement…</p>';
  let p;
  try{ p = await rpc('mon_profil'); }catch(e){ A.innerHTML = `<div class="box err">${esc(e.message)}</div>`; return; }
  if(!p){ A.innerHTML = '<div class="box">Ton lien personnel a changé : ouvre le nouveau lien envoyé par Nico.</div>'; return; }
  brouillonAv = Object.fromEntries(Object.keys(AV_DEF).map(k => [k, avVal(p.avatar || {}, k)]));   // ignore les clés inconnues ou hors limites
  // genre du joueur connecté (profils.genre, envoyé à lui seul) : seulement ses coiffures, barbe ou bijoux/maquillage
  const genre = p.genre === 1 || p.genre === 2 ? p.genre : null;
  if(genre === 2 && brouillonAv.c > 4){ brouillonAv.c = 0; brouillonAv.b = 0; }
  if(genre === 1 && brouillonAv.c < 5){ brouillonAv.c = 6; brouillonAv.b = 0; }
  const ini = () => (($('#ps') && $('#ps').value.trim()) || p.prenom)[0].toUpperCase();
  // une ligne de choix (5 max : une ligne sur téléphone) ; pastilles de couleur pour cheveux et yeux
  brouillonAv.m = avM(p.avatar || {});
  if(brouillonAv.m & 4 && brouillonAv.e in AV_EXPRM_VERS) brouillonAv.e = AV_EXPRM_VERS[brouillonAv.e];   // expression manga retirée
  if(brouillonAv.m & 2 && brouillonAv.h in AV_CHEVM_VERS_CL){ brouillonAv.h = AV_CHEVM_VERS_CL[brouillonAv.h]; brouillonAv.m &= ~2; }   // couleur manga retirée : cochée sur sa remplaçante classique
  // plus d'onglets de thème (v36) : chaque ligne montre les choix classiques puis manga et défile au doigt ; data-m = choix du thème manga (coiffure, couleur, visage)
  const FLG = '<button type="button" class="fl g" aria-label="Choix précédents" hidden>‹</button>', FLD = '<button type="button" class="fl d" aria-label="Choix suivants" hidden>›</button>';   // flèches des lignes qui débordent (souris) ; au doigt, la ligne défile
  const duTheme = (k, bm) => !AV_MBIT[k] || k === 'c' && brouillonAv.c === 5 || !!(brouillonAv.m & AV_MBIT[k]) === bm;   // Chauve : le même dans les deux thèmes
  const avecTheme = (k, v, bm) => AV_MBIT[k] ? {[k]: v, m: bm ? brouillonAv.m | AV_MBIT[k] : brouillonAv.m & ~AV_MBIT[k]} : {[k]: v};
  const de = (a, b, m = 0, noms) => Array.from({length: b - a + 1}, (_, i) => ({v: a + i, m, n: noms[a + i]}));
  const ligne = (k, lab, items = de(0, AV.max[k], 0, AV.noms[k])) => `<div class="opt"><span>${lab}</span><div class="chw">${FLG}<div class="ch" role="radiogroup" aria-label="${lab}">${items.filter(o => !(AV_SANS_AUCUN.includes(k) && o.v === 0)).map(o =>
      `<button type="button" role="radio" data-k="${k}" data-v="${o.v}" data-m="${o.m}" title="${o.n}" aria-label="${o.n}"></button>`).join('')}</div>${FLD}</div></div>`;
  const pastilles = (k, lab, items) => `<div class="opt"><span>${lab}</span><div class="chw">${FLG}<div class="ch pa" role="radiogroup" aria-label="${lab}">${items.map(o =>
      `<button type="button" role="radio" data-k="${k}" data-v="${o.v}" data-m="${o.m}" data-pastille="1" title="${o.n}" aria-label="${o.n}"><i style="background:${o.c}"></i></button>`).join('')}</div>${FLD}</div></div>`;
  const coif = (a, b) => de(a, b, 0, AV.noms.c).concat(de(Math.max(a, 6), b, 1, AV.noms.cm));   // Chauve (5) une seule fois
  const couleurs = AV.chev.map((c, i) => ({v: i, m: 0, n: AV.noms.h[i], c: c[0]})).concat(AV.chevM.map((c, i) => ({v: i, m: 1, n: AV.noms.hm[i], c: c[0]})).filter(o => !(o.v in AV_CHEVM_VERS_CL)));
  const expr = de(0, 4, 0, AV.noms.e).concat(de(0, 1, 1, AV.noms.e));   // manga : Normal et Grand sourire (Concentré et Cri d'attaque sont communs)
  const choixAv = () => `${ligne('v', 'Forme du visage')}${ligne('t', 'Teint')}${genre === 2 ? ligne('c', 'Coiffure', coif(0, 4)) : genre === 1 ? ligne('c', 'Coiffure', coif(5, 9)) : ligne('c', 'Coiffure femme', coif(0, 4)) + ligne('c', 'Coiffure homme', coif(5, 9))}${pastilles('h', 'Couleur des cheveux', couleurs)}
      ${genre === 2 ? ligne('b', 'Bijoux et maquillage', de(0, 9, 0, AV.noms.bf)) : ligne('b', genre === 1 ? 'Barbe et moustache' : 'Barbe ou bijoux')}${pastilles('y', 'Couleur des yeux', AV.iris.map((c, i) => ({v: i, m: 0, n: AV.noms.y[i], c})))}${ligne('e', 'Expression', expr)}${ligne('a', 'Accessoire')}${ligne('k', 'Chapeau')}${ligne('f', 'Fond')}`;
  A.innerHTML = `<div class="box"><div class="me-hd"><span id="apv"></span><div><h2 id="mnom"></h2><p class="mut">Prénom pour Nico et les équipes : ${esc(p.prenom)}</p></div></div>
      <div class="opt"><span>Pseudo</span>
        <div class="pf"><input id="ps" maxlength="20" placeholder="${esc(p.prenom)}" value="${esc(p.pseudo || '')}" autocomplete="off" aria-label="Pseudo"></div>
        <p class="mut" style="margin:4px 0 0;font-size:.85rem">Affiché aux autres joueurs à la place de ton prénom (2 à 20 caractères). Laisse vide pour garder ton prénom.</p></div>
      <button class="prim msave" style="width:100%;margin-top:12px">Enregistrer</button>
    </div>
    ${acc('moi:av', 'Mon avatar', '', `${p.avatar ? '' : '<p class="mut" style="margin:4px 0 0;font-size:.88rem">Pas encore d’avatar : tes initiales s’affichent. Compose-le ci-dessous.</p>'}
      <div id="avopts">${choixAv()}</div>
      <p style="margin-top:12px">${p.avatar ? '<button type="button" class="lnk" id="avx">Retirer mon avatar (revenir aux initiales)</button>' : ''}</p>
      <button class="prim msave" style="width:100%">Enregistrer mon avatar</button>`, false)}
    ${acc('moi:niv', 'Mon niveau', '', '<div id="mniv"><p class="mut">Chargement du niveau…</p></div>', false)}
    ${acc('moi:aff', 'Mes affinités', '', '<div id="maff"><p class="mut">Chargement des affinités…</p></div>', false)}
    ${acc('moi:app', 'L’appli sur ton téléphone', '', '<div id="mapp"></div>', false)}
    ${acc('moi:notif', 'Notifications', '', '<div id="mnotif"><p class="mut">Chargement…</p></div>', false)}`;
  lierAcc(A);   // chaque partie dans un accordéon replié par défaut ; l'état ouvert/fermé est gardé entre deux affichages
  majAppli(); majNotifs();
  majNiveau().catch(e => { $('#mniv').innerHTML = `<p class="err">${esc(e.message)}</p>`; });
  majAffinites().catch(e => { $('#maff').innerHTML = `<p class="err">${esc(e.message)}</p>`; });
  $('#apv').innerHTML = avatarSvg(p.avatar, 72, ((p.pseudo || p.prenom)[0] || '?').toUpperCase());   // avatar enregistré seulement : change après « Enregistrer »
  let sansAvatar = !p.avatar;   // pas encore d'avatar : aucun choix coché, et « Enregistrer » sous le pseudo n'enregistre pas l'avatar par défaut
  const dessinerAv = () => {
    $('#mnom').textContent = $('#ps').value.trim() || p.prenom;
    A.querySelectorAll('.ch button').forEach(b => {
      const k = b.dataset.k, v = +b.dataset.v, bm = b.dataset.m === '1', on = !sansAvatar && brouillonAv[k] === v && duTheme(k, bm);
      b.classList.toggle('on', on); b.setAttribute('aria-checked', on);
      if(k === 'v') b.innerHTML = avFormeSvg(v, 56, brouillonAv.t);
      else if(!b.dataset.pastille) b.innerHTML = avatarSvg(Object.assign({}, brouillonAv, avecTheme(k, v, bm), k === 'c' ? {k: 0} : {}), 56);   // coiffures montrées sans chapeau
    });
  };
  const lierChoix = () => A.querySelectorAll('#avopts .ch button').forEach(b => b.onclick = () => {
    const k = b.dataset.k, v = AV_SANS_AUCUN.includes(k) && b.classList.contains('on') ? 0 : +b.dataset.v;   // barbe/bijoux, accessoire, chapeau : retaper le choix actif l'enlève (plus de case « Aucun »)
    sansAvatar = false; Object.assign(brouillonAv, avecTheme(k, v, b.dataset.m === '1'));
    dessinerAv();
  });
  lierChoix(); lierDefil(A);
  $('#ps').oninput = dessinerAv;
  if($('#avx')) $('#avx').onclick = () => { sansAvatar = true; dessinerAv(); toast('Avatar retiré : pense à enregistrer'); };
  dessinerAv();
  // deux boutons Enregistrer (sous le pseudo et en bas de l'avatar) : même enregistrement du pseudo et de l'avatar
  A.querySelectorAll('.msave').forEach(b => b.onclick = () => run(async () => {
    A.querySelectorAll('.msave').forEach(x => x.disabled = true);
    try{
      const r = await rpc('maj_mon_profil', {p_pseudo: $('#ps').value.trim() || null, p_avatar: sansAvatar ? null : brouillonAv});
      // le header suit toujours le profil renvoyé par le serveur (même si la liste des joueurs n'a pas cette ligne)
      let j = joueurs.find(x => x.id === r.id);
      if(j){ j.pseudo = r.pseudo; j.avatar = r.avatar; } else { j = {id: r.id, prenom: r.prenom, pseudo: r.pseudo, avatar: r.avatar}; joueurs.push(j); }
      moi = r.id;
      toast('Profil enregistré');
      entete(j);
      await pageMoi();
    } finally{ A.querySelectorAll('.msave').forEach(x => x.disabled = false); }
  }));
}

// Mon niveau (v25, v26) : niveau en cours en jaune, demande en attente en bleu pointillé ; jamais celui des autres.
// Le serveur ne renvoie `actuel` qu'une fois le niveau confirmé par le joueur ou tranché par Nico.
const NIVEAUX = [[1, 'Débutant(e)', 'Je découvre ou je reprends, les gestes de base ne sont pas encore acquis.'],
  [2, 'Je me débrouille', 'Je fais des passes et des manchettes, mon service passe souvent.'],
  [3, 'À l’aise', 'Je suis régulier(e) en réception et au service, et on construit en 3 touches.'],
  [4, 'Solide', 'J’attaque, je bloque et je défends, et je tiens l’échange quand le jeu accélère.'],
  [5, 'Confirmé(e)', 'J’ai joué en compétition, je suis à l’aise à tous les postes et je fais la différence en match.']];
async function majNiveau(){
  const {actuel, demande} = await rpc('mes_niveaux');
  const box = $('#mniv'); if(!box) return;
  const nom = v => NIVEAUX[v - 1][1];
  const etatNiv = demande ? `Tu as demandé « ${nom(demande)} » : Nico doit encore valider. ${actuel ? `D’ici là, tu restes « ${nom(actuel)} ». ` : ''}Retape ta demande pour l’annuler.`
    : actuel ? 'Tu penses être à un autre niveau ? Touche-le pour le proposer à Nico.' : 'Touche le niveau qui te correspond pour l’enregistrer.';
  box.innerHTML = `    <p class="mut" style="margin:4px 0 0;font-size:.88rem">Privé : les autres joueurs ne voient pas ton niveau. Il sert à faire des équipes équilibrées, et c’est Nico qui valide les changements.</p>
    <div class="nivs" role="group" aria-label="Mon niveau">${NIVEAUX.map(([v, l, d]) => { const on = v === actuel, att = v === demande;
      return `<button type="button" class="${on ? 'on' : att ? 'att' : ''}" ${on ? 'aria-current="true"' : ''} data-niv="${v}">${on ? '<i class="tag">Ton niveau</i>' : att ? '<i class="tag">En attente</i>' : ''}<b>${l}</b><small>${d}</small></button>`; }).join('')}</div>
    <p class="mut" style="margin:8px 0 0;font-size:.85rem" aria-live="polite">${etatNiv}</p>`;
  box.querySelectorAll('[data-niv]').forEach(b => b.onclick = () => run(async () => {
    const v = +b.dataset.niv, retrait = v === demande || v === actuel;
    if(v === actuel && !demande) return;   // déjà son niveau, rien à annuler
    box.querySelectorAll('button').forEach(x => x.disabled = true);
    try{ await rpc('maj_mon_niveau', {p_niveau: retrait ? null : v}); const n = await majNiveau(); toast(retrait ? 'Demande annulée' : n === v ? 'Niveau enregistré' : 'Demande envoyée à Nico'); }
    finally{ box.querySelectorAll('button').forEach(x => x.disabled = false); }
  }));
  return actuel;
}

// Mode Nico : niveaux déclarés à traiter (niveau actuel visible seulement ici)
// Mes affinités : souhaits privés (seuls le joueur et Nico les voient), pris en compte par le moteur ; la paire de Nico prime
async function majAffinites(L){
  if(!L) L = await rpc('mes_affinites');
  const box = $('#maff'); if(!box) return;
  const pris = new Set(L.map(x => x.id));
  const autres = joueurs.filter(j => j.id !== moi && !pris.has(j.id)).sort((a, b) => (a.pseudo || a.prenom).localeCompare(b.pseudo || b.prenom, 'fr'));
  const liste = (p, vide) => { const G = L.filter(x => x.poids === p);
    return G.length ? `<ul class="afl">${G.map(x => `<li>${nomAv(x.prenom)}<button class="x" data-afx="${x.id}" aria-label="Retirer ${esc(aff(x.prenom))}">✕</button></li>`).join('')}</ul>` : `<p class="mut" style="margin:4px 0 0">${vide}</p>`; };
  box.innerHTML = `    <p class="mut" style="margin:4px 0 0;font-size:.88rem">Privé : seuls toi et Nico voyez ces choix. Ils comptent un peu dans la composition des équipes, sans passer avant l’équilibre des niveaux. 5 joueurs max par liste.</p>
    <div class="opt"><span>👍 J’aime jouer avec</span>${liste(1, 'Personne pour l’instant.')}</div>
    <div class="opt"><span>🙅 Je préfère éviter</span>${liste(-1, 'Personne pour l’instant.')}</div>
    <div class="afadd"><select id="afj" aria-label="Choisir un joueur"><option value="">Choisir un joueur…</option>${autres.map(j => `<option value="${j.id}">${esc(j.pseudo ? `${j.pseudo} (${j.prenom})` : j.prenom)}</option>`).join('')}</select>
      <button class="prim sec" data-afp="1">👍 Avec</button><button class="prim sec" data-afp="-1">🙅 Éviter</button></div>`;
  const envoyer = (cible, poids) => run(async () => {
    box.querySelectorAll('button,select').forEach(x => x.disabled = true);
    try{ await majAffinites(await rpc('maj_mon_affinite', {p_cible: cible, p_poids: poids})); }
    finally{ box.querySelectorAll('button,select').forEach(x => x.disabled = false); }
  });
  box.querySelectorAll('[data-afx]').forEach(b => b.onclick = () => envoyer(b.dataset.afx, 0));
  box.querySelectorAll('[data-afp]').forEach(b => b.onclick = () => { const c = $('#afj').value; if(!c) return toast('Choisis d’abord un joueur.'); envoyer(c, +b.dataset.afp); });
}

// Zone d’aperçu du formulaire : image actuelle (+ bouton Retirer) et message éventuel
function majPv(msg = ''){
  const e = $('#pv'); if(!e) return;
  e.innerHTML = (imgApercu ? `<img src="${esc(imgApercu)}" alt="" onerror="this.remove()">
      <p class="mut" style="margin:4px 0 0;font-size:.85rem">${imgSrc === 'photo' ? 'Photo envoyée' : 'Image récupérée depuis le lien'} : elle sera publiée avec l’actu.
      <button type="button" class="lnk" id="rmimg" style="padding:0 0 0 4px">Retirer l’image</button></p>` : '') + msg;
  const r = $('#rmimg'); if(r) r.onclick = () => { imgApercu = null; imgSrc = null; majPv(); };
}
function apercuLien(){
  const u = $('#au').value.trim();
  if(apercuP && u === urlApercu) return apercuP;   // déjà en cours ou déjà fait pour ce lien
  urlApercu = u; apercuP = null;
  if(imgSrc === 'lien'){ imgApercu = null; imgSrc = null; }   // l’image venait de l’ancien lien
  majPv();
  if(!/^https?:\/\//i.test(u)) return Promise.resolve();
  majPv('<p class="mut" style="margin:6px 0 0">Recherche de l’aperçu…</p>');
  apercuP = (async () => {
    try{
      const r = await fetch('https://api.microlink.io/?url=' + encodeURIComponent(u));
      const j = await r.json().catch(() => null);
      if(!j || j.status !== 'success') throw new Error(r.status === 429 ? 'quota du jour atteint' : 'page illisible ou bloquée par le site');
      const d = j.data;
      if(d.title && $('#at') && !$('#at').value.trim()) $('#at').value = d.title.slice(0, 120);
      if(d.description && $('#ax') && !$('#ax').value.trim()) $('#ax').value = d.description.slice(0, 500);
      const img = d.image && /^https:\/\//i.test(d.image.url || '') ? d.image.url : null;
      if(imgSrc === 'photo') majPv();   // la photo envoyée reste prioritaire
      else if(img){ imgApercu = img; imgSrc = 'lien'; majPv(); }
      else majPv('<p class="mut" style="margin:6px 0 0;font-size:.88rem">Aucune image trouvée pour ce lien (le site la bloque peut-être). Tu peux ajouter une photo.</p>');
    }catch(e){
      majPv(`<p style="color:var(--ko);margin:6px 0 0;font-size:.88rem">Aperçu indisponible (${esc(e.message)}). Tu peux ajouter une photo ou publier sans image.</p>`);
    }
  })();
  return apercuP;
}
// Réduit la photo (1200 px max, JPEG) dans le navigateur avant l’envoi
function reduirePhoto(f){
  return new Promise((ok, ko) => {
    const u = URL.createObjectURL(f), im = new Image();
    im.onload = () => {
      const k = Math.min(1, 1200 / Math.max(im.naturalWidth, im.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k);
      const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height);
      URL.revokeObjectURL(u); ok(c.toDataURL('image/jpeg', 0.82));
    };
    im.onerror = () => { URL.revokeObjectURL(u); ko(new Error('Photo illisible (format non pris en charge ?)')); };
    im.src = u;
  });
}
async function envoyerPhoto(f){
  majPv('<p class="mut" style="margin:6px 0 0">Envoi de la photo…</p>');
  try{
    const r = await edge({code, image: await reduirePhoto(f)}, 'actus_image');
    imgApercu = r.url; imgSrc = 'photo'; majPv();
  }catch(e){
    majPv(`<p style="color:var(--ko);margin:6px 0 0;font-size:.88rem">${esc(e.message)}</p>`);
  }
}
// Réactions : une par joueur et par actu ; retaper la sienne l’enlève. Les prénoms sont visibles de tous.
const REACTIONS = ['👍', '❤️', '😂', '🔥', '🙋'];
function reacts(a){
  const L = a.reactions || [], mien = (L.find(x => x.id === moi) || {}).emoji;
  const btns = REACTIONS.map(e => { const n = L.filter(x => x.emoji === e).length;
    return `<button class="reb ${mien === e ? 'on' : ''}" data-re="${a.id}" data-e="${e}" aria-pressed="${mien === e}" aria-label="Réagir ${e}">${e}${n ? `<b>${n}</b>` : ''}</button>`; }).join('');
  const qui = REACTIONS.filter(e => L.some(x => x.emoji === e)).map(e => `${e} ${L.filter(x => x.emoji === e).map(x => x.id === moi ? '<b>' + esc(aff(x.prenom)) + '</b>' : esc(aff(x.prenom))).join(', ')}`).join(' · ');
  return `<div class="re">${btns}${qui ? `<small class="mut">${qui}</small>` : ''}</div>`;
}
// Sondage d’une actu : un vote par joueur, modifiable ; retaper son choix retire le vote. Résultats et prénoms visibles de tous.
// apercu : dans un brouillon, choix affichés mais inactifs
function sondage(a, apercu){
  if(!a.sondage) return '';
  const V = a.votes || [], mien = (V.find(x => x.id && x.id === moi) || {}).choix;
  return `<div class="sdg" role="group" aria-label="Sondage">${a.sondage.question ? `<div class="q">${esc(a.sondage.question)}</div>` : ''}${a.sondage.choix.map((c, i) => {
    const L = V.filter(x => x.choix === i), pc = V.length ? Math.round(100 * L.length / V.length) : 0;
    const qui = L.filter(x => x.prenom).map(x => x.id === moi ? `<b>${esc(aff(x.prenom))}</b>` : esc(aff(x.prenom))).join(', ');
    return `<button class="sdc ${mien === i ? 'on' : ''}" data-vo="${a.id}" data-c="${i}" aria-pressed="${mien === i}" ${apercu ? 'disabled' : ''}><i style="width:${pc}%"></i><span>${mien === i ? '✓ ' : ''}${esc(c)}</span><b>${L.length}</b></button>${qui ? `<div class="sdv">${qui}</div>` : ''}`; }).join('')}
    <div class="sdv" style="margin-top:6px">${apercu ? 'Le vote ouvrira à la publication.</div></div>' : `${V.length ? `${V.length} vote${V.length > 1 ? 's' : ''}` : 'Aucun vote pour l’instant'} · les prénoms sont visibles${mien === undefined ? '' : ' · retape ton choix pour l’annuler'}</div></div>`}`;
}
async function pageActus(){
  const ici = modeNico ? etape() : () => !modeNico && ongletActif() === 'actus';
  $('#app').innerHTML = '<p class="mut">Chargement…</p>';
  await Promise.all([chargerActus(), modeNico ? rpc('admin_brouillons', {p_code: code}).then(x => { brouillons = x; }, () => { brouillons = null; }) : 0]);
  if(!ici()) return;
  marquerVues();
  if(modeNico && brouillons){ nbBrou = brouillons.length; dessinerRub(); }
  const adm = modeNico, A = $('#app'), aujd = ajd();
  const edB = adm && enEdition ? (brouillons || []).find(b => b.id === enEdition) : null;   // brouillon en cours de modification
  const ed = edB || (adm && enEdition ? actus.find(a => a.id === enEdition) : null);
  if(!ed) enEdition = null;
  // état du formulaire : vide, ou rempli avec l’actu à modifier (sans relancer l’aperçu de son lien)
  imgApercu = ed && ed.image ? ed.image : null; imgSrc = imgApercu ? (imgApercu.includes('/storage/v1/object/public/actus/') ? 'photo' : 'lien') : null;
  urlApercu = ed ? (ed.url || '') : ''; apercuP = ed ? Promise.resolve() : null;
  const dom = u => { try{ return new URL(u).hostname.replace(/^www\./, '') }catch(e){ return u } };
  const v = k => ed ? esc(ed[k] || '') : '';
  // contenu d’une actu, publiée ou en brouillon ; tete = petite ligne au-dessus du titre
  const corps = (a, tete) => {
    const img = a.image && /^https:\/\//i.test(a.image) ? `<img class="thumb" src="${esc(a.image)}" alt="" loading="lazy" onerror="this.closest('.im').remove()">` : '';
    const ouvre = a.url && /^https?:\/\//i.test(a.url);
    return `${img ? (ouvre ? `<a class="im" href="${esc(a.url)}" target="_blank" rel="noopener">${img}</a>` : `<div class="im">${img}</div>`) : ''}
        <small class="mut">${tete}</small>
        <h3>${a.titre ? esc(a.titre) : '<span class="mut">Sans titre</span>'}</h3>
        ${a.date_evenement ? `<p class="evt">📅 ${fmt(a.date_evenement)}${a.date_evenement < aujd ? ' · terminé' : ''}</p>` : ''}
        ${a.texte ? `<p>${lien(a.texte)}</p>` : ''}
        ${ouvre ? `<a class="prim go" href="${esc(a.url)}" target="_blank" rel="noopener">Ouvrir le lien · ${esc(dom(a.url))}</a>` : ''}`;
  };
  const aVote = !!(ed && ed.sondage && (ed.votes || []).length);   // choix figés dès le premier vote
  A.innerHTML = (adm ? `<div class="box" id="fa"><b>${edB ? 'Modifier le brouillon' : ed ? 'Modifier l’actu' : 'Publier une actu'}</b>
      <input id="at" placeholder="Titre (ex. Tournoi mixte de Lunel)" maxlength="120" style="width:100%;margin-top:8px" value="${v('titre')}">
      <input id="au" type="url" inputmode="url" placeholder="Lien https://… (facultatif)" maxlength="500" style="width:100%;margin-top:8px" value="${v('url')}">
      <p class="mut" style="margin:4px 0 0;font-size:.85rem">L’aperçu (titre, image) se récupère tout seul une fois le lien collé. Une photo ajoutée passe avant l’image du lien.</p>
      <div id="pv"></div>
      <input id="af" type="file" accept="image/*" hidden>
      <button type="button" class="prim sec" id="afb" style="margin-top:8px">📷 Ajouter une photo</button>
      <label class="mut" for="ad" style="display:block;margin-top:8px">Date de l’événement (facultatif)</label>
      <input id="ad" type="date" value="${v('date_evenement')}">
      <textarea id="ax" rows="3" maxlength="4000" placeholder="Texte (facultatif)">${v('texte')}</textarea>
      <label class="ck"><input type="checkbox" id="sdo" ${ed && ed.sondage ? 'checked' : ''}>Ajouter un sondage</label>
      <div id="sdf" ${ed && ed.sondage ? '' : 'hidden'}>
        <input id="sdq" maxlength="200" placeholder="Question (facultatif si le titre suffit)" aria-label="Question du sondage" value="${ed && ed.sondage ? esc(ed.sondage.question || '') : ''}">
        ${[0, 1, 2, 3].map(i => `<input data-sdc maxlength="60" placeholder="Choix ${i + 1}${i > 1 ? ' (facultatif)' : ''}" aria-label="Choix ${i + 1}" value="${ed && ed.sondage ? esc(ed.sondage.choix[i] || '') : ''}" ${aVote ? 'disabled' : ''}>`).join('')}
        ${aVote ? '<p class="mut" style="margin:6px 0 0;font-size:.85rem">Des joueurs ont déjà voté : les choix ne peuvent plus changer. Décocher « Ajouter un sondage » efface le sondage et ses votes.</p>' : ''}
      </div>
      <label class="ck"><input type="checkbox" id="ap" ${ed && ed.epingle ? 'checked' : ''}>Épingler en haut</label>
      <div class="fab"><button class="prim" id="pub">${ed && !edB ? 'Enregistrer' : 'Publier'}</button>
      ${ed && !edB ? '' : `<button class="prim sec" id="brou">${edB ? 'Enregistrer le brouillon' : 'Garder en brouillon'}</button>`}
      ${ed ? '<button class="lnk" id="ann">Annuler</button>' : ''}</div></div>` : '')
    + (adm && !brouillons ? '<div class="box mut">Les brouillons n’ont pas pu être chargés. Rouvre cet écran pour réessayer.</div>' : '')
    + (adm && brouillons && brouillons.length ? `<h2 class="brt">Brouillons <small class="mut">visibles des admins seulement</small></h2>${brouillons.map(b => `<article class="box actu brou ${edB && edB.id === b.id ? 'edit' : ''}">
        ${corps(b, `${b.epingle ? '📌 ' : ''}Brouillon · modifié le ${new Date(b.maj_le).toLocaleDateString('fr-FR', {day:'numeric', month:'long'})}`)}
        ${sondage(b, true)}
        <div class="aa"><button class="lnk" data-bpub="${b.id}">Publier</button>
          <button class="lnk" data-mod="${b.id}">Modifier</button>
          <button class="lnk" data-bdel="${b.id}">Supprimer</button></div></article>`).join('')}<h2 class="brt">Publiées</h2>` : '')
    + (actus.length ? actus.map(a => `<article class="box actu ${a.epingle ? 'pin' : ''} ${a.date_evenement && a.date_evenement < aujd ? 'past' : ''} ${ed && ed.id === a.id ? 'edit' : ''}">
        ${corps(a, `${a.epingle ? '📌 ' : ''}Publié le ${new Date(a.created_at).toLocaleDateString('fr-FR', {day:'numeric', month:'long'})}`)}
        ${sondage(a)}${reacts(a)}
        ${adm ? `<div class="aa"><button class="lnk" data-mod="${a.id}">Modifier</button>
          <button class="lnk" data-pin="${a.id}" data-v="${a.epingle ? 0 : 1}">${a.epingle ? 'Désépingler' : '📌 Épingler'}</button>
          <button class="lnk" data-del="${a.id}">Supprimer</button></div>` : ''}</article>`).join('')
      : '<div class="box mut">Pas encore d’actu.</div>');
  A.querySelectorAll('[data-re]').forEach(b => b.onclick = () => run(async () => {
    if(!moi) throw new Error('Choisis d’abord ton prénom dans l’onglet Entraînements.');
    A.querySelectorAll(`[data-re="${b.dataset.re}"]`).forEach(x => x.disabled = true);
    try{
      await rpc('actu_reagir', {p_actu: b.dataset.re, p_joueur: moi, p_emoji: b.classList.contains('on') ? null : b.dataset.e});
      const y = window.scrollY; await pageActus(); window.scrollTo(0, y);
    }finally{ A.querySelectorAll(`[data-re="${b.dataset.re}"]`).forEach(x => x.disabled = false); }
  }));
  A.querySelectorAll('[data-vo]').forEach(b => b.onclick = () => run(async () => {
    if(!moi) throw new Error('Ouvre d’abord ton lien personnel (ou saisis ton code dans l’onglet Agenda).');
    const tous = A.querySelectorAll(`[data-vo="${b.dataset.vo}"]`);
    tous.forEach(x => x.disabled = true);
    try{
      await rpc('actu_voter', {p_actu: b.dataset.vo, p_joueur: moi, p_choix: b.classList.contains('on') ? null : +b.dataset.c});
      const y = window.scrollY; await pageActus(); window.scrollTo(0, y);
    }finally{ tous.forEach(x => x.disabled = false); }
  }));
  if(adm){
    $('#sdo').onchange = e => { $('#sdf').hidden = !e.target.checked; };
    majPv();
    $('#au').onchange = apercuLien;
    $('#afb').onclick = () => $('#af').click();
    $('#af').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if(f) envoyerPhoto(f); };
    if(ed) $('#ann').onclick = () => { enEdition = null; pageActus(); };
    // contenu du formulaire ; un brouillon peut être incomplet, une actu publiée non
    const lire = async () => {
      if($('#au').value.trim()) await apercuLien();   // attend l’aperçu s’il est encore en cours
      const choix = [...A.querySelectorAll('[data-sdc]')].map(i => i.value.trim()).filter(Boolean);
      return {p_code: code, p_sondage: $('#sdo').checked ? {question: $('#sdq').value.trim(), choix} : {},   // {} = pas de sondage
        p_titre: $('#at').value.trim(), p_texte: $('#ax').value, p_url: $('#au').value.trim() || null, p_date: $('#ad').value || null, p_image: imgApercu, p_epingle: $('#ap').checked};
    };
    const verifier = p => {
      if(!p.p_titre) throw new Error('Il faut un titre.');
      if(p.p_sondage.choix && p.p_sondage.choix.length < 2) throw new Error('Il faut au moins 2 choix pour le sondage.');
    };
    // un seul envoi à la fois : un double appui ne crée pas deux actus ni deux brouillons
    const envoi = f => run(async () => {
      const L = A.querySelectorAll('#pub, #brou, [data-bpub]');
      L.forEach(x => x.disabled = true);
      try{ await f(); }finally{ L.forEach(x => x.disabled = false); }
    });
    $('#pub').onclick = () => envoi(async () => {
      const p = await lire(); verifier(p);
      if(aVote && !p.p_sondage.choix && !confirm('Retirer le sondage et effacer ses votes ?')) return;
      if(edB) await rpc('admin_publier_brouillon', {...p, p_id: edB.id});
      else if(ed) await rpc('admin_modifier_actu', {...p, p_id: ed.id}); else await rpc('admin_publier_actu', p);
      toast(ed && !edB ? 'Actu modifiée' : 'Actu publiée'); enEdition = null; pageActus();
    });
    if($('#brou')) $('#brou').onclick = () => envoi(async () => {
      await rpc('admin_enregistrer_brouillon', {...await lire(), p_id: edB ? edB.id : null});
      toast('Brouillon enregistré'); enEdition = null; pageActus();
    });
    A.querySelectorAll('[data-bpub]').forEach(x => x.onclick = () => envoi(async () => {
      const b = brouillons.find(y => y.id === x.dataset.bpub);
      const p = {p_code: code, p_id: b.id, p_titre: b.titre, p_texte: b.texte, p_url: b.url, p_date: b.date_evenement, p_image: b.image, p_epingle: b.epingle, p_sondage: b.sondage || {}};
      verifier(p);
      if(!confirm('Publier cette actu ? Les joueurs seront prévenus par une notification.')) return;
      await rpc('admin_publier_brouillon', p);
      toast('Actu publiée'); if(enEdition === b.id) enEdition = null; pageActus();
    }));
    A.querySelectorAll('[data-bdel]').forEach(x => x.onclick = () => {
      if(confirm('Supprimer ce brouillon ?')) run(async () => { await rpc('admin_supprimer_brouillon', {p_code: code, p_id: x.dataset.bdel}); if(enEdition === x.dataset.bdel) enEdition = null; pageActus(); });
    });
    A.querySelectorAll('[data-mod]').forEach(b => b.onclick = () => { enEdition = b.dataset.mod; pageActus().then(() => $('#fa').scrollIntoView({behavior: 'smooth'})); });
    A.querySelectorAll('[data-pin]').forEach(b => b.onclick = () => run(async () => {
      await rpc('admin_epingler_actu', {p_code: code, p_id: b.dataset.pin, p_epingle: b.dataset.v === '1'});
      toast(b.dataset.v === '1' ? 'Actu épinglée' : 'Actu désépinglée'); const y = window.scrollY; await pageActus(); window.scrollTo(0, y);
    }));
    A.querySelectorAll('[data-del]').forEach(b => b.onclick = () => {
      if(confirm('Supprimer cette actu ?')) run(async () => { await rpc('admin_supprimer_actu', {p_code: code, p_id: b.dataset.del}); if(enEdition === b.dataset.del) enEdition = null; pageActus(); });
    });
  }
}
// ---------- Appli installable (PWA) ----------
const PWA = {
  invite: null,   // évènement beforeinstallprompt (Android / Chrome / Edge), pour proposer « Installer » depuis Mon espace
  installee: () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true,
  ios: () => /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
};
if('serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(e => console.warn('Service worker :', e)));
addEventListener('beforeinstallprompt', e => { e.preventDefault(); PWA.invite = e; if($('#mapp')) majAppli(); });
addEventListener('appinstalled', () => { PWA.invite = null; toast('Appli installée !'); if($('#mapp')) majAppli(); });
// ---------- Notifications push (v21) : abonnement par appareil, préférences par joueur ----------
const NOTIF_TYPES = [
  ['rappel', 'Rappel la veille d’un entraînement, si tu n’as pas répondu'],
  ['match', 'Match de ton équipe avec moins de 4 «&nbsp;Oui&nbsp;», si tu n’as pas répondu'],
  ['actu', 'Nouvelle actu'],
  ['equipes', 'Équipes du jour composées (si tu es présent)'],
  ['seance', 'Séance annulée ou modifiée (si tu es inscrit)'],
  ['invite_rep', 'Réponse à ta demande d’invité(e)'],
  ['invites', 'Invité(e) à valider (admins)', true]
];
const pushOk = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
let cleVapid = null;
const cleOctets = b64 => { const s = atob((b64 + '='.repeat((4 - b64.length % 4) % 4)).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(s, c => c.charCodeAt(0)); };
// Abonnement de cet appareil remis d'aplomb sans rien demander : si le navigateur a perdu l'abonnement (ou l'a renouvelé)
// alors que l'autorisation est toujours accordée, on se réabonne en silence et on renvoie l'adresse au serveur.
async function resyncAbo(){
  if(!pushOk() || Notification.permission !== 'granted' || !(sess && store.get('lie'))) return null;
  let a = await monAbo();
  if(!a){
    if(!cleVapid) cleVapid = (await edge({quoi: 'cle'}, 'notifs')).cle;
    const reg = await navigator.serviceWorker.ready;
    a = await reg.pushManager.subscribe({userVisibleOnly: true, applicationServerKey: cleOctets(cleVapid)});
  }
  const k = a.toJSON().keys;
  await rpc('push_abonner', {p_endpoint: a.endpoint, p_p256dh: k.p256dh, p_auth: k.auth});
  return a;
}
async function monAbo(){ try{ const reg = await navigator.serviceWorker.ready; return await reg.pushManager.getSubscription(); }catch(_){ return null; } }
async function majNotifs(){
  const box = $('#mnotif'); if(!box) return;
  const txt = h => box.innerHTML = `<p class="mut" style="margin:4px 0 0">${h}</p>`;
  if(!pushOk()){
    return txt(PWA.ios() && !PWA.installee()
      ? 'Sur iPhone, les notifications marchent seulement dans l’appli installée (iOS 16.4 ou plus) : installe-la (voir au-dessus), ouvre-la depuis son icône, puis reviens ici.'
      : 'Ce navigateur ne gère pas les notifications.');
  }
  if(Notification.permission === 'denied') return txt('Les notifications sont bloquées pour ce site. Autorise-les dans les réglages du navigateur (ou du téléphone), puis reviens ici.');
  const abo = await resyncAbo().catch(e => { console.warn('Notifs :', e); return null; });
  if(!abo){
    const diag = `autorisation ${Notification.permission}, abonnement ${(await monAbo()) ? 'présent' : 'absent'}, service worker ${navigator.serviceWorker.controller ? 'actif' : 'absent'}`;
    box.innerHTML = `<p class="mut" style="margin:4px 0 8px">Reçois les rappels et les nouvelles du club sur cet appareil. Tu choisis ensuite lesquelles.</p><button class="prim" id="nact">Activer les notifs</button>${estAdmin ? `<p class="mut" style="margin:8px 0 0;font-size:.75rem">État (admins seulement) : ${diag}</p>` : ''}`;
    edge({quoi: 'cle'}, 'notifs').then(r => cleVapid = r.cle).catch(() => {});   // chargée d'avance : iPhone exige que la demande suive directement le toucher
    $('#nact').onclick = async () => {
      const b = $('#nact'); b.disabled = true;
      let etape = 'autorisation';
      const delai = (pr, ms) => Promise.race([pr, new Promise((_, ko) => setTimeout(() => ko(new Error('pas de réponse après ' + ms / 1000 + ' s')), ms))]);
      try{
        const perm = await Notification.requestPermission();
        if(perm !== 'granted') throw new Error(perm === 'denied' ? 'notifications refusées pour ce site' : 'demande fermée sans réponse');
        etape = 'clé du serveur';
        if(!cleVapid) cleVapid = (await edge({quoi: 'cle'}, 'notifs')).cle;
        etape = 'service worker';
        const reg = await delai(navigator.serviceWorker.ready, 8000);
        etape = 'abonnement du navigateur';
        const s = await delai(reg.pushManager.subscribe({userVisibleOnly: true, applicationServerKey: cleOctets(cleVapid)}), 20000);
        etape = 'enregistrement';
        const k = s.toJSON().keys;
        await rpc('push_abonner', {p_endpoint: s.endpoint, p_p256dh: k.p256dh, p_auth: k.auth});
        etape = 'envoi du test';
        await rpc('notif_test');
        toast('Notifications activées');
        await majNotifs();
      }catch(e){
        b.disabled = false;
        const m = `Échec (${etape}) : ${(e && (e.name && e.name !== 'Error' ? e.name + ' : ' : '') + e.message) || e}`;
        let z = $('#nerr'); if(!z){ z = document.createElement('p'); z.id = 'nerr'; z.className = 'err'; z.style.margin = '8px 0 0'; b.after(z); }
        z.textContent = m;
      }
    };
    return;
  }
  // abonné (et déjà relié au joueur par resyncAbo) : les réglages
  let pr;
  try{ pr = await rpc('notif_prefs_lire'); }
  catch(e){ return txt(esc(e.message)); }
  box.innerHTML = `<p class="mut" style="margin:4px 0 6px">Activées sur cet appareil. Je veux être prévenu(e) pour :</p>
    ${NOTIF_TYPES.filter(t => !t[2] || pr.admin).map(([c, l]) => `<label class="ck"><input type="checkbox" data-nt="${c}" ${pr[c] ? 'checked' : ''}>${l}</label>`).join('')}
    <p style="margin:10px 0 0;display:flex;gap:14px;flex-wrap:wrap"><button type="button" class="lnk" id="ntest">M’envoyer un test</button><button type="button" class="lnk" id="noff">Désactiver sur cet appareil</button></p>`;
  box.querySelectorAll('[data-nt]').forEach(c => c.onchange = () => run(async () => {
    try{ await rpc('notif_prefs_maj', {p_type: c.dataset.nt, p_actif: c.checked}); }catch(e){ c.checked = !c.checked; throw e; }
  }));
  $('#ntest').onclick = () => run(async () => { const n = await rpc('notif_test'); toast(n ? 'Test envoyé' : 'Aucun appareil abonné'); });
  $('#noff').onclick = () => run(async () => {
    const a = await monAbo();
    if(a){ await rpc('push_desabonner', {p_endpoint: a.endpoint}).catch(() => {}); await a.unsubscribe(); }
    toast('Notifications désactivées sur cet appareil'); await majNotifs();
  });
}
// Ouverture depuis une notification : ?o=actus (ou entr, moi) ouvre l'onglet voulu
function ongletDemande(){
  const o = new URLSearchParams(location.search).get('o'); if(!o) return;
  history.replaceState(null, '', location.pathname + location.hash);
  if(['actus', 'entr', 'moi'].includes(o)) setTimeout(() => aller(o), 0);
}
function majAppli(){
  const box = $('#mapp'); if(!box) return;
  let corps;
  if(PWA.installee()) corps = '<p class="mut" style="margin:4px 0 0">C’est bon : tu utilises l’appli installée.</p>';
  else if(PWA.invite) corps = `<p class="mut" style="margin:4px 0 8px">Ajoute l’appli sur ton écran d’accueil : elle s’ouvre en plein écran, comme une vraie appli.</p><button class="prim" id="minst">Installer l’appli</button>`;
  else if(PWA.ios()) corps = `<p class="mut" style="margin:4px 0 0">Dans Safari : touche <b>Partager</b> <span aria-hidden="true">(carré avec une flèche)</span>, puis <b>Sur l’écran d’accueil</b>. Ouvre ensuite l’appli depuis son icône et saisis ton code une fois.</p>`;
  else corps = `<p class="mut" style="margin:4px 0 0">Dans le menu du navigateur (⋮), choisis <b>Installer l’appli</b> ou <b>Ajouter à l’écran d’accueil</b>.</p>`;
  box.innerHTML = corps;
  if($('#minst')) $('#minst').onclick = async () => { const ev = PWA.invite; if(!ev) return; PWA.invite = null; ev.prompt(); try{ await ev.userChoice; }catch(_){} majAppli(); };
}
init().then(() => { ongletDemande(); setTimeout(() => resyncAbo().catch(e => console.warn('Notifs :', e)), 3000); });
