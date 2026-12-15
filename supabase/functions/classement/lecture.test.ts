// Tests de la lecture du classement (HTML synthétique) : node --experimental-strip-types --test supabase/functions/classement/lecture.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lireClassement } from './lecture.ts';

const page = (ent: string) => `<html><body><table><tr><td>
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
