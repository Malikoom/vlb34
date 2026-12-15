// Tests de la lecture du classement (HTML synthétique) : node --experimental-strip-types --test supabase/functions/classement/lecture.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lireClassement } from './lecture.ts';

const page = (ent: string) => `<html><body><select><option>VLB34/BLOCKLIEU</option></select><table><tr><td>
<h2>Championnat 2027 - Mixte 4x4</h2><b>Niveau 3 - Poule 1</b>
<table><tr><th></th><th>Equipes</th><th>Joué</th><th>Gagné</th><th>Perdu</th><th>Forfait</th>${ent}<th>Diff. Sets</th><th>Diff. Pts</th></tr>
<tr><td><img></td><td>01. AUTRE/EQUIPE</td><td>6</td><td>6</td><td>0</td><td>0</td><td>18</td><td>12</td><td>90</td></tr></table>
<b>Niveau 3 - Poule 2</b>
<table class="x"><tr><th></th><th>Equipes</th><th>Joué</th><th>Gagné</th><th>Perdu</th><th>Forfait</th>${ent}<th>Diff.&nbsp;Sets</th><th>Diff. Pts</th></tr>
<tr><td><img src="a.png"></td><td>01. CLAPIERS/FLYING CATS</td><td>6</td><td>6</td><td>0</td><td>0</td><td>18</td><td>14</td><td>120</td></tr>
<tr><td><img src="a.png"></td><td>08. VLB34/BLOCKLIEU</td><td>6</td><td>0</td><td>6</td><td>0</td><td>8</td><td>-10</td><td>-85</td></tr>
</table></td></tr></table></body></html>`;

test('lit la poule qui contient notre équipe', () => {
  const L = lireClassement(page('<th>TotalT</th>'), 'VLB34/BLOCKLIEU');
  assert.equal(L.length, 2);
  assert.deepEqual(L[1], { rang: 8, equipe: 'VLB34/BLOCKLIEU', j: 6, g: 0, p: 6, f: 0, pts: 8, ds: -10, dp: -85, nous: true });
  assert.equal(L[0].nous, false);
});
test('en-tête « Total T » scindé', () => {
  const L = lireClassement(page('<th>Total<br>T</th>'), 'VLB34/BLOCKLIEU');
  assert.equal(L[1].pts, 8);
});
test('équipe absente : erreur', () => {
  assert.throws(() => lireClassement(page('<th>TotalT</th>'), 'VLB34/ACE-CULES'), /absente/);
});

// ---- Résultats par journée ----
import { lireJournees } from './lecture.ts';
const ligne = (d: string, s: string, e: string, sets: string) =>
  `<tr><td><img src="l.png"><br>${d}<br>${s}<br>${e}<br><img src="l.png"><br><i>${sets}</i></td></tr>`;
const pageRes = `<html><body><select><option>VLB34/BLOCKLIEU</option></select><div id="c">
<h2>Championnat 2027 - Masculin 4x4</h2><h2>Niveau 3 - Poule 2</h2>
<table><tr><th>1e Journée</th></tr><tr><td>----</td></tr>${ligne('<b>AUTRE/A</b>', '3-0', 'AUTRE/B', '25-1 25-2 25-3')}</table>
<h2>Championnat 2027 - Mixte 4x4</h2><h2>Niveau 3 - Poule 1</h2>
<table><tr><th>1e Journée</th></tr>${ligne('<b>X/1</b>', '3-0', 'X/2', '25-1 25-2 25-3')}</table>
<h2>Niveau 3 - Poule 2</h2>
<table><tr><th>2e Journ&eacute;e</th></tr><tr><td>-</td></tr>
${ligne('<b>OLAP/Service Compris</b>', '3-2', 'VLB34/BLOCKLIEU', '25-20 20-25 25-23 22-25 15-12')}
${ligne('CLAPIERS/Les brigands', '1-3', '<b>VLM Pampams</b>', '20-25 25-22 18-25 19-25')}
${ligne('<b>VCCV/VAMOS</b>', '0-0', 'CLAPIERS/Flying Cats', 'Forfait CLAPIERS/Flying Cats')}</table>
<table><tr><th>1<sup>e</sup>&nbsp;Journée</th></tr>${ligne('<b>CLAPIERS/Flying Cats</b>', '3-2', 'VLB34/BLOCKLIEU', '25-20 20-25 25-23 22-25 15-12')}</table>
<h2>Niveau 4 - Poule 1</h2>
<table><tr><th>1e Journée</th></tr>${ligne('<b>Y/1</b>', '3-0', 'Y/2', '25-1 25-2 25-3')}</table>
</div></body></html>`;

test('journées de la poule de notre équipe, triées', () => {
  const J = lireJournees(pageRes, 'VLB34/BLOCKLIEU');
  assert.deepEqual(J.map(j => j.journee), [1, 2]);
  assert.equal(J[1].matchs.length, 3);
  assert.deepEqual(J[1].matchs[0], { dom: 'OLAP/Service Compris', ext: 'VLB34/BLOCKLIEU', sd: 3, se: 2, sets: '25-20 20-25 25-23 22-25 15-12', forfait: false, nous: true });
  assert.equal(J[1].matchs[1].nous, false);
  assert.equal(J[1].matchs[2].forfait, true);
  assert.equal(J[0].matchs[0].dom, 'CLAPIERS/Flying Cats');
});
test('résultats : équipe absente', () => {
  assert.throws(() => lireJournees(pageRes, 'VLB34/ACE-CULES'), /absente/);
});
