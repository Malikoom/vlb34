// Lecture du tableau de classement de volley34.fr (fonction pure, testable avec Node).
// On prend le tableau le plus intérieur qui contient le nom de notre équipe (ex. « VLB34/BLOCKLIEU »),
// puis on repère les colonnes par leur en-tête normalisé (« Total T » peut être scindé : espaces retirés).

export type Ligne = { rang: number; equipe: string; j: number; g: number; p: number; f: number; pts: number; ds: number; dp: number; nous: boolean };

const ENTITES: Record<string, string> = { nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", eacute: 'é', egrave: 'è', ecirc: 'ê', agrave: 'à', ccedil: 'ç', ocirc: 'ô', ucirc: 'û', icirc: 'î' };
export function texte(h: string): string {
  return h.replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]*>/g, '')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&([a-z]+);/gi, (m, n) => ENTITES[n.toLowerCase()] ?? m)
    .replace(/\s+/g, ' ').trim();
}
export const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');

// Début et fin du tableau le plus intérieur qui contient la position i
function tableAutour(html: string, i: number): string | null {
  const bas = html.toLowerCase();
  let d = 0, deb = -1;
  for (let k = i; k >= 0; k--) {
    if (bas.startsWith('</table', k)) d++;
    else if (bas.startsWith('<table', k)) { if (d === 0) { deb = k; break; } d--; }
  }
  if (deb < 0) return null;
  d = 0;
  for (let k = deb + 1; k < bas.length; k++) {
    if (bas.startsWith('<table', k)) d++;
    else if (bas.startsWith('</table', k)) { if (d === 0) return html.slice(deb, bas.indexOf('>', k) + 1); d--; }
  }
  return null;
}

const COLS: Record<string, string> = { equipes: 'equipe', equipe: 'equipe', joue: 'j', gagne: 'g', perdu: 'p', forfait: 'f', totalt: 'pts', diffsets: 'ds', diffpts: 'dp' };

export function occurrences(html: string, club: string): number[] {
  const H = html.toUpperCase(), c = club.toUpperCase(), r: number[] = [];
  for (let i = H.indexOf(c); i >= 0; i = H.indexOf(c, i + 1)) r.push(i);
  return r;
}

export function lireClassement(html: string, club: string): Ligne[] {
  // Première apparition de notre équipe dans un tableau qui a une colonne « Equipes » (pas une liste de choix)
  const occ = occurrences(html, club);
  if (!occ.length) throw new Error(`Équipe ${club} absente de la page`);
  const t = occ.map(p => tableAutour(html, p)).find(t => t && /equipes?\s*</i.test(t.replace(/&[a-z]+;/g, '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')))
    ?? tableAutour(html, occ[0]);
  if (!t) throw new Error('Tableau introuvable');
  const lignes = [...t.matchAll(/<tr[\s>][\s\S]*?(?=<tr[\s>]|<\/table)/gi)].map(m =>
    [...m[0].matchAll(/<t([dh])[^>]*>([\s\S]*?)(?=<t[dh][\s>]|<\/t[dh]>|<\/tr|$)/gi)].map(c => texte(c[2])));
  const iEnt = lignes.findIndex(l => l.some(c => norm(c) === 'equipes' || norm(c) === 'equipe'));
  if (iEnt < 0) throw new Error('En-tête du classement introuvable');
  const pos: Record<string, number> = {};
  lignes[iEnt].forEach((c, k) => { const n = COLS[norm(c)]; if (n && pos[n] === undefined) pos[n] = k; });
  for (const n of ['equipe', 'j', 'g', 'p', 'pts']) if (pos[n] === undefined) throw new Error(`Colonne ${n} introuvable`);
  const nb = (s: string | undefined) => { const v = parseInt(String(s ?? '').replace(/\s/g, ''), 10); return Number.isFinite(v) ? v : 0; };
  const res: Ligne[] = [];
  for (const l of lignes.slice(iEnt + 1)) {
    // Les lignes de données peuvent avoir une cellule de moins (image) ou de plus : on recale sur la colonne « Equipes »
    const dec = l.length - lignes[iEnt].length;
    const c = (n: string) => pos[n] === undefined ? undefined : l[pos[n] + dec];
    const brut = c('equipe') ?? '';
    const m = brut.match(/^\s*(\d+)\s*[.)-]?\s*(.+)$/);
    if (!m) continue;
    res.push({ rang: +m[1], equipe: m[2].trim(), j: nb(c('j')), g: nb(c('g')), p: nb(c('p')), f: nb(c('f')), pts: nb(c('pts')), ds: nb(c('ds')), dp: nb(c('dp')),
      nous: m[2].toUpperCase().includes(club.toUpperCase()) });
  }
  if (!res.length) throw new Error('Classement vide');
  return res.sort((a, b) => a.rang - b.rang);
}

