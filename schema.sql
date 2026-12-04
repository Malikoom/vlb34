-- =====================================================================
-- Volley Loisir Beaulieu : schéma complet de la base (Supabase / Postgres)
-- Instantané de la prod pris le 5 décembre 2026 (inclut les migrations v2 à v7 et v9).
-- La v8 (admin_ajouter_invite à 4 arguments) est passée en prod juste après cet instantané :
-- après ce fichier, lancer migrations/migration_v8_invites_nico.sql, puis les migrations v10 et suivantes.
--
-- Usage : base vide (nouveau projet Supabase) > SQL Editor > coller et exécuter.
-- Aucun secret ici : le code admin est un marqueur refusé par admin_ok() tant qu'il n'est pas changé.
-- =====================================================================

-- ---------- tables ----------
create table public.joueurs (
  id uuid default gen_random_uuid() not null,
  prenom text not null,
  actif boolean default true not null,
  token text default (replace((gen_random_uuid())::text, '-'::text, ''::text) || replace((gen_random_uuid())::text, '-'::text, ''::text)) not null,
  created_at timestamp with time zone default now() not null,
  equipe text,
  constraint joueurs_pkey primary key (id),
  constraint joueurs_prenom_key unique (prenom),
  constraint joueurs_token_key unique (token),
  constraint joueurs_equipe_check check ((equipe = any (array['Blocklieu'::text, 'AceCules'::text])))
);

-- CONFIDENTIEL : lue uniquement par l'Edge Function « equipes » (service_role). Données jamais dans le dépôt.
create table public.profils (
  joueur_id uuid not null,
  niveau smallint not null,
  genre smallint,
  passeur smallint default 0 not null,
  constraint niveaux_pkey primary key (joueur_id),
  constraint profils_genre_check check ((genre = any (array[1, 2]))),
  constraint profils_niveau_check check (((niveau >= 1) and (niveau <= 4))),
  constraint profils_passeur_check check ((passeur = any (array[0, 1, 2])))
);

create table public.seances (
  id uuid default gen_random_uuid() not null,
  date date not null,
  debut time without time zone not null,
  fin time without time zone not null,
  annulee boolean default false not null,
  note text,
  apero boolean default false not null,
  equipes_match text[] default '{}'::text[] not null,
  composition jsonb,
  constraint seances_pkey primary key (id),
  constraint seances_date_debut_key unique (date, debut)
);

create table public.reponses (
  seance_id uuid not null,
  joueur_id uuid not null,
  statut text,
  updated_at timestamp with time zone default now() not null,
  apero_choix text,
  apero_apporte text,
  constraint reponses_pkey primary key (seance_id, joueur_id),
  constraint reponses_apero_choix_check check ((apero_choix = any (array['oui'::text, 'non'::text]))),
  constraint reponses_statut_check check ((statut = any (array['present'::text, 'pas_sur'::text, 'absent'::text, 'match'::text])))
);

create table public.presences (
  seance_id uuid not null,
  joueur_id uuid not null,
  constraint presences_pkey primary key (seance_id, joueur_id)
);

create table public.invites (
  id uuid default gen_random_uuid() not null,
  seance_id uuid not null,
  demandeur_id uuid,
  prenom text not null,
  statut text default 'attente'::text not null,
  created_at timestamp with time zone default now() not null,
  constraint invites_pkey primary key (id),
  constraint invites_statut_check check ((statut = any (array['attente'::text, 'accepte'::text, 'refuse'::text])))
);

create table public.actus (
  id uuid default gen_random_uuid() not null,
  titre text not null,
  texte text default ''::text not null,
  epingle boolean default false not null,
  created_at timestamp with time zone default now() not null,
  url text,
  date_evenement date,
  image text,
  constraint actus_pkey primary key (id),
  constraint actus_image_check check (((image is null) or (image ~* '^https://[^[:space:]]+$'::text))),
  constraint actus_url_check check (((url is null) or (url ~* '^https?://[^[:space:]]+$'::text)))
);

create table public.reglages (
  cle text not null,
  valeur text not null,
  constraint reglages_pkey primary key (cle)
);

