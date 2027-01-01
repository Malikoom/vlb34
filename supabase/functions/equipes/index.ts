// Edge Function « equipes » : génération d'équipes côté serveur.
// Les niveaux/genres/rôles (table `profils`) ne quittent jamais ce fichier : seuls des noms sortent.
// Actions :
//   brouillon : un administrateur (profil, v18 ; code admin avant) demande une proposition ; rien n'est enregistré.
//   auto      : un joueur « Présent » génère les équipes pendant la séance ; première demande gagnante, verrouillé.
//   debut     : génération automatique à l'heure du début (v37), demandée par la base (pg_cron). Pas de contrôle d'accès : l'action
//               ne fait que ce que l'admin a réglé (seances.auto_equipes, ou équipes libres v38), pendant la séance et si aucune
//               équipe n'est publiée. Équipes libres : les équipes formées par les joueurs sont gardées, puis complétées.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { generer, choisirTerrains, placerFormees, type Affinite, type Joueur, type Mode } from './moteur.ts';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'apikey, content-type, authorization, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const rep = (corps: unknown, status = 200) =>
  new Response(JSON.stringify(corps), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
const erreur = (message: string, status = 400) => rep({ erreur: message }, status);

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false },
});

// ---------- heure de Paris ----------
function maintenantParis() {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('fr-CA', {
      timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    }).formatToParts(new Date()).map(x => [x.type, x.value]),
  );
  return { date: `${p.year}-${p.month}-${p.day}`, min: Number(p.hour) * 60 + Number(p.minute) };
}
const enMinutes = (h: string) => { const [a, b] = h.split(':'); return Number(a) * 60 + Number(b); };
const jourSemaine = (date: string) => new Date(date + 'T12:00:00Z').getUTCDay(); // 2 = mardi

// ---------- données ----------
async function profilsPour(ids: string[]) {
  const { data: js } = await db.from('joueurs').select('id, prenom, equipe').in('id', ids);
  const { data: ps } = await db.from('profils').select('joueur_id, niveau, genre, passeur').in('joueur_id', ids);
  const pr = new Map((ps ?? []).map((p: any) => [p.joueur_id, p]));
  return (js ?? []).map((j: any): Joueur => {
    const p: any = pr.get(j.id);
    return {
      n: j.prenom,
      niveau: p?.niveau ?? 2.5,
      genre: p?.genre === 1 || p?.genre === 2 ? p.genre : null,
      passeur: p?.passeur === 1 || p?.passeur === 2 ? p.passeur : 0,
      club: j.equipe === 'Blocklieu' || j.equipe === 'AceCules' ? j.equipe : null,
    };
  });
}

/** Affinités entre les joueurs donnés (tables confidentielles `affinites` et `souhaits_affinite`), par prénom. */
async function affinitesPour(joueurs: Joueur[]): Promise<Affinite[]> {
  const noms = joueurs.filter(j => !j.n.endsWith('(invité)')).map(j => j.n);
  if (noms.length < 2) return [];
  const { data: js } = await db.from('joueurs').select('id, prenom').in('prenom', noms);
  const nom = new Map((js ?? []).map((j: any) => [j.id, j.prenom]));
  const ids = [...nom.keys()];
  if (ids.length < 2) return [];
  // v16 : affinités de Nico + souhaits des joueurs (la paire de Nico prime), calculées en SQL
  let { data: af, error } = await db.rpc('affinites_moteur', { p_ids: ids });
  if (error) {   // base sans v16 : affinités de Nico seules
    ({ data: af, error } = await db.from('affinites').select('joueur_a, joueur_b, poids')
      .in('joueur_a', ids).in('joueur_b', ids));
  }
  if (error) { console.error(error); return []; }   // table absente : on génère sans affinités
  return (af ?? []).map((x: any) => ({ a: nom.get(x.joueur_a), b: nom.get(x.joueur_b), poids: x.poids }));
}

