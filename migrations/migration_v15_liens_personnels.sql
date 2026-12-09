-- v15 : liens personnels (connexion anonyme Supabase + claim)
-- Lancée sur la PREPROD le 9/12/2026 (nommée « v10_liens_personnels » dans l'historique Supabase de la preprod).
-- PAS encore en prod. Prérequis : « Allow anonymous sign-ins » activé dans Authentication > Sign In / Providers.
-- Chaque joueur a un lien https://<site>/#c=<joueurs.token> et un code court de secours (joueurs.code_court, 8 caractères).
-- Les fonctions joueur utilisent le joueur de la session (moi_id) et ignorent p_joueur dès qu'une session est rattachée.
-- reglages.auth_stricte = 'non' : sans session, p_joueur marche encore (transition). 'oui' : écritures sans session refusées.

create or replace function public.gen_code_court() returns text
language plpgsql
as $$
declare
  alpha constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  b bytea := decode(replace(gen_random_uuid()::text, '-', ''), 'hex');
  r text := '';
  i int;
begin
  for i in 0..7 loop
    r := r || substr(alpha, 1 + (get_byte(b, case when i < 6 then i else i + 3 end) % 32), 1);
  end loop;
  return r;
end $$;

alter table public.joueurs add column if not exists code_court text;
update public.joueurs set code_court = public.gen_code_court() where code_court is null;
create unique index if not exists joueurs_code_court_key on public.joueurs (code_court);
alter table public.joueurs alter column code_court set default public.gen_code_court();

create table if not exists public.sessions_joueur (
  auth_uid uuid primary key,
  joueur_id uuid not null references public.joueurs(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.sessions_joueur enable row level security;

insert into public.reglages (cle, valeur) values ('auth_stricte', 'non') on conflict (cle) do nothing;

create or replace function public.moi_id() returns uuid
language sql stable security definer set search_path to 'public' as $$
  select s.joueur_id
  from sessions_joueur s join joueurs j on j.id = s.joueur_id
  where s.auth_uid = auth.uid() and j.actif
$$;

create or replace function public.joueur_effectif(p_joueur uuid, p_souple boolean default false) returns uuid
language plpgsql stable security definer set search_path to 'public' as $$
declare v uuid := moi_id();
begin
  if v is not null then return v; end if;
  if coalesce((select valeur from reglages where cle = 'auth_stricte'), 'non') = 'oui' then
    if p_souple then return null; end if;
    raise exception 'Connexion requise : ouvre ton lien personnel';
  end if;
  return p_joueur;
end $$;

create or replace function public.claim(p_code text) returns json
language plpgsql security definer set search_path to 'public' as $$
declare
  v text := btrim(coalesce(p_code, ''));
  j joueurs%rowtype;
begin
  if auth.uid() is null then
    raise exception 'Session absente : connexion anonyme non activee';
  end if;
  if length(v) >= 8 then
    select * into j from joueurs
    where actif and (token = lower(v) or code_court = upper(replace(replace(v, '-', ''), ' ', '')))
    limit 1;
  end if;
  if j.id is null then
    perform pg_sleep(0.7);
    raise exception 'Lien ou code invalide';
  end if;
  insert into sessions_joueur (auth_uid, joueur_id) values (auth.uid(), j.id)
  on conflict (auth_uid) do update set joueur_id = excluded.joueur_id;
  return json_build_object('id', j.id, 'prenom', j.prenom, 'equipe', j.equipe);
end $$;

create or replace function public.mon_profil() returns json
language sql stable security definer set search_path to 'public' as $$
  select json_build_object('id', j.id, 'prenom', j.prenom, 'equipe', j.equipe)
  from joueurs j where j.id = moi_id()
$$;

create or replace function public.quitter() returns void
language sql security definer set search_path to 'public' as $$
  delete from sessions_joueur where auth_uid = auth.uid()
$$;

alter function public.repondre(uuid, uuid, text) rename to repondre_base;
alter function public.repondre_apero(uuid, uuid, text, text) rename to repondre_apero_base;
alter function public.demander_invite(uuid, uuid, text) rename to demander_invite_base;
alter function public.actu_interet(uuid, uuid, boolean) rename to actu_interet_base;
alter function public.actu_reagir(uuid, uuid, text) rename to actu_reagir_base;
alter function public.seances_liste(uuid, integer) rename to seances_liste_base;

create function public.repondre(p_seance uuid, p_joueur uuid, p_statut text) returns void
language plpgsql security definer set search_path to 'public' as $$
begin perform repondre_base(p_seance, joueur_effectif(p_joueur), p_statut); end $$;

create function public.repondre_apero(p_seance uuid, p_joueur uuid, p_choix text, p_apporte text default null) returns void
language plpgsql security definer set search_path to 'public' as $$
begin perform repondre_apero_base(p_seance, joueur_effectif(p_joueur), p_choix, p_apporte); end $$;

create function public.demander_invite(p_seance uuid, p_joueur uuid, p_prenom text) returns void
language plpgsql security definer set search_path to 'public' as $$
begin perform demander_invite_base(p_seance, joueur_effectif(p_joueur), p_prenom); end $$;

create function public.actu_interet(p_actu uuid, p_joueur uuid, p_oui boolean) returns void
language plpgsql security definer set search_path to 'public' as $$
begin perform actu_interet_base(p_actu, joueur_effectif(p_joueur), p_oui); end $$;

create function public.actu_reagir(p_actu uuid, p_joueur uuid, p_emoji text) returns void
language plpgsql security definer set search_path to 'public' as $$
begin perform actu_reagir_base(p_actu, joueur_effectif(p_joueur), p_emoji); end $$;

create function public.seances_liste(p_joueur uuid default null, p_jours_arriere integer default 0) returns json
language sql stable security definer set search_path to 'public' as $$
  select public.seances_liste_base(public.joueur_effectif(p_joueur, true), p_jours_arriere)
$$;

revoke execute on function public.repondre_base(uuid, uuid, text) from public, anon, authenticated;
revoke execute on function public.repondre_apero_base(uuid, uuid, text, text) from public, anon, authenticated;
revoke execute on function public.demander_invite_base(uuid, uuid, text) from public, anon, authenticated;
revoke execute on function public.actu_interet_base(uuid, uuid, boolean) from public, anon, authenticated;
revoke execute on function public.actu_reagir_base(uuid, uuid, text) from public, anon, authenticated;
revoke execute on function public.seances_liste_base(uuid, integer) from public, anon, authenticated;

create or replace function public.admin_liens(p_code text) returns json
language plpgsql security definer set search_path to 'public' as $$
begin
  perform admin_ok(p_code);
  return (select coalesce(json_agg(json_build_object(
            'id', j.id, 'prenom', j.prenom, 'token', j.token, 'code_court', j.code_court,
            'appareils', (select count(*) from sessions_joueur s where s.joueur_id = j.id)
          ) order by j.prenom), '[]'::json)
          from joueurs j where j.actif);
end $$;

create or replace function public.admin_regenerer_lien(p_code text, p_joueur uuid) returns void
language plpgsql security definer set search_path to 'public' as $$
begin
  perform admin_ok(p_code);
  update joueurs
     set token = replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''),
         code_court = gen_code_court()
   where id = p_joueur;
  delete from sessions_joueur where joueur_id = p_joueur;
end $$;