-- ---------- clés étrangères ----------
alter table public.profils   add constraint niveaux_joueur_id_fkey   foreign key (joueur_id)    references joueurs(id) on delete cascade;
alter table public.reponses  add constraint reponses_joueur_id_fkey  foreign key (joueur_id)    references joueurs(id) on delete cascade;
alter table public.reponses  add constraint reponses_seance_id_fkey  foreign key (seance_id)    references seances(id) on delete cascade;
alter table public.presences add constraint presences_joueur_id_fkey foreign key (joueur_id)    references joueurs(id) on delete cascade;
alter table public.presences add constraint presences_seance_id_fkey foreign key (seance_id)    references seances(id) on delete cascade;
alter table public.invites   add constraint invites_demandeur_id_fkey foreign key (demandeur_id) references joueurs(id) on delete cascade;
alter table public.invites   add constraint invites_seance_id_fkey   foreign key (seance_id)    references seances(id) on delete cascade;

-- ---------- RLS activée partout, sans politique : la clé publique ne lit rien directement ----------
alter table public.joueurs   enable row level security;
alter table public.profils   enable row level security;
alter table public.seances   enable row level security;
alter table public.reponses  enable row level security;
alter table public.presences enable row level security;
alter table public.invites   enable row level security;
alter table public.actus     enable row level security;
alter table public.reglages  enable row level security;

-- Code admin : marqueur refusé par admin_ok(). Le vrai code se met à la main, jamais dans le dépôt :
--   update reglages set valeur = '…' where cle = 'code_admin';
insert into public.reglages (cle, valeur) values ('code_admin', 'CHANGE-MOI');

