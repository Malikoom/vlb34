// Tests du moteur avec des joueurs synthétiques (aucune donnée réelle).
// Lancer : node --experimental-strip-types --test supabase/functions/equipes/moteur.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generer, choisirTerrains, placerFormees, type Joueur, type Club } from './moteur.ts';

function prng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function jeu(n: number, seed = 1, opts: { bleu?: number; ace?: number } = {}): Joueur[] {
  const r = prng(seed);
  const js: Joueur[] = [];
  for (let i = 1; i <= n; i++) {
    const club: Club = i <= (opts.bleu ?? 0) ? 'Blocklieu' : i <= (opts.bleu ?? 0) + (opts.ace ?? 0) ? 'AceCules' : null;
    const niveau = i <= 3 ? 1 : 2 + Math.floor(r() * 4);
    js.push({
      n: 'J' + i, niveau,
      genre: r() < 0.35 ? 2 : 1,
      passeur: (r() < 0.2 ? 2 : r() < 0.3 ? 1 : 0) as 0 | 1 | 2,
      club,
    });
  }
  return js;
}

test('choisirTerrains', () => {
  assert.equal(choisirTerrains(8, 3), 1);
  assert.equal(choisirTerrains(10, 3), 1);          // 5c5 plutôt que 3c3 + 2c2
  assert.equal(choisirTerrains(12, 3), 2);          // 3 plutôt que 6
  assert.equal(choisirTerrains(16, 3), 2);
  assert.equal(choisirTerrains(18, 3), 2);          // 5+5+4+4 : des équipes de 4 plutôt que six équipes de 3
  assert.equal(choisirTerrains(20, 3), 3);          // 4+4+3+3+3+3 plutôt que 5+5+5+5
  assert.equal(choisirTerrains(24, 3), 3);          // 3 matchs en 4 contre 4
  assert.equal(choisirTerrains(24, 2), 2);
  assert.equal(choisirTerrains(13, 3), 2);
  assert.equal(choisirTerrains(25, 3), 3);
  assert.equal(choisirTerrains(40, 3), 3);
  assert.equal(choisirTerrains(30, 2), 2);
  assert.equal(choisirTerrains(30, 1), 1);
  assert.equal(choisirTerrains(0, 3), 1);
  assert.equal(choisirTerrains(8, 3, 3), 3);        // joueurs déjà placés sur le terrain 3
});

test('équilibré : chacun placé une fois, tailles à 1 près, ≤ 6', () => {
  for (let seed = 1; seed <= 30; seed++) {
    const n = 9 + (seed % 28);
    const C = choisirTerrains(n, 3);
    const r = generer({ joueurs: jeu(n, seed), terrains: C, mode: 'equilibre', rng: prng(seed) });
    const tous = [...r.equipes.flat(), ...r.nonPlaces];
    assert.equal(new Set(tous).size, n);
    assert.equal(tous.length, n);
    assert.equal(r.equipes.length, 2 * C);
    const tailles = r.equipes.map(t => t.length);
    assert.ok(Math.max(...tailles) - Math.min(...tailles) <= 1, `tailles ${tailles} n=${n}`);
    assert.ok(Math.max(...tailles) <= 6);
    assert.equal(r.nonPlaces.length, 0);
  }
});

test('équilibré : trois débutants jamais ensemble, un passeur par équipe quand possible', () => {
  let pb = 0, sansPasseur = 0, total = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const js = jeu(30, seed);
    const r = generer({ joueurs: js, terrains: 3, mode: 'equilibre', rng: prng(seed) });
    const par = new Map(js.map(j => [j.n, j]));
    for (const t of r.equipes) {
      total++;
      if (t.filter(n => par.get(n)!.niveau <= 1).length > 1) pb++;
      if (!t.some(n => par.get(n)!.passeur > 0)) sansPasseur++;
    }
  }
  assert.equal(pb, 0);
  assert.ok(sansPasseur / total < 0.15, `sans passeur ${sansPasseur}/${total}`);
});

