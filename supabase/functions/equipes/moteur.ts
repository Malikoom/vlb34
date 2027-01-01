// Moteur de génération d'équipes.
// Module pur : aucune dépendance, aucun accès réseau ni base de données.
// Les niveaux, genres et rôles entrent ici mais ne sortent JAMAIS : le résultat ne contient
// que des noms et des messages génériques.

export type Club = 'Blocklieu' | 'AceCules' | null;
export type Mode = 'equilibre' | 'competition';

export interface Joueur {
  n: string;                 // nom affiché (unique dans une génération)
  niveau: number;            // 1 (débutant) à 5 (confirmé) ; 2.5 si inconnu (invités)
  genre: 1 | 2 | null;       // null si inconnu
  passeur: 0 | 1 | 2;        // 0 non, 1 si besoin, 2 rôle principal
  club: Club;                // équipe de compétition
}

/** Affinité entre deux joueurs (par nom) : +1 jouent bien ensemble, -1 à éviter, -2 jamais ensemble. */
export interface Affinite { a: string; b: string; poids: number }

export interface Entree {
  joueurs: Joueur[];
  affinites?: Affinite[];            // confidentiel : n'entre que dans le score, ne sort jamais
  terrains: number;                  // nombre MAXIMUM de terrains (2 équipes par terrain) : le moteur choisit celui qui donne les meilleures équipes
  mode: Mode;
  fixes?: Record<string, number>;    // joueurs déjà placés : nom -> index d'équipe (0 .. 2*terrains-1)
  prets?: number;                    // mode équilibré : joueurs fixés à reprendre dans les plus grandes équipes, choisis par le moteur (v39)
  exact?: boolean;                   // mode équilibré : utiliser exactement `terrains` (équipes libres, v39)
  rng?: () => number;                // injectable pour les tests
}

export interface Sortie {
  terrains: number;                  // terrains réellement utilisés (≤ Entree.terrains)
  equipes: string[][];               // équipe 2t contre équipe 2t+1 sur le terrain t+1
  nonPlaces: string[];               // remplaçants : trop de joueurs pour les terrains
  avertissements: string[];          // messages génériques, sans niveau ni nom
}

export const MAX_EQUIPE = 6;
export const MIN_EQUIPE = 3;
const TAILLE_MATCH = 4;              // équipes du match de compétition : 4 joueurs
// Affinités : ±1 = simple départage entre compositions proches ; -2 = vraie contrainte (si possible).
export const POIDS_AFFINITE = 3;
export const PENALITE_JAMAIS = 300;
// Un niveau 1 ne joue pas dans une équipe de 3. Juste en dessous de « deux débutants ensemble » (60) :
// si les deux règles se contredisent, on garde les débutants séparés.
export const PENALITE_DEBUTANT_A_3 = 55;

/**
 * Nombre de terrains (entre `min` et `max`) qui donne les meilleures tailles d'équipes : 4 joueurs,
 * puis 3, puis 5, puis 6. Dans l'ordre : le moins de remplaçants, aucune équipe de moins de 3
 * (un 5 contre 5 plutôt qu'un 3 contre 3 et un 2 contre 2), le plus d'équipes de 4, puis de 3, puis de 5.
 * `min` : terrains où des joueurs sont déjà placés à la main.
 * Même calcul dans `index.html` (mode Aléatoire) : à garder identiques.
 */
export function choisirTerrains(n: number, max: number, min = 1): number {
  const bas = Math.max(1, min);
  let choix = bas, meilleur: number[] | null = null;
  for (let t = bas; t <= Math.max(bas, max); t++) {
    const k = 2 * t, places = Math.min(n, k * MAX_EQUIPE);
    const tailles = Array.from({ length: k }, (_, i) => Math.floor(places / k) + (i < places % k ? 1 : 0));
    const nb = (x: number) => tailles.filter(y => y === x).length;
    const note = [n - places, tailles.filter(x => x < MIN_EQUIPE).length, -nb(4), -nb(3), -nb(5)];
    const d = meilleur ? note.map((x, i) => x - meilleur![i]).find(x => x !== 0) ?? 0 : -1;
    if (d < 0) { choix = t; meilleur = note; }   // à égalité : le moins de terrains
  }
  return choix;
}

