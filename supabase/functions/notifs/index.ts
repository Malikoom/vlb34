// Edge Function « notifs » : envoi des notifications push (Web Push, gratuit, sans service tiers payant).
// - { quoi: 'cle' } : renvoie la clé publique VAPID (créée et gardée en base au premier appel, table push_cles).
// - sinon : vide la file notifs_file (remplie par les déclencheurs SQL et le rappel quotidien, voir migration v21).
//   Appeler la fonction n'envoie que ce qui est déjà en file : pas de contrôle d'accès, verify_jwt = false.
// Abonnements expirés (404 / 410) : supprimés.
import { createClient } from 'npm:@supabase/supabase-js@2';
import * as webpush from 'jsr:@negrel/webpush@0.5.0';

const CONTACT = 'https://malikoom.github.io/vlb34/';
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'apikey, content-type, authorization, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const rep = (corps: unknown, status = 200) =>
  new Response(JSON.stringify(corps), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });

let cles: { publique: string; paire: CryptoKeyPair } | null = null;
async function lesCles() {
  if (cles) return cles;
  const { data, error } = await db.from('push_cles').select('publique, jwk').eq('id', 1).maybeSingle();
  if (error) throw error;
  if (data) {
    cles = { publique: data.publique, paire: await webpush.importVapidKeys(data.jwk) };
    return cles;
  }
  const paire = await webpush.generateVapidKeys({ extractable: true });
  const jwk = await webpush.exportVapidKeys(paire);
  const publique = await webpush.exportApplicationServerKey(paire);
  // insert sans écraser : si deux appels simultanés créent une paire, la première gagne
  await db.from('push_cles').upsert({ id: 1, publique, jwk }, { onConflict: 'id', ignoreDuplicates: true });
  cles = null;
  return await lesCles();
}

async function envoyer() {
  const { paire } = await lesCles();
  const serveur = await webpush.ApplicationServer.new({ contactInformation: CONTACT, vapidKeys: paire });
  let total = 0, ok = 0;
  const morts: string[] = [];
  for (let tour = 0; tour < 10; tour++) {
    const { data: lot, error } = await db.rpc('notifs_a_envoyer', { p_max: 20 });
    if (error) throw error;
    if (!lot || !lot.length) break;
    for (const n of lot) {
      const msg = JSON.stringify({ titre: n.titre, corps: n.corps, url: n.url, tag: n.tag });
      const res = await Promise.allSettled(n.abos.map((a: any) =>
        serveur.subscribe(a).pushTextMessage(msg, { ttl: 24 * 3600, urgency: webpush.Urgency.High })));
      let nOk = 0, nKo = 0;
      res.forEach((r, i) => {
        total++;
        if (r.status === 'fulfilled') { ok++; nOk++; return; }
        nKo++;
        const st = (r.reason as any)?.response?.status;
        if (st === 404 || st === 410) morts.push(n.abos[i].endpoint);
        else console.warn('push KO', st, String((r.reason as any)?.message || r.reason).slice(0, 200));
      });
      await db.from('notifs_file').update({ bilan: { ok: nOk, ko: nKo } }).eq('id', n.id);
    }
  }
  if (morts.length) await db.from('push_abonnements').delete().in('endpoint', morts);
  return { envoyes: ok, tentes: total, expires: morts.length };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return rep({ erreur: 'Méthode non autorisée' }, 405);
  let b: any = {};
  try { b = await req.json(); } catch (_) { /* corps vide : envoi */ }
  try {
    if (b?.quoi === 'cle') return rep({ cle: (await lesCles()).publique });
    return rep(await envoyer());
  } catch (e) {
    console.error(e);
    return rep({ erreur: 'Envoi impossible' }, 500);
  }
});