test('équilibré : joueurs fixés respectés', () => {
  const js = jeu(20, 5);
  const r = generer({ joueurs: js, terrains: 2, mode: 'equilibre', fixes: { J4: 3, J5: 0 }, rng: prng(9) });
  assert.ok(r.equipes[3].includes('J4'));
  assert.ok(r.equipes[0].includes('J5'));
});

test('équilibré : trop de joueurs → remplaçants', () => {
  const r = generer({ joueurs: jeu(30, 2), terrains: 1, mode: 'equilibre', rng: prng(2) });
  assert.equal(r.equipes.flat().length, 12);
  assert.equal(r.nonPlaces.length, 18);
  assert.ok(r.avertissements.some(a => a.includes('remplaçant')));
});

test('compétition : terrain 1 Blocklieu contre AceCules, 4 par équipe', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const js = jeu(30, seed, { bleu: 6, ace: 5 });
    const r = generer({ joueurs: js, terrains: 3, mode: 'competition', rng: prng(seed) });
    const par = new Map(js.map(j => [j.n, j]));
    assert.equal(r.equipes[0].length, 4);
    assert.equal(r.equipes[1].length, 4);
    // jamais un joueur de l'autre club ; un joueur sans club seulement s'il manque une fille ou un passeur au club
    for (const [t, club] of [[0, 'Blocklieu'], [1, 'AceCules']] as const) {
      assert.ok(r.equipes[t].every(n => [club, null].includes(par.get(n)!.club)));
      const groupe = js.filter(j => j.club === club);
      if (groupe.some(j => j.genre === 2) && groupe.some(j => j.passeur > 0)) {
        assert.ok(r.equipes[t].every(n => par.get(n)!.club === club), `seed ${seed} équipe ${t}`);
      }
    }
    const tous = [...r.equipes.flat(), ...r.nonPlaces];
    assert.equal(new Set(tous).size, 30);
  }
});

test('compétition : groupe incomplet complété par des joueurs sans club', () => {
  const js = jeu(20, 3, { bleu: 5, ace: 2 });
  const r = generer({ joueurs: js, terrains: 2, mode: 'competition', rng: prng(3) });
  const par = new Map(js.map(j => [j.n, j]));
  assert.equal(r.equipes[0].length, 4);
  assert.equal(r.equipes[1].length, 4);
  assert.ok(r.equipes[1].filter(n => par.get(n)!.club === 'AceCules').length === 2);
  assert.ok(r.equipes[1].every(n => par.get(n)!.club !== 'Blocklieu'));
});

test('compétition : un seul terrain, les autres sont remplaçants', () => {
  const js = jeu(16, 4, { bleu: 5, ace: 5 });
  const r = generer({ joueurs: js, terrains: 1, mode: 'competition', rng: prng(4) });
  assert.equal(r.equipes.length, 2);
  assert.equal(r.nonPlaces.length, 8);
});

test('les avertissements ne contiennent ni nom ni niveau', () => {
  const js = jeu(9, 6);
  const r = generer({ joueurs: js, terrains: 2, mode: 'equilibre', rng: prng(6) });
  for (const a of r.avertissements) {
    assert.ok(!/J\d+/.test(a));
    assert.ok(!/niveau/i.test(a));
  }
});

test('noms en double refusés', () => {
  const j = jeu(4, 1);
  j[1].n = j[0].n;
  assert.throws(() => generer({ joueurs: j, terrains: 1, mode: 'equilibre' }));
});

// ---------- affinités (paires synthétiques) ----------
const ensemble = (r: { equipes: string[][] }, a: string, b: string) => r.equipes.some(t => t.includes(a) && t.includes(b));

test('affinités : sans paire, résultat identique à avant', () => {
  for (let seed = 1; seed <= 10; seed++) {
    const a = generer({ joueurs: jeu(24, seed), terrains: 2, mode: 'equilibre', rng: prng(seed) });
    const b = generer({ joueurs: jeu(24, seed), terrains: 2, mode: 'equilibre', rng: prng(seed), affinites: [] });
    assert.deepEqual(a, b);
  }
});