/**
 * Équipes libres (v39) : place les équipes formées par les joueurs (membres présents, dans l'ordre d'arrivée) en les gardant entières ;
 * le moteur les complète. On joue par paires d'équipes d'au moins 3 : quand les joueurs sans équipe ne suffisent pas à remplir
 * les places restantes, il faut toucher à une équipe. Le nombre de terrains (1 à `max`) est choisi dans cet ordre : le moins de
 * remplaçants ; le moins de joueurs séparés d'une équipe de 3 ou plus ; puis d'une équipe de moins de 3 ; puis les meilleures
 * tailles (choisirTerrains). `prets` = nombre de joueurs à prendre, un par un, dans les plus grandes équipes : le moteur (generer)
 * choisit lesquels pour équilibrer au mieux. Places tirées au hasard.
 */
export function placerFormees(formees: string[][], n: number, max: number, rng: () => number = Math.random):
  { terrains: number; fixes: Record<string, number>; prets: number } {
  const ordre = formees.filter(t => t.length).map(t => ({ t, r: rng() }))
    .sort((a, b) => b.t.length - a.t.length || a.r - b.r).map(x => x.t);
  let choix: { terrains: number; eq: string[][]; prets: number; note: number[] } | null = null;
  for (let c = 1; c <= Math.max(1, max); c++) {
    const k = 2 * c, eq = ordre.slice(0, k), tailles = Array.from({ length: k }, (_, i) => eq[i]?.length ?? 0);
    const separes = ordre.slice(k);
    let grandes = separes.filter(t => t.length >= MIN_EQUIPE).reduce((a, t) => a + t.length, 0);
    const petites = separes.filter(t => t.length < MIN_EQUIPE).reduce((a, t) => a + t.length, 0);
    const manque = tailles.reduce((a, t) => a + Math.max(0, MIN_EQUIPE - t), 0);
    // joueurs à prendre dans les équipes de plus de 3 pour que chaque place ait au moins 3 joueurs
    const reserve = tailles.reduce((a, t) => a + Math.max(0, t - MIN_EQUIPE), 0);
    const besoin = Math.max(0, manque - (n - tailles.reduce((a, t) => a + t, 0)));
    if (besoin > reserve && c > 1) continue;
    const prets = Math.min(besoin, reserve);
    grandes += prets;
    const places = Math.min(n, k * MAX_EQUIPE);
    const note = [n - places, grandes, petites, choisirTerrains(n, max) === c ? 0 : 1, c];
    const d = choix ? note.map((x, i) => x - choix!.note[i]).find(x => x !== 0) ?? 0 : -1;
    if (d < 0) choix = { terrains: c, eq, prets, note };
  }
  const { terrains, eq, prets } = choix!;
  const places = melanger(Array.from({ length: 2 * terrains }, (_, i) => i), rng);
  const fixes: Record<string, number> = {};
  eq.forEach((t, i) => t.forEach(x => { fixes[x] = places[i]; }));
  return { terrains, fixes, prets };
}

// ---------- outils ----------
function melanger<T>(a: T[], rng: () => number): T[] {
  const r = a.slice();
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [r[i], r[j]] = [r[j], r[i]];
  }
  return r;
}
const somme = (t: number[]) => t.reduce((a, b) => a + b, 0);
const moy = (t: Joueur[]) => (t.length ? somme(t.map(j => j.niveau)) / t.length : 0);

/** Place chaque joueur libre dans l'équipe la moins remplie (au hasard à égalité). */
function remplir(equipes: Joueur[][], libres: Joueur[], rng: () => number) {
  for (const j of melanger(libres, rng)) {
    const m = Math.min(...equipes.map(e => e.length));
    const cands = equipes.map((e, i) => (e.length === m ? i : -1)).filter(i => i >= 0);
    equipes[cands[Math.floor(rng() * cands.length)]].push(j);
  }
}

