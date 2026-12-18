-- v21 (preprod d'abord) : notifications push (PWA).
-- Prérequis : extensions pg_net et pg_cron (gratuites, créées ci-dessous).
-- Après la migration, renseigner l'URL de l'Edge Function « notifs » de CET environnement (pas un secret) :
--   insert into reglages (cle, valeur) values ('notifs_url', 'https://<ref>.supabase.co/functions/v1/notifs')
--   on conflict (cle) do update set valeur = excluded.valeur;
-- Principe : les déclencheurs et le rappel quotidien remplissent la file « notifs_file » (déjà filtrée selon les préférences
-- et les abonnements), puis réveillent la fonction par pg_net. La fonction vide la file : l'appeler n'envoie rien d'autre
-- que ce qui est déjà en file, d'où verify_jwt = false sans secret.
create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron with schema pg_catalog;

-- Un abonnement = un navigateur / une appli installée d'un joueur
create table if not exists public.push_abonnements (
  endpoint text primary key,
  joueur_id uuid not null references public.joueurs(id) on delete cascade,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now(),
  vu_le timestamptz not null default now()
);
create index if not exists push_abonnements_joueur on public.push_abonnements (joueur_id);
alter table public.push_abonnements enable row level security;

-- Préférences par joueur (clés absentes = valeur par défaut, voir notif_defaut)
create table if not exists public.notif_prefs (
  joueur_id uuid primary key references public.joueurs(id) on delete cascade,
  prefs jsonb not null default '{}'::jsonb
);
alter table public.notif_prefs enable row level security;

-- File d'envoi (cle : évite d'envoyer deux fois le même rappel)
create table if not exists public.notifs_file (
  id bigserial primary key,
  type text not null,
  joueurs uuid[] not null,
  titre text not null,
  corps text not null default '',
  url text not null default './',
  cle text unique,
  created_at timestamptz not null default now(),
  pris_le timestamptz,
  bilan jsonb
);
alter table public.notifs_file enable row level security;

-- Clés VAPID, créées par l'Edge Function au premier appel (la privée ne sort jamais de la base / de la fonction)
create table if not exists public.push_cles (
  id smallint primary key default 1 check (id = 1),
  publique text not null,
  jwk jsonb not null
);
alter table public.push_cles enable row level security;

-- Types : rappel (non-inscrits, veille 18h), match (moins de 4 « Oui »), actu, seance (annulée/modifiée), equipes (composées), invites (admins)
create or replace function public.notif_defaut(k text) returns boolean
language sql immutable set search_path to '' as $$ select k in ('rappel', 'match', 'actu', 'equipes', 'invites') $$;

create or replace function public.notif_veut(j uuid, k text) returns boolean
language sql stable security definer set search_path to 'public' as $$
  select coalesce((select (p.prefs ->> k)::boolean from notif_prefs p where p.joueur_id = j and p.prefs ? k), notif_defaut(k))
$$;

create or replace function public.notifs_reveil() returns void
language plpgsql security definer set search_path to 'public' as $$
declare u text := (select valeur from reglages where cle = 'notifs_url');
begin
  if u is not null then perform net.http_post(url := u, body := '{}'::jsonb, timeout_milliseconds := 5000); end if;
exception when others then null;   -- une notification ne doit jamais faire échouer l'action du joueur
end $$;

-- Met en file pour les joueurs qui le veulent et ont au moins un appareil abonné
create or replace function public.notifier(p_joueurs uuid[], p_type text, p_titre text, p_corps text, p_url text default './', p_cle text default null, p_forcer boolean default false)
returns int language plpgsql security definer set search_path to 'public' as $$
declare dest uuid[];
begin
  select array_agg(distinct j.id) into dest
  from joueurs j
  where j.id = any(p_joueurs) and j.actif
    and (p_forcer or notif_veut(j.id, p_type))
    and exists (select 1 from push_abonnements a where a.joueur_id = j.id);
  if dest is null then return 0; end if;
  insert into notifs_file (type, joueurs, titre, corps, url, cle) values (p_type, dest, p_titre, coalesce(p_corps, ''), coalesce(p_url, './'), p_cle)
  on conflict (cle) do nothing;
  if found then perform notifs_reveil(); end if;
  return coalesce(array_length(dest, 1), 0);
end $$;

-- Lue par l'Edge Function : prend les notifications en attente (une seule fois) avec les abonnements à viser
create or replace function public.notifs_a_envoyer(p_max int default 20) returns json
language plpgsql security definer set search_path to 'public' as $$
declare r json;
begin
  with pris as (
    update notifs_file set pris_le = now()
    where id in (select id from notifs_file where pris_le is null order by id limit p_max for update skip locked)
    returning *)
  select coalesce(json_agg(json_build_object('id', p.id, 'titre', p.titre, 'corps', p.corps, 'url', p.url, 'tag', p.type,
           'abos', (select coalesce(json_agg(json_build_object('endpoint', a.endpoint, 'keys', json_build_object('p256dh', a.p256dh, 'auth', a.auth))), '[]'::json)
                    from push_abonnements a where a.joueur_id = any(p.joueurs)))), '[]'::json)
  into r from pris p;
  return r;