test('affinités : « jamais ensemble » (-2) respecté en équilibré', () => {
  for (let seed = 1; seed <= 30; seed++) {
    const affinites = [{ a: 'J5', b: 'J6', poids: -2 }, { a: 'J7', b: 'J8', poids: -2 }, { a: 'J5', b: 'J9', poids: -2 }];
    const r = generer({ joueurs: jeu(12, seed), terrains: 1, mode: 'equilibre', rng: prng(seed), affinites });
    for (const { a, b } of affinites) assert.ok(!ensemble(r, a, b), `seed ${seed} : ${a} et ${b} ensemble`);
    assert.ok(!r.avertissements.some(x => x.includes('jamais')));
  }
});

test('affinités : +1 rapproche, -1 éloigne (à règles égales)', () => {
  let avecPlus = 0, sansPlus = 0, avecMoins = 0, sansMoins = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const base = { joueurs: jeu(24, seed), terrains: 2, mode: 'equilibre' as const };
    const sans = generer({ ...base, rng: prng(seed) });
    const plus = generer({ ...base, rng: prng(seed), affinites: [{ a: 'J10', b: 'J11', poids: 1 }] });
    const moins = generer({ ...base, rng: prng(seed), affinites: [{ a: 'J12', b: 'J13', poids: -1 }] });
    if (ensemble(sans, 'J10', 'J11')) sansPlus++;
    if (ensemble(plus, 'J10', 'J11')) avecPlus++;
    if (ensemble(sans, 'J12', 'J13')) sansMoins++;
    if (ensemble(moins, 'J12', 'J13')) avecMoins++;
  }
  assert.ok(avecPlus > sansPlus, `+1 : ${avecPlus} vs ${sansPlus}`);
  assert.ok(avecMoins < sansMoins, `-1 : ${avecMoins} vs ${sansMoins}`);
});

test('affinités : les règles restent prioritaires (+1 entre deux débutants ignoré)', () => {
  for (let seed = 1; seed <= 20; seed++) {
    // J1, J2, J3 sont débutants (niveau 1) dans jeu()
    const r = generer({ joueurs: jeu(18, seed), terrains: 2, mode: 'equilibre', rng: prng(seed), affinites: [{ a: 'J1', b: 'J2', poids: 1 }] });
    assert.ok(!ensemble(r, 'J1', 'J2'), `seed ${seed}`);
  }
});

test('affinités : paires inconnues, en double ou poids invalide ignorés', () => {
  const r = generer({
    joueurs: jeu(12, 3), terrains: 1, mode: 'equilibre', rng: prng(3),
    affinites: [{ a: 'Xx', b: 'J1', poids: -2 }, { a: 'J4', b: 'J4', poids: -2 }, { a: 'J4', b: 'J5', poids: 7 }],
  });
  assert.equal(r.equipes.flat().length, 12);
});

test('affinités : -2 forcé par Nico (joueurs fixés) → avertissement générique', () => {
  const r = generer({
    joueurs: jeu(12, 4), terrains: 1, mode: 'equilibre', rng: prng(4),
    fixes: { J5: 0, J6: 0 }, affinites: [{ a: 'J5', b: 'J6', poids: -2 }],
  });
  assert.ok(ensemble(r, 'J5', 'J6'));
  const av = r.avertissements.find(x => x.includes('jamais'));
  assert.ok(av && !/J\d+/.test(av));
});

test('affinités : -2 respecté en compétition (match et autres terrains)', () => {
  for (let seed = 1; seed <= 20; seed++) {
    // J1..J6 Blocklieu (6 pour 4 places), J7..J11 AceCules, le reste sans club
    const affinites = [{ a: 'J2', b: 'J3', poids: -2 }, { a: 'J20', b: 'J21', poids: -2 }];
    const r = generer({ joueurs: jeu(30, seed, { bleu: 6, ace: 5 }), terrains: 3, mode: 'competition', rng: prng(seed), affinites });
    for (const { a, b } of affinites) assert.ok(!ensemble(r, a, b), `seed ${seed} : ${a} et ${b} ensemble`);
  }
});

// ---------- compétition : fille et passeur dans chaque équipe du match ----------
const J = (n: string, club: Club, genre: 1 | 2, passeur: 0 | 1 | 2, niveau = 3): Joueur => ({ n, club, genre, passeur, niveau });