async function candidats(seance: string, inclurePasSur: boolean, extraNoms: string[] = []) {
  const statuts = inclurePasSur ? ['present', 'pas_sur'] : ['present'];
  const { data: rs } = await db.from('reponses').select('joueur_id, statut').eq('seance_id', seance).in('statut', statuts);
  const ids = (rs ?? []).map((r: any) => r.joueur_id);
  let joueurs = ids.length ? await profilsPour(ids) : [];
  if (extraNoms.length) {
    const { data: ex } = await db.from('joueurs').select('id').in('prenom', extraNoms).eq('actif', true);
    const deja = new Set(joueurs.map(j => j.n));
    const nouveaux = await profilsPour((ex ?? []).map((x: any) => x.id));
    joueurs = joueurs.concat(nouveaux.filter(j => !deja.has(j.n)));
  }
  const { data: inv } = await db.from('invites').select('prenom').eq('seance_id', seance).eq('statut', 'accepte');
  for (const i of inv ?? []) {
    const n = `${i.prenom} (invité)`;
    if (!joueurs.some(j => j.n === n)) joueurs.push({ n, niveau: 2.5, genre: null, passeur: 0, club: null });
  }
  return joueurs;
}

// Administrateur (v18) : reconnu par la session du lien personnel (en-tête Authorization), plus par un code partagé.
// Repli sur l'ancien code si la base n'a pas encore la v18 (est_admin_uid absente).
async function adminOk(req: Request, code: unknown): Promise<boolean> {
  const t = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (t && !t.startsWith('sb_')) {
    const { data: u } = await db.auth.getUser(t);
    if (u?.user?.id) {
      const { data, error } = await db.rpc('est_admin_uid', { p_uid: u.user.id });
      if (!error) return data === true;
    }
  }
  const { error } = await db.rpc('admin_verifier', { p_code: String(code ?? '') });
  return !error;
}

// Joueur de la session du lien personnel (v15) : sessions_joueur.joueur_id suit aussi l'incarnation (preprod).
async function joueurSession(req: Request): Promise<string | null> {
  const t = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!t || t.startsWith('sb_')) return null;
  const { data: u } = await db.auth.getUser(t);
  if (!u?.user?.id) return null;
  const { data } = await db.from('sessions_joueur').select('joueur_id').eq('auth_uid', u.user.id).maybeSingle();
  return (data as any)?.joueur_id ?? null;
}

// ---------- actions ----------
async function brouillon(req: Request, b: any) {
  if (!await adminOk(req, b.code)) return erreur('Réservé aux administrateurs', 403);
  const mode: Mode = b.mode === 'competition' ? 'competition' : 'equilibre';
  const terrains = Math.min(3, Math.max(1, Math.floor(Number(b.terrains) || 1)));
  const fixes: Record<string, number> = {};
  if (b.fixes && typeof b.fixes === 'object') {
    for (const [n, i] of Object.entries(b.fixes)) if (Number.isInteger(i)) fixes[n] = i as number;
  }
  const joueurs = await candidats(String(b.seance), !!b.inclurePasSur, Object.keys(fixes).filter(n => !n.endsWith('(invité)')));
  const affinites = await affinitesPour(joueurs);
  const r = generer({ joueurs, terrains, mode, fixes, affinites });
  return rep(r);
}

const pendant = (s: any) => {
  const now = maintenantParis();
  return s.date === now.date && now.min >= enMinutes(s.debut) && now.min < enMinutes(s.fin);
};

async function auto(req: Request, b: any) {
  const { data: s } = await db.from('seances')
    .select('id, date, debut, fin, annulee, equipes_match, composition').eq('id', b.seance).maybeSingle();
  if (!s || s.annulee) return erreur('Séance indisponible');
  if (s.composition) return rep({ deja: true, composition: s.composition });

  if (!pendant(s)) return erreur('Disponible seulement pendant la séance');
  // v29 : le joueur vient de la session ; `joueur` envoyé par le site n'est accepté que tant que auth_stricte = 'non'
  let qui = await joueurSession(req);
  if (!qui) {
    const { data: st } = await db.from('reglages').select('valeur').eq('cle', 'auth_stricte').maybeSingle();
    if ((st as any)?.valeur === 'oui') return erreur('Connexion requise : ouvre ton lien personnel', 403);
    qui = b.joueur ? String(b.joueur) : null;
  }
  if (!qui) return erreur('Réservé aux joueurs présents', 403);
  const { data: moi } = await db.from('reponses').select('statut, joueurs!inner(actif)')
    .eq('seance_id', s.id).eq('joueur_id', qui).maybeSingle();
  if (!moi || moi.statut !== 'present' || !(moi as any).joueurs?.actif) return erreur('Réservé aux joueurs présents', 403);
  return await composer(s);
}