end $$;

-- ---------- RPC joueur (session du lien personnel obligatoire) ----------
create or replace function public.push_abonner(p_endpoint text, p_p256dh text, p_auth text) returns void
language plpgsql security definer set search_path to 'public' as $$
declare j uuid := moi_id();
begin
  if j is null then raise exception 'Ouvre d’abord ton lien personnel (ou saisis ton code)'; end if;
  if p_endpoint !~ '^https://' or length(p_endpoint) > 1000 or length(p_p256dh) > 200 or length(p_auth) > 100 then raise exception 'Abonnement invalide'; end if;
  insert into push_abonnements (endpoint, joueur_id, p256dh, auth) values (p_endpoint, j, p_p256dh, p_auth)
  on conflict (endpoint) do update set joueur_id = j, p256dh = excluded.p256dh, auth = excluded.auth, vu_le = now();
  if (select count(*) from push_abonnements where joueur_id = j) > 6 then   -- 6 appareils max : on garde les plus récents
    delete from push_abonnements where endpoint in (select endpoint from push_abonnements where joueur_id = j order by vu_le desc offset 6);
  end if;
end $$;

create or replace function public.push_desabonner(p_endpoint text) returns void
language sql security definer set search_path to 'public' as $$
  delete from push_abonnements where endpoint = p_endpoint and joueur_id = moi_id()
$$;

create or replace function public.notif_prefs_lire() returns json
language sql stable security definer set search_path to 'public' as $$
  select case when moi_id() is null then null else json_build_object(
    'rappel', notif_veut(moi_id(), 'rappel'), 'match', notif_veut(moi_id(), 'match'), 'actu', notif_veut(moi_id(), 'actu'),
    'seance', notif_veut(moi_id(), 'seance'), 'equipes', notif_veut(moi_id(), 'equipes'), 'invites', notif_veut(moi_id(), 'invites'),
    'admin', coalesce((select admin from joueurs where id = moi_id()), false),
    'appareils', (select count(*) from push_abonnements where joueur_id = moi_id())) end
$$;

create or replace function public.notif_prefs_maj(p_type text, p_actif boolean) returns void
language plpgsql security definer set search_path to 'public' as $$
declare j uuid := moi_id();
begin
  if j is null then raise exception 'Ouvre d’abord ton lien personnel (ou saisis ton code)'; end if;
  if p_type not in ('rappel', 'match', 'actu', 'seance', 'equipes', 'invites') or p_actif is null then raise exception 'Réglage inconnu'; end if;
  insert into notif_prefs (joueur_id, prefs) values (j, jsonb_build_object(p_type, p_actif))
  on conflict (joueur_id) do update set prefs = notif_prefs.prefs || jsonb_build_object(p_type, p_actif);
end $$;

create or replace function public.notif_test() returns int
language plpgsql security definer set search_path to 'public' as $$
declare j uuid := moi_id();
begin
  if j is null then raise exception 'Ouvre d’abord ton lien personnel (ou saisis ton code)'; end if;
  return notifier(array[j], 'test', 'Notifications activées 🏐', 'Tu recevras ici les rappels du club.', './', null, true);
end $$;

-- ---------- Déclencheurs ----------
-- Nouvelle actu : tout le monde
create or replace function public.notif_actu() returns trigger
language plpgsql security definer set search_path to 'public' as $$
begin
  perform notifier((select array_agg(id) from joueurs where actif), 'actu', 'Nouvelle actu', new.titre, './?o=actus', 'actu:' || new.id);
  return null;
end $$;
drop trigger if exists actus_notif on public.actus;
create trigger actus_notif after insert on public.actus for each row execute function public.notif_actu();

-- Séance annulée ou horaire changé : ceux qui avaient répondu Présent / Pas sûr(e)
-- Équipes composées (première composition) : les présents de la séance
create or replace function public.notif_seance() returns trigger
language plpgsql security definer set search_path to 'public' as $$
declare inscrits uuid[]; jour text;
begin
  if new.date < (now() at time zone 'Europe/Paris')::date then return null; end if;
  jour := to_char(new.date, 'DD/MM');
  select array_agg(joueur_id) into inscrits from reponses where seance_id = new.id and statut in ('present', 'pas_sur');
  if new.annulee and not old.annulee then
    perform notifier(inscrits, 'seance', 'Séance annulée', 'La séance du ' || jour || ' est annulée.', './', 'annulee:' || new.id || ':' || now()::text);
  elsif not new.annulee and (new.date, new.debut, new.fin) is distinct from (old.date, old.debut, old.fin) then
    perform notifier(inscrits, 'seance', 'Séance modifiée', 'Séance du ' || jour || ' : ' || replace(to_char(new.debut, 'HH24"h"MI'), 'h00', 'h') || ' - ' || replace(to_char(new.fin, 'HH24"h"MI'), 'h00', 'h') || '.', './', 'modif:' || new.id || ':' || now()::text);
  elsif not new.annulee and old.annulee then
    perform notifier(inscrits, 'seance', 'Séance rétablie', 'La séance du ' || jour || ' a bien lieu.', './', 'retablie:' || new.id || ':' || now()::text);
  end if;
  if old.composition is null and new.composition is not null and not new.annulee then
    perform notifier((select array_agg(joueur_id) from reponses where seance_id = new.id and statut = 'present'),
      'equipes', 'Équipes du jour', 'Les équipes du ' || jour || ' sont prêtes : regarde dans quelle équipe tu es.', './', 'equipes:' || new.id);
  end if;
  return null;