test('compétition : une fille par équipe du match quand le club en a une', () => {
  for (let seed = 1; seed <= 30; seed++) {
    const js = [
      J('B1', 'Blocklieu', 1, 2), J('B2', 'Blocklieu', 1, 0), J('B3', 'Blocklieu', 1, 0), J('B4', 'Blocklieu', 1, 0),
      J('B5', 'Blocklieu', 1, 0), J('B6', 'Blocklieu', 2, 0, 2),
      J('A1', 'AceCules', 1, 2), J('A2', 'AceCules', 1, 0), J('A3', 'AceCules', 1, 0), J('A4', 'AceCules', 1, 0),
      J('A5', 'AceCules', 2, 0, 2), ...jeu(10, seed).map(j => ({ ...j, n: 'X' + j.n })),
    ];
    const r = generer({ joueurs: js, terrains: 2, mode: 'competition', rng: prng(seed) });
    assert.ok(r.equipes[0].includes('B6'), `seed ${seed}`);
    assert.ok(r.equipes[1].includes('A5'), `seed ${seed}`);
    assert.ok(r.equipes[0].every(n => n.startsWith('B')) && r.equipes[1].every(n => n.startsWith('A')));
    assert.ok(!r.avertissements.some(a => a.includes('fille')));
  }
});

test('compétition : passeur « rôle principal » prioritaire sur « si besoin »', () => {
  for (let seed = 1; seed <= 30; seed++) {
    const js = [
      J('B1', 'Blocklieu', 2, 1), J('B2', 'Blocklieu', 1, 1), J('B3', 'Blocklieu', 1, 0), J('B4', 'Blocklieu', 2, 0),
      J('B5', 'Blocklieu', 1, 0), J('B6', 'Blocklieu', 1, 2, 2),
      J('A1', 'AceCules', 2, 1), J('A2', 'AceCules', 1, 1), J('A3', 'AceCules', 1, 0), J('A4', 'AceCules', 2, 0),
      J('A5', 'AceCules', 1, 0), J('A6', 'AceCules', 1, 2, 4),
    ];
    const r = generer({ joueurs: js, terrains: 1, mode: 'competition', rng: prng(seed) });
    assert.ok(r.equipes[0].includes('B6'), `seed ${seed}`);
    assert.ok(r.equipes[1].includes('A6'), `seed ${seed}`);
  }
});

test('compétition : sans fille au club, une joueuse sans club complète l’équipe', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const js = [
      J('B1', 'Blocklieu', 1, 2), J('B2', 'Blocklieu', 1, 0), J('B3', 'Blocklieu', 1, 0), J('B4', 'Blocklieu', 1, 0), J('B5', 'Blocklieu', 1, 0),
      J('A1', 'AceCules', 2, 2), J('A2', 'AceCules', 1, 0), J('A3', 'AceCules', 1, 0), J('A4', 'AceCules', 1, 0),
      J('X1', null, 1, 0), J('X2', null, 2, 0), J('X3', null, 1, 0),
    ];
    const r = generer({ joueurs: js, terrains: 1, mode: 'competition', rng: prng(seed) });
    assert.ok(r.equipes[0].includes('X2'), `seed ${seed}`);
    assert.equal(r.equipes[0].filter(n => n.startsWith('X')).length, 1);
    assert.ok(r.equipes[0].includes('B1'));                 // le passeur reste
    assert.ok(!r.avertissements.some(a => a.includes('fille')));
  }
});

test('compétition : aucune fille disponible → avertissement générique', () => {
  const js = [
    J('B1', 'Blocklieu', 1, 2), J('B2', 'Blocklieu', 1, 0), J('B3', 'Blocklieu', 1, 0), J('B4', 'Blocklieu', 1, 0),
    J('A1', 'AceCules', 2, 2), J('A2', 'AceCules', 1, 0), J('A3', 'AceCules', 1, 0), J('A4', 'AceCules', 1, 0),
  ];
  const r = generer({ joueurs: js, terrains: 1, mode: 'competition', rng: prng(1) });
  assert.ok(r.avertissements.includes('Une équipe du match n’a pas de fille.'));
});