// ---------- affinités ----------
type TableAff = Map<string, Map<string, number>>;
function tableAffinites(liste: Affinite[] | undefined, noms: Set<string>): TableAff {
  const t: TableAff = new Map();
  for (const { a, b, poids } of liste ?? []) {
    if (a === b || !noms.has(a) || !noms.has(b) || ![-2, -1, 1].includes(poids)) continue;
    for (const [x, y] of [[a, b], [b, a]]) {
      if (!t.has(x)) t.set(x, new Map());
      t.get(x)!.set(y, poids);
    }
  }
  return t;
}
/** Coût des affinités à l'intérieur des équipes : bonus si +1, malus si -1, forte pénalité si -2. */
function coutAffinites(eq: Joueur[][], aff: TableAff): number {
  if (!aff.size) return 0;
  let c = 0;
  for (const t of eq) {
    for (let i = 0; i < t.length; i++) {
      const m = aff.get(t[i].n);
      if (!m) continue;
      for (let k = i + 1; k < t.length; k++) {
        const p = m.get(t[k].n);
        if (p === undefined) continue;
        c += p === -2 ? PENALITE_JAMAIS : -POIDS_AFFINITE * p;
      }
    }
  }
  return c;
}
const avecAffinites = (cout: (eq: Joueur[][]) => number, aff: TableAff) =>
  aff.size ? (eq: Joueur[][]) => cout(eq) + coutAffinites(eq, aff) : cout;
const jamaisEnsemble = (eq: Joueur[][], aff: TableAff) =>
  eq.some(t => t.some((j, i) => t.slice(i + 1).some(k => aff.get(j.n)?.get(k.n) === -2)));

// ---------- fonctions de coût (plus bas = meilleur) ----------
function coutNiveau(eq: Joueur[][]): number {
  const tous = eq.flat();
  if (!tous.length) return 0;
  const mu = somme(tous.map(j => j.niveau)) / tous.length;
  let c = 0;
  for (const t of eq) if (t.length) c += 50 * (moy(t) - mu) ** 2;
  return c;
}

function coutEquilibre(eq: Joueur[][]): number {
  const tous = eq.flat();
  const n = tous.length;
  if (!n) return 0;
  const W = tous.filter(j => j.genre === 2).length;
  let c = coutNiveau(eq);
  for (const t of eq) {
    if (!t.length) continue;
    // passeurs : un « rôle principal » par équipe, à défaut un « si besoin »
    const n2 = t.filter(j => j.passeur === 2).length;
    const n1 = t.filter(j => j.passeur === 1).length;
    if (n2 === 0) c += n1 > 0 ? 12 : 100;
    if (n2 > 1) c += 4 * (n2 - 1);
    // joueurs les plus faibles : jamais deux débutants ensemble, éviter les niveaux 2 groupés
    const deb = t.filter(j => j.niveau <= 1).length;
    if (deb > 1) c += 60 * (deb * (deb - 1)) / 2;
    const faibles = t.filter(j => j.niveau <= 2).length;
    if (faibles > 1) c += 6 * (faibles * (faibles - 1)) / 2;
    // pas de débutant dans une équipe de 3
    if (t.length <= MIN_EQUIPE) c += PENALITE_DEBUTANT_A_3 * deb;
    // genres répartis à proportion de la taille de l'équipe
    const w = t.filter(j => j.genre === 2).length;
    c += 6 * (w - (W * t.length) / n) ** 2;
  }
  return c;
}

/** Règles du match de compétition (par équipe) : une fille, un passeur, de préférence « rôle principal ». */
export const PENALITE_MATCH_FILLE = 10;
export const PENALITE_MATCH_PASSEUR = 10;
export const PENALITE_MATCH_PASSEUR_SECOURS = 4;
const PENALITE_HORS_CLUB = 8;        // < fille/passeur manquants, > passeur « si besoin » seulement
function coutMatch(eq: Joueur[][]): number {
  let c = 0;
  for (const t of eq) {
    if (!t.some(j => j.genre === 2)) c += PENALITE_MATCH_FILLE;
    if (!t.some(j => j.passeur > 0)) c += PENALITE_MATCH_PASSEUR;
    else if (!t.some(j => j.passeur === 2)) c += PENALITE_MATCH_PASSEUR_SECOURS;
  }
  return c;
}