-- ---------- fonctions internes (non appelables avec la clé publique) ----------
CREATE OR REPLACE FUNCTION public.admin_ok(p_code text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if p_code is distinct from (select valeur from reglages where cle = 'code_admin')
     or p_code = 'CHANGE-MOI' then
    perform pg_sleep(0.7);
    raise exception 'Code incorrect';
  end if;
end $function$;

CREATE OR REPLACE FUNCTION public.verif_reponse(p_seance uuid, p_joueur uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if not exists (select 1 from joueurs where id = p_joueur and actif) then
    raise exception 'Joueur inconnu';
  end if;
  if not exists (select 1 from seances where id = p_seance and not annulee
                 and date >= (now() at time zone 'Europe/Paris')::date) then
    raise exception 'Séance passée, annulée ou inconnue';
  end if;
end $function$;

CREATE OR REPLACE FUNCTION public.maj_statut(p_seance uuid, p_joueur uuid, p_statut text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if coalesce(p_statut, '') = '' then
    update reponses set statut = null, updated_at = now()
      where seance_id = p_seance and joueur_id = p_joueur;
    delete from reponses
      where seance_id = p_seance and joueur_id = p_joueur and statut is null and apero_choix is null;
  else
    insert into reponses (seance_id, joueur_id, statut) values (p_seance, p_joueur, p_statut)
    on conflict (seance_id, joueur_id) do update set statut = excluded.statut, updated_at = now();
  end if;
end $function$;

revoke execute on function public.admin_ok(text) from public, anon, authenticated;
revoke execute on function public.verif_reponse(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.maj_statut(uuid, uuid, text) from public, anon, authenticated;

-- ---------- RPC publiques ----------
CREATE OR REPLACE FUNCTION public.liste_joueurs()
 RETURNS json
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select coalesce(json_agg(json_build_object('id', id, 'prenom', prenom) order by prenom), '[]'::json)
  from joueurs where actif;
$function$;

CREATE OR REPLACE FUNCTION public.seances_liste(p_joueur uuid DEFAULT NULL::uuid, p_jours_arriere integer DEFAULT 0)
 RETURNS json
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select coalesce(json_agg(x order by x.date, x.debut), '[]'::json) from (
    select s.id, s.date, left(s.debut::text,5) as debut, left(s.fin::text,5) as fin,
      s.annulee, s.note, s.apero, s.equipes_match,
      (select json_build_object(
          'present', count(*) filter (where statut = 'present'),
          'pas_sur', count(*) filter (where statut = 'pas_sur'),
          'absent',  count(*) filter (where statut = 'absent'),
          'match',   count(*) filter (where statut = 'match'),
          'apero',   count(*) filter (where apero_choix = 'oui'))
         from reponses r where r.seance_id = s.id) as nb,
      coalesce((select json_agg(p order by p.ordre, p.prenom) from (
          select j.prenom, r.statut,
                 case r.statut when 'present' then 1 when 'pas_sur' then 2 when 'match' then 3 else 4 end as ordre
          from reponses r join joueurs j on j.id = r.joueur_id
          where r.seance_id = s.id and r.statut is not null
          union all
          select i.prenom || ' (invité)', 'present', 1
          from invites i where i.seance_id = s.id and i.statut = 'accepte'
        ) p), '[]'::json) as participants,
      coalesce((select json_agg(json_build_object('id', j.id, 'prenom', j.prenom, 'apporte', r.apero_apporte)
                                order by j.prenom)
                from reponses r join joueurs j on j.id = r.joueur_id
                where r.seance_id = s.id and r.apero_choix = 'oui'), '[]'::json) as apero_liste,
      (select statut from reponses r where r.seance_id = s.id and r.joueur_id = p_joueur) as moi,
      (select apero_choix from reponses r where r.seance_id = s.id and r.joueur_id = p_joueur) as moi_apero,
      exists (select 1 from joueurs j where j.id = p_joueur and j.equipe = any (s.equipes_match)) as mon_match,
      (select count(*) from invites i where i.seance_id = s.id and i.statut = 'accepte') as nb_invites,
      (select count(*) from invites i where i.seance_id = s.id and i.statut = 'attente') as nb_attente,
      coalesce((select json_agg(json_build_object('prenom', i.prenom, 'statut', i.statut) order by i.created_at)
         from invites i where i.seance_id = s.id and i.demandeur_id = p_joueur), '[]'::json) as mes_invites,
      (select count(*) from presences p where p.seance_id = s.id) as nb_venus
    from seances s
    where s.date >= (now() at time zone 'Europe/Paris')::date - p_jours_arriere
  ) x;
$function$;

CREATE OR REPLACE FUNCTION public.equipes_du_jour()
 RETURNS json
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select coalesce(json_object_agg(id::text, composition), '{}'::json)
  from seances
  where composition is not null
    and date >= (now() at time zone 'Europe/Paris')::date - 1;
$function$;

CREATE OR REPLACE FUNCTION public.actus_liste()
 RETURNS json
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select coalesce(json_agg(a order by a.epingle desc, a.created_at desc), '[]'::json)
  from (select id, titre, texte, url, image, date_evenement, epingle, created_at
        from actus order by epingle desc, created_at desc limit 30) a;
$function$;

CREATE OR REPLACE FUNCTION public.repondre(p_seance uuid, p_joueur uuid, p_statut text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  perform verif_reponse(p_seance, p_joueur);
  perform maj_statut(p_seance, p_joueur, p_statut);
end $function$;

CREATE OR REPLACE FUNCTION public.repondre_apero(p_seance uuid, p_joueur uuid, p_choix text, p_apporte text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  perform verif_reponse(p_seance, p_joueur);
  if not exists (select 1 from seances where id = p_seance and apero) then
    raise exception 'Pas d''apéro prévu pour cette séance';
  end if;
  if coalesce(p_choix, '') = '' then
    update reponses set apero_choix = null, apero_apporte = null
      where seance_id = p_seance and joueur_id = p_joueur;
    delete from reponses
      where seance_id = p_seance and joueur_id = p_joueur and statut is null and apero_choix is null;
  elsif p_choix in ('oui', 'non') then
    insert into reponses (seance_id, joueur_id, apero_choix, apero_apporte)
    values (p_seance, p_joueur, p_choix,
            case when p_choix = 'oui' then nullif(left(btrim(coalesce(p_apporte, '')), 80), '') end)
    on conflict (seance_id, joueur_id) do update
      set apero_choix = excluded.apero_choix, apero_apporte = excluded.apero_apporte;
  else
    raise exception 'Choix invalide';
  end if;
end $function$;

CREATE OR REPLACE FUNCTION public.demander_invite(p_seance uuid, p_joueur uuid, p_prenom text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  perform verif_reponse(p_seance, p_joueur);
  p_prenom := btrim(coalesce(p_prenom, ''));
  if length(p_prenom) not between 1 and 40 then raise exception 'Prénom invalide'; end if;
  if (select count(*) from invites where seance_id = p_seance and demandeur_id = p_joueur) >= 3 then
    raise exception '3 demandes maximum par séance';
  end if;
  insert into invites (seance_id, demandeur_id, prenom) values (p_seance, p_joueur, p_prenom);
end $function$;

-- ---------- RPC admin (mode Nico, code vérifié par admin_ok) ----------
CREATE OR REPLACE FUNCTION public.admin_verifier(p_code text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin perform admin_ok(p_code); end $function$;

CREATE OR REPLACE FUNCTION public.admin_detail(p_code text, p_seance uuid)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare res json;
begin
  perform admin_ok(p_code);
  select json_build_object(
    'joueurs', (select coalesce(json_agg(json_build_object(
                  'id', j.id, 'prenom', j.prenom, 'statut', r.statut,
                  'apero', (r.apero_choix = 'oui'), 'venu', (p.joueur_id is not null)
                ) order by j.prenom), '[]'::json)
                from joueurs j
                left join reponses r on r.joueur_id = j.id and r.seance_id = p_seance
                left join presences p on p.joueur_id = j.id and p.seance_id = p_seance
                where j.actif),
    'invites', (select coalesce(json_agg(json_build_object(
                  'id', i.id, 'prenom', i.prenom, 'statut', i.statut, 'demandeur', coalesce(d.prenom, 'Nico')
                ) order by i.created_at), '[]'::json)
                from invites i left join joueurs d on d.id = i.demandeur_id
                where i.seance_id = p_seance)
  ) into res;
  return res;
end $function$;

CREATE OR REPLACE FUNCTION public.admin_maj_seance(p_code text, p_seance uuid, p_annulee boolean, p_note text, p_apero boolean, p_equipes text[])
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  perform admin_ok(p_code);
  update seances set annulee = p_annulee, note = nullif(btrim(p_note), ''),
                     apero = p_apero, equipes_match = coalesce(p_equipes, '{}')
  where id = p_seance;
end $function$;

CREATE OR REPLACE FUNCTION public.admin_creer_seances(p_code text, p_du date, p_au date)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare n int;
begin
  perform admin_ok(p_code);
  insert into seances (date, debut, fin)
  select d::date,
         case extract(isodow from d) when 2 then time '12:00' else time '20:00' end,
         case extract(isodow from d) when 2 then time '14:00' else time '22:00' end
  from generate_series(p_du::timestamp, p_au::timestamp, interval '1 day') d
  where extract(isodow from d) in (2, 4)
  on conflict (date, debut) do nothing;
  get diagnostics n = row_count;
  return n;
end $function$;

CREATE OR REPLACE FUNCTION public.admin_set_reponse(p_code text, p_seance uuid, p_joueur uuid, p_statut text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  perform admin_ok(p_code);
  perform maj_statut(p_seance, p_joueur, p_statut);
end $function$;

CREATE OR REPLACE FUNCTION public.admin_decider_invite(p_code text, p_invite uuid, p_statut text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  perform admin_ok(p_code);
  update invites set statut = p_statut where id = p_invite;
end $function$;

-- Version 3 arguments, remplacée côté site par la version 4 arguments de la migration v8.
CREATE OR REPLACE FUNCTION public.admin_ajouter_invite(p_code text, p_seance uuid, p_prenom text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  perform admin_ok(p_code);
  p_prenom := btrim(coalesce(p_prenom, ''));
  if length(p_prenom) not between 1 and 40 then raise exception 'Prénom invalide'; end if;
  insert into invites (seance_id, demandeur_id, prenom, statut) values (p_seance, null, p_prenom, 'accepte');
end $function$;

CREATE OR REPLACE FUNCTION public.admin_sauver_equipes(p_code text, p_seance uuid, p_compo jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  perform admin_ok(p_code);
  if p_compo is not null and (jsonb_typeof(p_compo) <> 'object' or length(p_compo::text) > 6000) then
    raise exception 'Composition invalide';
  end if;
  update seances set composition = p_compo where id = p_seance;
end $function$;

CREATE OR REPLACE FUNCTION public.admin_assiduite(p_code text)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare res json;
begin
  perform admin_ok(p_code);
  select json_build_object(
    'total', (select count(*) from seances
              where not annulee and date < (now() at time zone 'Europe/Paris')::date),
    'joueurs', (select coalesce(json_agg(x order by x.prenom), '[]'::json) from (
        select j.prenom,
               count(*) filter (where r.statut = 'present') as present,
               count(*) filter (where r.statut = 'pas_sur') as pas_sur,
               count(*) filter (where r.statut = 'absent')  as absent,
               count(*) filter (where r.statut = 'match')   as match,
               count(*) filter (where r.statut is null)     as sans_reponse
        from joueurs j
        cross join seances s
        left join reponses r on r.joueur_id = j.id and r.seance_id = s.id
        where j.actif and not s.annulee and s.date < (now() at time zone 'Europe/Paris')::date
        group by j.id, j.prenom) x)
  ) into res;
  return res;
end $function$;

CREATE OR REPLACE FUNCTION public.admin_publier_actu(p_code text, p_titre text, p_texte text, p_url text, p_date date, p_image text, p_epingle boolean)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  perform admin_ok(p_code);
  p_titre := btrim(coalesce(p_titre, ''));
  p_url := nullif(btrim(coalesce(p_url, '')), '');
  p_image := nullif(btrim(coalesce(p_image, '')), '');
  if length(p_titre) not between 1 and 120 then raise exception 'Titre invalide (1 à 120 caractères)'; end if;
  if length(coalesce(p_texte, '')) > 4000 then raise exception 'Texte trop long (4000 caractères maximum)'; end if;
  if p_url is not null and (length(p_url) > 500 or p_url !~* '^https?://[^[:space:]]+$') then
    raise exception 'Lien invalide : il doit commencer par https://';
  end if;
  if p_image is not null and (length(p_image) > 1000 or p_image !~* '^https://[^[:space:]]+$') then
    p_image := null;  -- image inutilisable : on publie sans
  end if;
  insert into actus (titre, texte, url, image, date_evenement, epingle)
  values (p_titre, coalesce(p_texte, ''), p_url, p_image, p_date, coalesce(p_epingle, false));
end $function$;

CREATE OR REPLACE FUNCTION public.admin_supprimer_actu(p_code text, p_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  perform admin_ok(p_code);
  delete from actus where id = p_id;
end $function$;

-- ---------- anciennes fonctions, encore présentes en prod (plus appelées par le site) ----------
CREATE OR REPLACE FUNCTION public.admin_stats(p_code text)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare res json;
begin
  perform admin_ok(p_code);
  with s as (
    select id from seances
    where not annulee and date < (now() at time zone 'Europe/Paris')::date
      and exists (select 1 from presences p where p.seance_id = seances.id)
  ), t as (
    select j.prenom,
           (select count(*) from presences p join s on s.id = p.seance_id where p.joueur_id = j.id) as venus,
           (select count(*) from s) as total
    from joueurs j where j.actif
  )
  select coalesce(json_agg(t order by t.venus desc, t.prenom), '[]'::json) into res from t;
  return res;
end $function$;

CREATE OR REPLACE FUNCTION public.admin_set_presence(p_code text, p_seance uuid, p_joueur uuid, p_venu boolean)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  perform admin_ok(p_code);
  if p_venu then
    insert into presences values (p_seance, p_joueur) on conflict do nothing;
  else
    delete from presences where seance_id = p_seance and joueur_id = p_joueur;
  end if;
end $function$;