test('compétition : les autres terrains suivent les règles du mode Équilibré', () => {
  let sansPasseur = 0, total = 0;
  for (let seed = 1; seed <= 30; seed++) {
    // clubs sur J21..J30 ; les débutants J1..J3 (sans club) jouent sur les autres terrains
    const js = jeu(30, seed).map((j, i) => ({ ...j, club: (i >= 20 ? (i < 25 ? 'Blocklieu' : 'AceCules') : null) as Club }));
    const r = generer({ joueurs: js, terrains: 3, mode: 'competition', rng: prng(seed) });
    const par = new Map(js.map(j => [j.n, j]));
    const autres = r.equipes.slice(2);
    const tailles = autres.map(t => t.length);
    assert.ok(Math.max(...tailles) - Math.min(...tailles) <= 1, `tailles ${tailles}`);
    for (const t of autres) {
      total++;
      assert.ok(t.filter(n => par.get(n)!.niveau <= 1).length <= 1, `seed ${seed} : débutants ensemble`);
      if (!t.some(n => par.get(n)!.passeur > 0)) sansPasseur++;
    }
  }
  assert.ok(sansPasseur / total < 0.15, `sans passeur ${sansPasseur}/${total}`);
});

test('compétition : après fille et passeur, les plus forts de chaque côté (pas d’équilibrage)', () => {
  const js = [
    J('B1', 'Blocklieu', 1, 2, 4), J('B2', 'Blocklieu', 2, 0, 4), J('B3', 'Blocklieu', 1, 1, 3),
    J('B4', 'Blocklieu', 1, 1, 4), J('B5', 'Blocklieu', 1, 0, 4), J('B6', 'Blocklieu', 1, 1, 4),
    J('A1', 'AceCules', 1, 0, 4), J('A2', 'AceCules', 1, 1, 4), J('A3', 'AceCules', 2, 2, 3),
    J('X1', null, 1, 0, 2), J('X2', null, 1, 0, 4), J('X3', null, 2, 0, 3),
  ];
  const vus = new Set<string>();
  for (let seed = 1; seed <= 40; seed++) {
    const r = generer({ joueurs: js, terrains: 1, mode: 'competition', rng: prng(seed) });
    assert.ok(r.equipes[0].includes('B1') && r.equipes[0].includes('B2'), `seed ${seed}`);   // passeur 2 et fille
    assert.ok(!r.equipes[0].includes('B3'), `seed ${seed} : le niveau 3 joue alors que des 4 attendent`);
    assert.deepEqual(r.equipes[1], ['A1', 'A2', 'A3', 'X2'], `seed ${seed} : complément le plus fort`);
    r.equipes[0].forEach(n => vus.add(n));
  }
  assert.ok(['B4', 'B5', 'B6'].every(n => vus.has(n)), 'les joueurs de même niveau tournent');
});

// ---------- nombre de terrains, équipes de 3, match en 4 contre 4 ----------
test('équilibré : nombre de terrains selon la priorité 4 > 3 > 5 > 6', () => {
  for (const [n, attendu] of [[6, 1], [10, 1], [12, 2], [13, 2], [16, 2], [18, 2], [20, 3], [24, 3], [25, 3], [30, 3]] as const) {
    const r = generer({ joueurs: jeu(n, n), terrains: 3, mode: 'equilibre', rng: prng(n) });
    assert.equal(r.terrains, attendu, `n=${n}`);
    assert.equal(r.equipes.length, 2 * attendu, `n=${n}`);
    assert.ok(r.equipes.every(t => t.length >= 3 && t.length <= 6), `n=${n} : ${r.equipes.map(t => t.length)}`);
    assert.equal(r.nonPlaces.length, 0);
  }
});

test('équilibré : les terrains où Nico a placé des joueurs sont gardés', () => {
  const r = generer({ joueurs: jeu(10, 3), terrains: 3, mode: 'equilibre', fixes: { J7: 5 }, rng: prng(3) });
  assert.equal(r.terrains, 3);
  assert.ok(r.equipes[5].includes('J7'));
});