// ---------- recherche : tirage aléatoire + échanges qui n'aggravent pas le coût ----------
function resoudre(
  base: Joueur[][], libres: Joueur[], cout: (eq: Joueur[][]) => number,
  rng: () => number, essais = 12, iterations = 1500,
): Joueur[][] {
  if (!libres.length || !base.length) return base.map(t => t.slice());
  const modifiables = new Set(libres.map(j => j.n));
  let meilleur: Joueur[][] = base;
  let meilleurCout = Infinity;
  for (let e = 0; e < essais; e++) {
    const eq = base.map(t => t.slice());
    remplir(eq, libres, rng);
    let c = cout(eq);
    for (let it = 0; it < iterations; it++) {
      const a = Math.floor(rng() * eq.length);
      const b = Math.floor(rng() * eq.length);
      if (a === b || !eq[a].length || !eq[b].length) continue;
      const ia = Math.floor(rng() * eq[a].length);
      const ib = Math.floor(rng() * eq[b].length);
      const ja = eq[a][ia], jb = eq[b][ib];
      if (!modifiables.has(ja.n) || !modifiables.has(jb.n)) continue;
      eq[a][ia] = jb; eq[b][ib] = ja;
      const c2 = cout(eq);
      if (c2 <= c) c = c2; else { eq[a][ia] = ja; eq[b][ib] = jb; }
    }
    if (c < meilleurCout) { meilleurCout = c; meilleur = eq; }
  }
  return meilleur;
}

// ---------- modes ----------
function equilibre(equipes: Joueur[][], libres: Joueur[], nonPlaces: Joueur[], aff: TableAff, rng: () => number): Joueur[][] {
  const deja = equipes.reduce((a, t) => a + t.length, 0);
  const capacite = Math.max(0, MAX_EQUIPE * equipes.length - deja);
  if (libres.length > capacite) {
    // trop de monde : on garde en priorité les passeurs, les remplaçants sont tirés au hasard
    const ordre = melanger(libres, rng).sort((a, b) => (b.passeur > 0 ? 1 : 0) - (a.passeur > 0 ? 1 : 0));
    nonPlaces.push(...ordre.slice(capacite));
    libres = ordre.slice(0, capacite);
  }
  return resoudre(equipes, libres, avecAffinites(coutEquilibre, aff), rng);
}

/**
 * Équipes libres au compte impossible (v39) : `prets` joueurs sont pris un par un dans les plus grandes équipes (12 joueurs en 3 équipes
 * de 4 : un par équipe, pour jouer à 4 équipes de 3). On essaie les différents choix et on garde les équipes les mieux équilibrées.
 */
function avecPrets(base: Joueur[][], libres: Joueur[], prets: number, aff: TableAff, rng: () => number): Joueur[][] {
  const cout = avecAffinites(coutEquilibre, aff), vus = new Set<string>();
  const essais: { eq: Joueur[][]; pris: Joueur[]; c: number }[] = [];
  for (let e = 0; e < 400; e++) {
    const eq = base.map(t => t.slice()), pris: Joueur[] = [];
    for (let p = 0; p < prets; p++) {
      const m = Math.max(...eq.map(t => t.length)), g = melanger(eq.filter(t => t.length === m), rng)[0];
      pris.push(...g.splice(Math.floor(rng() * g.length), 1));
    }
    const cle = pris.map(j => j.n).sort().join('|');
    if (vus.has(cle)) continue;
    vus.add(cle);
    essais.push({ eq, pris, c: cout(resoudre(eq, [...libres, ...pris], cout, rng, 1, 100)) });
  }
  let mieux: Joueur[][] = [], cMieux = Infinity;
  for (const x of essais.sort((a, b) => a.c - b.c).slice(0, 8)) {
    const r = resoudre(x.eq, [...libres, ...x.pris], cout, rng, 4), c = cout(r);
    if (c < cMieux) { cMieux = c; mieux = r; }
  }
  return mieux;
}

/**
 * Compétition : terrain 1 = match Blocklieu (équipe 0) contre AceCules (équipe 1), 4 joueurs par équipe.
 * Si un groupe est incomplet, des joueurs sans équipe de compétition complètent. Chaque équipe aligne
 * ses joueurs les plus forts, après les règles fille et passeur. Les autres joueurs se répartissent sur les terrains suivants en mode Équilibré.
 */