// ---- Résultats par journée (page Resultats.aspx) ----
// Chaque journée est un tableau (« 7e Journée ») ; une ligne par match : logo, équipe à domicile,
// score « 3-1 », équipe visiteuse, logo, puis le détail des sets en italique (« 25-18 25-20 25-22 » ou « Forfait … »).
// La poule de notre équipe = les tableaux de journée situés entre le titre « Niveau … » qui précède notre équipe et le suivant.
export type MatchJ = { dom: string; ext: string; sd: number; se: number; sets: string; forfait: boolean; nous: boolean };
export type Journee = { journee: number; matchs: MatchJ[] };

const RE_JOURNEE = /(\d+)(?:\s|&nbsp;|&#160;|<[^>]*>)*(?:e|è|ème|eme|er|ère|re)?(?:\s|&nbsp;|&#160;|<[^>]*>)*journ(?:é|e|&eacute;|&#233;|&#xe9;)e/i;

// Texte d'une cellule découpé en lignes (sauts de ligne, images, fins de bloc et de cellule)
function lignesDe(h: string): string[] {
  return h.replace(/<br\s*\/?>|<img[^>]*>|<\/(?:p|div|td|th|li|h\d)>/gi, '\n').split('\n').map(texte).filter(Boolean);
}

export function lireJournees(html: string, club: string): Journee[] {
  // Première apparition de notre équipe dans un tableau de journée (la page peut aussi la citer ailleurs, ex. liste de choix)
  const pos = occurrences(html, club);
  if (!pos.length) throw new Error(`Équipe ${club} absente de la page`);
  const i = pos.find(p => RE_JOURNEE.test(tableAutour(html, p) ?? '')) ?? pos[0];
  // Bornes de la poule : titres « Niveau 3 - Poule 2 », « Niveau 1 »… (et titres de championnat)
  const titres = [...html.matchAll(/>\s*(?:Niveau\s+\d[^<]*|Championnat[^<]*)</gi)].map(m => m.index!);
  const deb = Math.max(0, ...titres.filter(p => p < i));
  const fin = Math.min(html.length, ...titres.filter(p => p > i));
  const zone = html.slice(deb, fin);
  const vus = new Set<string>(), res: Journee[] = [];
  for (const m of zone.matchAll(new RegExp(RE_JOURNEE.source, 'gi'))) {
    const t = tableAutour(zone, m.index!);
    if (!t || vus.has(t)) continue;
    vus.add(t);
    const num = +(texte(t).match(RE_JOURNEE)?.[1] ?? m[1]);
    const matchs: MatchJ[] = [];
    for (const r of t.matchAll(/<tr[\s>][\s\S]*?(?=<tr[\s>]|<\/table)/gi)) {
      const L = lignesDe(r[0]);
      const k = L.findIndex(l => /^\d+\s*-\s*\d+$/.test(l));
      if (k < 1 || k >= L.length - 1) continue;
      const [sd, se] = L[k].split('-').map(s => +s.trim());
      const reste = L.slice(k + 2).join(' ');
      const forfait = /forfait/i.test(reste);
      const sets = forfait ? reste : (reste.match(/\d+\s*-\s*\d+(?:\s+\d+\s*-\s*\d+)*/)?.[0] ?? '');
      const dom = L[k - 1], ext = L[k + 1];
      matchs.push({ dom, ext, sd, se, sets, forfait, nous: (dom + ' ' + ext).toUpperCase().includes(club.toUpperCase()) });
    }
    if (matchs.length) res.push({ journee: num, matchs });
  }
  if (!res.length) throw new Error('Aucune journée trouvée');
  return res.sort((a, b) => a.journee - b.journee);
}