test('pas de niveau 1 dans une équipe de 3', () => {
  for (let seed = 1; seed <= 30; seed++) {
    for (const n of [7, 13, 14, 15]) {
      // autant de débutants que d'équipes de 4 : un pour 7 (4+3) et 13 (4+3+3+3), deux pour 14 et 15
      const nb = n >= 14 ? 2 : 1;
      const js = jeu(n, seed).map((j, i) => ({ ...j, niveau: i < nb ? 1 : Math.max(2, j.niveau) }));
      const r = generer({ joueurs: js, terrains: 3, mode: 'equilibre', rng: prng(seed) });
      const par = new Map(js.map(j => [j.n, j]));
      for (const t of r.equipes) {
        if (t.length <= 3) assert.ok(!t.some(x => par.get(x)!.niveau <= 1), `seed ${seed} n=${n} : ${r.equipes.map(t => t.length)}`);
      }
    }
  }
});

test('compétition : terrain 1 toujours en 4 contre 4, complété par l’autre club si besoin', () => {
  // 6 Blocklieu, 2 AceCules, personne sans club
  const js = jeu(8, 2, { bleu: 6, ace: 2 });
  const r = generer({ joueurs: js, terrains: 3, mode: 'competition', rng: prng(2) });
  assert.equal(r.terrains, 1);
  assert.equal(r.equipes[0].length, 4);
  assert.equal(r.equipes[1].length, 4);
  assert.ok(!r.avertissements.some(a => a.includes('incomplet')));
});

test('compétition : autres terrains seulement à partir de 6 joueurs restants, équipes de 4 puis 3', () => {
  for (const [n, terrains, remplacants] of [[12, 1, 4], [13, 1, 5], [14, 2, 0], [16, 2, 0], [18, 2, 0], [20, 3, 0], [24, 3, 0]] as const) {
    const r = generer({ joueurs: jeu(n, n, { bleu: 5, ace: 5 }), terrains: 3, mode: 'competition', rng: prng(n) });
    assert.equal(r.terrains, terrains, `n=${n}`);
    assert.equal(r.nonPlaces.length, remplacants, `n=${n}`);
    assert.equal(r.equipes[0].length, 4);
    assert.equal(r.equipes[1].length, 4);
    assert.ok(r.equipes.slice(2).every(t => t.length >= 3 && t.length <= 6), `n=${n} : ${r.equipes.map(t => t.length)}`);
    if (remplacants) assert.ok(r.avertissements.some(a => a.includes('sur le match')));
  }
});

// ---------- 5 niveaux (v24) ----------
/** Groupe type du club sur 5 niveaux (effectifs synthétiques) + deux invités à 2,5. */
function club5(n: number, seed: number): Joueur[] {
  const r = prng(seed * 7919);
  const sac = [1, 1, 1, ...Array(7).fill(2), ...Array(16).fill(3), ...Array(8).fill(4), ...Array(6).fill(5)]
    .map(niveau => ({ niveau, k: r() })).sort((a, b) => a.k - b.k).slice(0, n - 2).map(x => x.niveau);
  return [...sac, 2.5, 2.5].map((niveau, i) => ({
    n: 'J' + (i + 1), niveau, genre: r() < 0.35 ? 2 : 1,
    passeur: (r() < 0.25 ? 2 : r() < 0.3 ? 1 : 0) as 0 | 1 | 2, club: null,
  }));
}

test('5 niveaux : débutants séparés, équipes de force proche, invités compris', () => {
  const ecarts: number[] = [];
  for (let seed = 1; seed <= 40; seed++) {
    const js = club5(12 + (seed % 3) * 6, seed);
    const r = generer({ joueurs: js, terrains: 3, mode: 'equilibre', rng: prng(seed) });
    const par = new Map(js.map(j => [j.n, j]));
    for (const t of r.equipes) assert.ok(t.filter(n => par.get(n)!.niveau <= 1).length <= 1, `seed ${seed} : débutants ensemble`);
    const m = r.equipes.map(t => t.reduce((a, n) => a + par.get(n)!.niveau, 0) / t.length);
    ecarts.push(Math.max(...m) - Math.min(...m));
  }
  const moyen = ecarts.reduce((a, b) => a + b, 0) / ecarts.length;
  assert.ok(moyen < 0.5, `écart moyen ${moyen.toFixed(2)}`);
  assert.ok(Math.max(...ecarts) < 1, `écart max ${Math.max(...ecarts).toFixed(2)}`);
});