function competition(equipes: Joueur[][], libres: Joueur[], nonPlaces: Joueur[], aff: TableAff, rng: () => number): Joueur[][] {
  const clubs: Club[] = ['Blocklieu', 'AceCules'];
  let reste = libres.slice();
  const sel: Joueur[][] = [[], []];
  for (let t = 0; t < 2; t++) {
    const besoin = Math.max(0, TAILLE_MATCH - equipes[t].length);
    const pris = melanger(reste.filter(j => j.club === clubs[t]), rng).slice(0, besoin);
    sel[t].push(...pris);
    reste = reste.filter(j => !pris.includes(j));
  }
  // le terrain 1 est toujours en 4 contre 4 : d'abord des joueurs sans club, puis, s'il en manque,
  // des joueurs de l'autre club
  for (const filtre of [(j: Joueur) => j.club === null, () => true]) {
    for (let t = 0; t < 2; t++) {
      const besoin = Math.max(0, TAILLE_MATCH - equipes[t].length - sel[t].length);
      const pris = melanger(reste.filter(filtre), rng).slice(0, besoin);
      sel[t].push(...pris);
      reste = reste.filter(j => !pris.includes(j));
    }
  }
  // Ajuster les deux équipes du match en remplaçant un joueur par un autre (même club, ou sans club) :
  // au moins une fille par équipe, un passeur par équipe (« rôle principal » avant « si besoin »),
  // puis les joueurs les plus forts de chaque côté (pas d'équilibrage) ; les affinités départagent.
  // Un joueur sans club ne prend la place d'un joueur du club que pour apporter une fille ou un passeur manquants.
  const ecart = () => {
    const eq = [[...equipes[0], ...sel[0]], [...equipes[1], ...sel[1]]];
    let horsClub = 0;
    for (let t = 0; t < 2; t++) {
      // places tenues par un joueur sans club alors qu'un joueur du club attend
      horsClub += Math.min(sel[t].filter(j => j.club !== clubs[t]).length, reste.filter(j => j.club === clubs[t]).length);
    }
    return coutMatch(eq) + PENALITE_HORS_CLUB * horsClub
      - (moy(eq[0]) + moy(eq[1])) + coutAffinites(eq, aff) / 50;
  };
  let c = ecart();
  for (let it = 0; it < 600; it++) {
    const t = rng() < 0.5 ? 0 : 1;
    if (!sel[t].length) continue;
    const i = Math.floor(rng() * sel[t].length);
    const sortant = sel[t][i];
    const cands = reste.filter(j => j.club === clubs[t] || j.club === null || j.club === sortant.club);
    if (!cands.length) continue;
    const entrant = cands[Math.floor(rng() * cands.length)];
    const k = reste.indexOf(entrant);
    sel[t][i] = entrant; reste[k] = sortant;
    const c2 = ecart();
    if (c2 <= c) c = c2; else { sel[t][i] = sortant; reste[k] = entrant; }
  }
  equipes[0].push(...sel[0]);
  equipes[1].push(...sel[1]);

  // autres terrains : équipes de 4, sinon 3, 5 puis 6 (choisirTerrains) ; s'il reste moins de 6 joueurs
  // (pas de quoi faire deux équipes de 3), ils sont remplaçants sur le match
  const fixesAutres = equipes.slice(2);
  const nAutres = reste.length + fixesAutres.reduce((a, t) => a + t.length, 0);
  const terrainsFixes = fixesAutres.reduce((m, t, i) => (t.length ? Math.floor(i / 2) + 1 : m), 0);
  const nb = fixesAutres.length && nAutres >= 2 * MIN_EQUIPE
    ? choisirTerrains(nAutres, fixesAutres.length / 2, terrainsFixes)
    : terrainsFixes;
  const autres = fixesAutres.slice(0, 2 * nb);
  if (!autres.length) {
    nonPlaces.push(...reste);
    return [equipes[0], equipes[1]];
  }
  // autres terrains : mêmes règles que le mode Équilibré (passeurs, débutants, niveaux, genres, affinités)
  return [equipes[0], equipes[1], ...equilibre(autres, reste, nonPlaces, aff, rng)];
}

