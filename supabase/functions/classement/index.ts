// Edge Function « classement » : classement de la poule d'une équipe, lu sur volley34.fr,
// et avec { quoi: 'journees' } les résultats de chaque journée de la poule (page Résultats).
// Cache dans classement_cache (24 h pour le classement, 6 h pour les journées) ;
// si le site ne répond pas, on renvoie la dernière version connue (perime = true).
// Données publiques : pas de contrôle d'accès. verify_jwt = false (la clé publique n'est pas un JWT).
import { createClient } from 'npm:@supabase/supabase-js@2';
import { lireClassement, lireJournees } from './lecture.ts';

const URL_CLASSEMENT = 'https://www.volley34.fr/Pages/Classements.aspx?C=CH';
const URL_RESULTATS = 'https://www.volley34.fr/Pages/Resultats.aspx?C=CH';
const DUREE = 24 * 3600 * 1000, DUREE_J = 6 * 3600 * 1000;
const lire = async (url: string) => {
  const r = await fetch(url, { signal: AbortSignal.timeout(10000), headers: { 'User-Agent': 'Mozilla/5.0 (classement club)' } });
  if (!r.ok) throw new Error(`volley34.fr a répondu ${r.status}`);
  return await r.text();
};
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'apikey, content-type, authorization, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const rep = (corps: unknown, status = 200) =>
  new Response(JSON.stringify(corps), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return rep({ erreur: 'Méthode non autorisée' }, 405);
  let b: any;
  try { b = await req.json(); } catch { return rep({ erreur: 'Requête illisible' }, 400); }
  const { data: eq } = await db.from('equipes_comp').select('id, club_re, poule').eq('id', String(b?.equipe ?? '')).maybeSingle();
  if (!eq?.club_re) return rep({ erreur: 'Équipe inconnue' }, 404);

  if (b?.quoi === 'journees') return journees(eq);
  const { data: cache } = await db.from('classement_cache').select('donnees, maj_le').eq('equipe_id', eq.id).maybeSingle();
  if (cache?.donnees && Date.now() - new Date(cache.maj_le).getTime() < DUREE) return rep({ ...cache.donnees, maj_le: cache.maj_le });

  try {
    const lignes = lireClassement(await lire(URL_CLASSEMENT), eq.club_re);
    const donnees = { poule: eq.poule, lignes, source: URL_CLASSEMENT };
    const maj_le = new Date().toISOString();
    await db.from('classement_cache').upsert({ equipe_id: eq.id, donnees, maj_le });
    return rep({ ...donnees, maj_le });
  } catch (e) {
    console.error('classement', eq.id, String(e));
    if (cache?.donnees) return rep({ ...cache.donnees, maj_le: cache.maj_le, perime: true });
    return rep({ erreur: 'Classement indisponible pour le moment' }, 502);
  }
});

async function journees(eq: { id: string; club_re: string }) {
  const { data: cache } = await db.from('classement_cache').select('journees, journees_maj').eq('equipe_id', eq.id).maybeSingle();
  if (cache?.journees && Date.now() - new Date(cache.journees_maj).getTime() < DUREE_J)
    return rep({ journees: cache.journees, maj_le: cache.journees_maj, source: URL_RESULTATS });
  try {
    const journees = lireJournees(await lire(URL_RESULTATS), eq.club_re);
    const maj_le = new Date().toISOString();
    const { data: ok } = await db.from('classement_cache').update({ journees, journees_maj: maj_le }).eq('equipe_id', eq.id).select('equipe_id');
    if (!ok?.length) await db.from('classement_cache').insert({ equipe_id: eq.id, journees, journees_maj: maj_le });
    return rep({ journees, maj_le, source: URL_RESULTATS });
  } catch (e) {
    console.error('journees', eq.id, String(e));
    if (cache?.journees) return rep({ journees: cache.journees, maj_le: cache.journees_maj, source: URL_RESULTATS, perime: true });
    return rep({ erreur: 'Résultats de la poule indisponibles pour le moment' }, 502);
  }
}