test('5 niveaux : les « Confirmé(e) » (5) ne sont pas regroupés dans une équipe', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const js = [5, 5, 3, 3, 3, 3, 3, 3, 2, 2].map((niveau, i) => J('J' + (i + 1), null, 1, i % 5 === 0 ? 2 : 0, niveau));
    const r = generer({ joueurs: js, terrains: 1, mode: 'equilibre', rng: prng(seed) });
    assert.ok(!ensemble(r, 'J1', 'J2'), `seed ${seed}`);
  }
});

test('5 niveaux : en compétition, un 5 est aligné avant un 4', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const js = [
      J('B1', 'Blocklieu', 2, 2, 5), J('B2', 'Blocklieu', 1, 0, 5), J('B3', 'Blocklieu', 1, 0, 5), J('B4', 'Blocklieu', 1, 0, 5), J('B5', 'Blocklieu', 1, 0, 4),
      J('A1', 'AceCules', 2, 2, 4), J('A2', 'AceCules', 1, 0, 4), J('A3', 'AceCules', 1, 0, 4), J('A4', 'AceCules', 1, 0, 4), J('A5', 'AceCules', 1, 0, 3),
    ];
    const r = generer({ joueurs: js, terrains: 1, mode: 'competition', rng: prng(seed) });
    assert.deepEqual(r.equipes[0], ['B1', 'B2', 'B3', 'B4'], `seed ${seed}`);
    assert.deepEqual(r.equipes[1], ['A1', 'A2', 'A3', 'A4'], `seed ${seed}`);
  }
});

test('24 joueurs sur 3 terrains : 3 matchs en 4 contre 4, dans les deux modes', () => {
  for (const mode of ['equilibre', 'competition'] as const) for (let seed = 1; seed <= 20; seed++) {
    const r = generer({ joueurs: jeu(24, seed, { bleu: 5, ace: 5 }), terrains: 3, mode, rng: prng(seed) });
    assert.deepEqual(r.equipes.map(t => t.length), [4, 4, 4, 4, 4, 4], `${mode} seed ${seed}`);
    assert.equal(r.nonPlaces.length, 0);
  }
});

