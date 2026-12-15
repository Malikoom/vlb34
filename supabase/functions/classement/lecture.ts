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

export function lireClassement(html: string, club: string): Ligne[] {
  const i = html.toUpperCase().indexOf(club.toUpperCase());
  if (i < 0) throw new Error(`Équipe ${club} absente de la page`);
  const t = tableAutour(html, i);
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
