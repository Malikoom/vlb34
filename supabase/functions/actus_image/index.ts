// Edge Function « actus_image » : Nico envoie une photo pour une actu.
// Le navigateur la réduit (JPEG ≤ 1200 px) et l'envoie en base64 avec la session de l'administrateur (v18 ; code admin avant).
// La fonction vérifie l'administrateur, contrôle le format, dépose le fichier dans le bucket public « actus »
// avec la clé service_role, et renvoie l'URL publique à enregistrer dans actus.image.
import { createClient } from 'npm:@supabase/supabase-js@2';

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

const MAX = 1_500_000;   // octets, après réduction côté navigateur

function typeImage(o: Uint8Array): { mime: string; ext: string } | null {
  if (o[0] === 0xff && o[1] === 0xd8 && o[2] === 0xff) return { mime: 'image/jpeg', ext: 'jpg' };
  if (o[0] === 0x89 && o[1] === 0x50 && o[2] === 0x4e && o[3] === 0x47) return { mime: 'image/png', ext: 'png' };
  if (o[0] === 0x52 && o[1] === 0x49 && o[2] === 0x46 && o[3] === 0x46 &&
      o[8] === 0x57 && o[9] === 0x45 && o[10] === 0x42 && o[11] === 0x50) return { mime: 'image/webp', ext: 'webp' };
  return null;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return erreur('Méthode non autorisée', 405);
  let b: any;
  try { b = await req.json(); } catch { return erreur('Requête illisible'); }

  if (!await adminOk(req, b?.code)) return erreur('Réservé aux administrateurs', 403);

  const b64 = String(b?.image ?? '').replace(/^data:[^,]*,/, '');
  if (!b64 || b64.length > MAX * 1.4) return erreur('Photo trop lourde (1,5 Mo maximum)');
  let octets: Uint8Array;
  try { octets = Uint8Array.from(atob(b64), c => c.charCodeAt(0)); } catch { return erreur('Photo illisible'); }
  if (octets.length > MAX) return erreur('Photo trop lourde (1,5 Mo maximum)');
  const t = typeImage(octets);
  if (!t) return erreur('Format non reconnu (JPEG, PNG ou WebP)');

  const chemin = `${new Date().toISOString().slice(0, 7)}/${crypto.randomUUID()}.${t.ext}`;
  const { error: e2 } = await db.storage.from('actus').upload(chemin, octets, {
    contentType: t.mime, cacheControl: '31536000', upsert: false,
  });
  if (e2) { console.error(e2); return erreur('Envoi impossible, réessaie plus tard', 500); }
  const { data } = db.storage.from('actus').getPublicUrl(chemin);
  return rep({ url: data.publicUrl });
});