end $$;
drop trigger if exists seances_notif on public.seances;
create trigger seances_notif after update of annulee, date, debut, fin, composition on public.seances for each row execute function public.notif_seance();

-- Demande d'invité : les admins
create or replace function public.notif_invite() returns trigger
language plpgsql security definer set search_path to 'public' as $$
begin
  if new.statut = 'attente' then
    perform notifier((select array_agg(id) from joueurs where admin and actif), 'invites', 'Invité(e) à valider',
      new.prenom || ' demande à venir le ' || (select to_char(date, 'DD/MM') from seances where id = new.seance_id) || '.', './', 'invite:' || new.id);
  end if;
  return null;
end $$;
drop trigger if exists invites_notif on public.invites;
create trigger invites_notif after insert on public.invites for each row execute function public.notif_invite();

-- ---------- Rappel quotidien (lancé chaque heure par pg_cron, n'agit qu'à 18h heure de Paris) ----------
create or replace function public.notifs_quotidien(p_forcer boolean default false) returns void
language plpgsql security definer set search_path to 'public' as $$
declare s record; m record; demain date; d date := (now() at time zone 'Europe/Paris')::date;
begin
  if not p_forcer and extract(hour from now() at time zone 'Europe/Paris') <> 18 then return; end if;
  demain := d + 1;
  -- Séances de demain : joueurs actifs sans réponse
  for s in select * from seances where date = demain and not annulee loop
    perform notifier((select array_agg(j.id) from joueurs j where j.actif
                        and not exists (select 1 from reponses r where r.seance_id = s.id and r.joueur_id = j.id and r.statut is not null)),
      'rappel', 'Entraînement demain', 'Tu viens ' || case extract(isodow from s.date) when 2 then 'mardi' when 4 then 'jeudi' else 'demain' end
        || ' à ' || replace(to_char(s.debut, 'HH24"h"MI'), 'h00', 'h') || ' ? Donne ta réponse.', './', 'rappel:' || s.id);
  end loop;
  -- Matchs à J-7, J-3 et J-1 avec moins de min_joueurs « Oui » : membres sans réponse
  for m in select mc.*, e.nom, e.min_joueurs, (mc.date - d) as dans,
                  (select count(*) from dispos_comp dc where dc.match_id = mc.id and dc.statut = 'oui') as oui
           from matchs_comp mc join equipes_comp e on e.id = mc.equipe_id
           where mc.date - d in (7, 3, 1) loop
    if m.oui < m.min_joueurs then
      perform notifier((select array_agg(j.id) from joueurs j where j.actif and j.equipe = m.equipe_id
                          and not exists (select 1 from dispos_comp dc where dc.match_id = m.id and dc.joueur_id = j.id)),
        'match', m.nom || ' : il manque du monde', 'Match ' || case when m.dans = 1 then 'demain' else 'dans ' || m.dans || ' jours' end
          || ' contre ' || m.adversaire || ' : ' || m.oui || ' « Oui » sur ' || m.min_joueurs || '. Tu es dispo ?', './?o=entr',
        'match:' || m.id || ':' || m.dans);
    end if;
  end loop;
  delete from notifs_file where created_at < now() - interval '30 days';
end $$;

select cron.unschedule(jobid) from cron.job where jobname = 'vlb_notifs_quotidien';
select cron.schedule('vlb_notifs_quotidien', '0 * * * *', 'select public.notifs_quotidien()');

-- Droits : seules les RPC joueur sont appelables avec la clé publique
revoke execute on function public.notif_veut(uuid, text) from public, anon, authenticated;
revoke execute on function public.notifs_reveil() from public, anon, authenticated;
revoke execute on function public.notifier(uuid[], text, text, text, text, text, boolean) from public, anon, authenticated;
revoke execute on function public.notifs_a_envoyer(int) from public, anon, authenticated;
grant execute on function public.notifs_a_envoyer(int) to service_role;
revoke execute on function public.notif_actu() from public, anon, authenticated;
revoke execute on function public.notif_seance() from public, anon, authenticated;
revoke execute on function public.notif_invite() from public, anon, authenticated;
revoke execute on function public.notifs_quotidien(boolean) from public, anon, authenticated;