// ---------- équipes libres (v38) ----------
const formees = (...tailles: number[]) => { let i = 0; return tailles.map(t => Array.from({ length: t }, () => 'J' + ++i)); };
/** Génère comme l'Edge Function ; renvoie les tailles et le nombre d'équipes formées restées entières. */
function libres(n: number, max: number, eq: string[][], seed = 3) {
  const { terrains, fixes, prets } = placerFormees(eq, n, max, prng(seed));
  const r = generer({ joueurs: jeu(n, seed), terrains, mode: 'equilibre', fixes, prets, exact: true, rng: prng(seed) });
  assert.equal(r.equipes.flat().length + r.nonPlaces.length, n);
  return { ...r, tailles: r.equipes.map(t => t.length), entieres: eq.filter(t => r.equipes.some(x => t.every(j => x.includes(j)))).length };
}
test('placerFormees : chaque équipe formée garde une place à elle', () => {
  const { terrains, fixes: f } = placerFormees([['A', 'B', 'C'], ['D', 'E'], ['F']], 16, 3, prng(3));
  assert.equal(terrains, 2);
  assert.equal(f.A, f.B); assert.equal(f.B, f.C); assert.equal(f.D, f.E);
  assert.equal(new Set([f.A, f.D, f.F]).size, 3);
  for (const v of Object.values(f)) assert.ok(v >= 0 && v < 4);
});
test('équipes libres : toutes les équipes formées restent entières quand le compte est bon', () => {
  for (const [n, max, t] of [[24, 3, [4, 4, 4, 4, 4, 4]], [18, 3, [3, 3, 3, 3, 3, 3]], [22, 3, [4, 4, 4]], [12, 1, [4, 4]], [16, 2, [4, 4, 4, 4]],
    [12, 3, [4, 4]], [12, 3, [2, 2, 2, 2]], [30, 3, [5, 5, 5, 5, 5, 5]], [20, 3, [3, 3, 1, 1, 1, 1]]] as [number, number, number[]][]) {
    for (let g = 1; g < 6; g++) {
      const r = libres(n, max, formees(...t), g);
      assert.equal(r.entieres, t.length, `${n} inscrits, ${t} -> ${r.tailles}`);
      assert.ok(r.tailles.every(x => x >= 3 && x <= 6), `${n} inscrits, ${t} -> ${r.tailles}`);
    }
  }
});
test('équipes libres : compte impossible, le moins de joueurs séparés', () => {
  const a = libres(13, 3, formees(4, 4, 4));   // 1 joueur libre pour la 4e équipe : 2 joueurs prêtés
  assert.deepEqual(a.tailles.slice().sort(), [3, 3, 3, 4]);
  const b = libres(15, 3, formees(3, 3, 3, 3, 3));   // nombre impair d'équipes de 3 : une seule répartie
  assert.equal(b.entieres, 4); assert.deepEqual(b.tailles.slice().sort(), [3, 4, 4, 4]);
  const c = libres(6, 1, formees(5, 1)); assert.deepEqual(c.tailles, [3, 3]);
});
test('équipes libres : 3 équipes de 4, un joueur de chacune forme la 4e, au mieux équilibrée', () => {
  for (let g = 1; g < 9; g++) {
    const js = jeu(12, g).map((j, i) => ({ ...j, niveau: [5, 4, 3, 1][i % 4], genre: null, passeur: 0 as const }));
    const eq = formees(4, 4, 4), { terrains, fixes, prets } = placerFormees(eq, 12, 3, prng(g));
    const t0 = Date.now(), r = generer({ joueurs: js, terrains, mode: 'equilibre', fixes, prets, exact: true, rng: prng(g) });
    assert.ok(Date.now() - t0 < 1000);
    assert.deepEqual(r.equipes.map(t => t.length), [3, 3, 3, 3]);
    const neuve = r.equipes.filter(t => !eq.some(f => t.every(n => f.includes(n))));
    assert.equal(neuve.length, 1);
    assert.ok(eq.every(f => neuve[0].filter(n => f.includes(n)).length === 1));
    // total 39 : le meilleur écart possible entre la plus forte et la plus faible, trouvé par essai de tous les choix
    const niv = (t: string[]) => t.reduce((a, n) => a + js.find(j => j.n === n)!.niveau, 0);
    const c = (ts: number[]) => ts.reduce((a, x) => a + (x - 9.75) ** 2, 0);
    let min = Infinity;
    for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) for (let d = 0; d < 4; d++) {
      const p = [js[a].niveau, js[4 + b].niveau, js[8 + d].niveau];
      // deux débutants ensemble : interdit par le moteur
      if (p.filter(x => x === 1).length > 1) continue;
      min = Math.min(min, c([13 - p[0], 13 - p[1], 13 - p[2], p[0] + p[1] + p[2]]));
    }
    assert.ok(c(r.equipes.map(niv)) <= min + 1e-9, `${r.equipes.map(niv)} / ${min}`);
  }
});
test('équipes libres : le moteur garde les équipes formées et complète', () => {
  const js = jeu(16, 4);
  const { terrains, fixes } = placerFormees([['J1', 'J5', 'J6'], ['J7', 'J8']], 16, 2, prng(7));
  const r = generer({ joueurs: js, terrains, mode: 'equilibre', fixes, exact: true, rng: prng(7) });
  const ou = (n: string) => r.equipes.findIndex(t => t.includes(n));
  assert.equal(ou('J1'), ou('J5')); assert.equal(ou('J5'), ou('J6')); assert.equal(ou('J7'), ou('J8'));
  assert.equal(r.equipes.flat().length, 16);
  for (const t of r.equipes) assert.ok(t.length >= 3 && t.length <= 6);
});