// ---------- messages : génériques, jamais de niveau ni de nom ----------
const debutantA3 = (t: Joueur[]) => t.length > 0 && t.length <= MIN_EQUIPE && t.some(j => j.niveau <= 1);
function diagnostics(eq: Joueur[][], nonPlaces: Joueur[], mode: Mode, aff: TableAff): string[] {
  const av: string[] = [];
  const pl = (n: number, s: string, p: string) => (n > 1 ? p : s);
  if (nonPlaces.length && mode === 'competition' && eq.length === 2 && nonPlaces.length < 2 * MIN_EQUIPE) {
    av.push(`${nonPlaces.length} ${pl(nonPlaces.length, 'joueur remplaçant', 'joueurs remplaçants')} sur le match : pas assez pour ouvrir un autre terrain (deux équipes de 3).`);
  } else if (nonPlaces.length) {
    av.push(`${nonPlaces.length} ${pl(nonPlaces.length, 'joueur', 'joueurs')} sans équipe (remplaçant) : trop nombreux pour les terrains disponibles.`);
  }
  if (eq.some(t => t.length > 0 && t.length < MIN_EQUIPE)) av.push('Une équipe a moins de 3 joueurs.');
  if (eq.some(t => t.length > MAX_EQUIPE)) av.push('Une équipe dépasse 6 joueurs.');
  const actives = eq.filter(t => t.length);
  if (mode === 'competition') {
    if (eq.length >= 2 && (eq[0].length < TAILLE_MATCH || eq[1].length < TAILLE_MATCH)) {
      av.push('Match incomplet : pas assez de joueurs pour deux équipes de 4.');
    }
    const match = eq.slice(0, 2).filter(t => t.length);
    if (match.some(t => !t.some(j => j.genre === 2))) av.push('Une équipe du match n’a pas de fille.');
    if (match.some(t => !t.some(j => j.passeur > 0))) av.push('Une équipe du match n’a pas de passeur.');
    if (eq.slice(2).some(t => t.length && !t.some(j => j.passeur > 0))) av.push('Une équipe des autres terrains n’a pas de passeur.');
    if (eq.slice(2).some(debutantA3)) av.push('Une règle de répartition n’a pas pu être respectée.');
  } else {
    if (actives.some(t => !t.some(j => j.passeur > 0))) av.push('Une équipe n’a pas de passeur.');
    const w = actives.map(t => t.filter(j => j.genre === 2).length);
    const regle = actives.some(t => t.filter(j => j.niveau <= 1).length > 1)
      || actives.some(debutantA3)
      || (w.length > 0 && Math.max(...w) - Math.min(...w) > 1);
    if (regle) av.push('Une règle de répartition n’a pas pu être respectée.');
  }
  if (jamaisEnsemble(eq, aff)) av.push('Deux joueurs à ne jamais mettre ensemble sont dans la même équipe.');
  return av;
}

// ---------- point d'entrée ----------
export function generer(e: Entree): Sortie {
  const rng = e.rng ?? Math.random;
  const C = Math.max(1, Math.floor(e.terrains));
  const k = 2 * C;
  const noms = new Set(e.joueurs.map(j => j.n));
  if (noms.size !== e.joueurs.length) throw new Error('Noms en double');

  const fixes = e.fixes ?? {};
  const equipes: Joueur[][] = Array.from({ length: k }, () => []);
  const libres: Joueur[] = [];
  for (const j of e.joueurs) {
    const t = fixes[j.n];
    if (Number.isInteger(t) && t >= 0 && t < k) equipes[t].push(j); else libres.push(j);
  }
  const nonPlaces: Joueur[] = [];
  const aff = tableAffinites(e.affinites, noms);
  let resultat: Joueur[][];
  if (e.mode === 'competition') {
    resultat = competition(equipes, libres, nonPlaces, aff, rng);
  } else {
    // terrains selon la taille des équipes (4, puis 3, 5, 6), sans retirer ceux où Nico a déjà placé des joueurs
    const terrainsFixes = equipes.reduce((m, t, i) => (t.length ? Math.floor(i / 2) + 1 : m), 0);
    const nb = e.exact ? C : choisirTerrains(e.joueurs.length, C, terrainsFixes);
    const base = equipes.slice(0, 2 * nb);
    resultat = e.prets ? avecPrets(base, libres, e.prets, aff, rng) : equilibre(base, libres, nonPlaces, aff, rng);
  }

  const tri = (a: string, b: string) => a.localeCompare(b, 'fr');
  return {
    terrains: resultat.length / 2,
    equipes: resultat.map(t => t.map(j => j.n).sort(tri)),
    nonPlaces: nonPlaces.map(j => j.n).sort(tri),
    avertissements: diagnostics(resultat, nonPlaces, e.mode, aff),
  };
}