async function debut(b: any) {
  const { data: s } = await db.from('seances')
    .select('id, date, debut, fin, annulee, equipes_match, composition, auto_equipes').eq('id', String(b.seance)).maybeSingle();
  const libre = !!s?.composition?.libre;
  if (!s || s.annulee || !(s.auto_equipes || libre)) return erreur('Génération automatique non demandée');
  if (s.composition && !libre) return rep({ deja: true });   // équipes publiées par un admin
  if (!pendant(s)) return erreur('Disponible seulement pendant la séance');
  return await composer(s, libre);
}

async function formees(seance: string, presents: Set<string>): Promise<string[][]> {
  // deux clés étrangères vers joueurs (joueur_id, invite_par) : la relation doit être nommée, sinon PostgREST refuse la requête
  const { data, error } = await db.from('equipes_libres_joueurs')
    .select('equipe_id, joueurs!equipes_libres_joueurs_joueur_id_fkey!inner(prenom)')
    .eq('seance_id', seance).eq('statut', 'membre').order('created_at');
  if (error) throw error;   // ne jamais publier en ignorant les équipes formées : nouvel essai 5 minutes plus tard
  const par = new Map<string, string[]>();
  for (const x of (data ?? []) as any[]) {
    const n = x.joueurs?.prenom; if (!n || !presents.has(n)) continue;
    par.set(x.equipe_id, [...(par.get(x.equipe_id) ?? []), n]);
  }
  return [...par.values()];
}

/** Un match à domicile occupe un terrain ; un match à l'extérieur, non. */
async function matchDomicile(date: string): Promise<boolean> {
  const { data, error } = await db.from('matchs_comp').select('id').eq('date', date).eq('domicile', true).limit(1);
  if (error) throw error;
  return !!data?.length;
}

/** Génère (mode équilibré) et publie les équipes des joueurs « Présent » et des invités acceptés. */
async function composer(s: any, libre = false) {
  const joueurs = await candidats(s.id, false);
  if (joueurs.length < 6) return erreur('Pas assez de joueurs présents');
  const max = jourSemaine(s.date) === 2 ? 1 : (await matchDomicile(s.date) ? 2 : 3);
  const affinites = await affinitesPour(joueurs);
  const { terrains, fixes, prets } = libre
    ? placerFormees(await formees(s.id, new Set(joueurs.map(j => j.n))), joueurs.length, max)
    : { terrains: choisirTerrains(joueurs.length, max), fixes: undefined, prets: 0 };
  const r = generer({ joueurs, terrains, mode: 'equilibre', affinites, fixes, prets, exact: libre });
  const compo = {
    terrains: r.terrains, equipes: r.equipes, remplacants: r.nonPlaces,
    auto: true, genere_le: new Date().toISOString(), ...(libre ? { formees: true } : {}),
  };
  // Écriture atomique : seule la première demande aboutit (équipes libres : tant que la séance est encore « libre »)
  let q = db.from('seances').update({ composition: compo }).eq('id', s.id);
  q = libre ? q.eq('composition->>libre', 'true') : q.is('composition', null);
  const { data: maj } = await q.select('id');
  if (!maj?.length) {
    const { data: ex } = await db.from('seances').select('composition').eq('id', s.id).maybeSingle();
    return rep({ deja: true, composition: ex?.composition ?? compo });
  }
  // un joueur a pu se déclarer absent pendant le calcul (base sans v39 : fonction absente, sans gravité)
  const { data: js } = await db.from('joueurs').select('id').in('prenom', joueurs.map(j => j.n));
  const { error } = await db.rpc('equipes_retirer_absents', { p_seance: s.id, p_joueurs: (js ?? []).map((j: any) => j.id) });
  if (error) console.error(error);
  return rep({ deja: false, composition: compo });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return erreur('Méthode non autorisée', 405);
  try {
    const b = await req.json();
    if (b.action === 'brouillon') return await brouillon(req, b);
    if (b.action === 'auto') return await auto(req, b);
    if (b.action === 'debut') return await debut(b);
    return erreur('Action inconnue');
  } catch (e) {
    console.error(e);
    return erreur('Erreur serveur', 500);
  }
});
