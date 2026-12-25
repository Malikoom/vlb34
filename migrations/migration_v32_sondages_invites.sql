-- v32 : sondages dans les actus, et notification au joueur quand son invité(e) est accepté(e) ou refusé(e).
-- À lancer avant de pousser le site. Compatible avec l'ancien site : p_sondage est facultatif (null = sondage inchangé).

-- ---------- Sondages ----------
-- actus.sondage : null, ou {"question": "…", "choix": ["…", "…"]} (question vide = le titre de l'actu suffit ; 2 à 4 choix)
alter table actus add column if not exists sondage jsonb;

-- Un vote par joueur et par actu ; choix = position dans sondage->'choix', à partir de 0
create table if not exists actus_votes (
  actu_id uuid not null references actus(id) on delete cascade,
  joueur_id uuid not null references joueurs(id) on delete cascade,
  choix smallint not null check (choix between 0 and 3),
  created_at timestamptz not null default now(),
  primary key (actu_id, joueur_id)
);
alter table actus_votes enable row level security;   -- aucune politique : accès par les fonctions seulement
revoke all on actus_votes from anon, authenticated;

-- Nettoie et contrôle le sondage envoyé par le site ; null ou {} = pas de sondage
create or replace function sondage_propre(p jsonb) returns jsonb
language plpgsql immutable set search_path to 'public' as $$
declare q text; c text[];
begin
  if p is null or p = '{}'::jsonb then return null; end if;
  if jsonb_typeof(p -> 'choix') is distinct from 'array' then raise exception 'Sondage invalide'; end if;
  q := btrim(coalesce(p ->> 'question', ''));
  select array_agg(btrim(x) order by n) filter (where btrim(x) <> '') into c
  from jsonb_array_elements_text(p -> 'choix') with ordinality t(x, n);
  if coalesce(array_length(c, 1), 0) not between 2 and 4 then raise exception 'Un sondage a 2 à 4 choix'; end if;
  if length(q) > 200 then raise exception 'Question trop longue (200 caractères maximum)'; end if;
  if exists (select 1 from unnest(c) x where length(x) > 60) then raise exception 'Choix trop long (60 caractères maximum)'; end if;
  if (select count(distinct lower(x)) from unnest(c) x) < array_length(c, 1) then raise exception 'Deux choix du sondage sont identiques'; end if;
  return jsonb_build_object('question', q, 'choix', to_jsonb(c));
end $$;
revoke all on function sondage_propre(jsonb) from public, anon, authenticated;

-- Publier : un paramètre de plus, donc on remplace l'ancienne signature (deux versions rendraient l'appel ambigu)
drop function if exists admin_publier_actu(text, text, text, text, date, text, boolean);
create or replace function admin_publier_actu(p_code text, p_titre text, p_texte text, p_url text, p_date date, p_image text, p_epingle boolean, p_sondage jsonb default null)
returns void language plpgsql security definer set search_path to 'public' as $$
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
  insert into actus (titre, texte, url, image, date_evenement, epingle, sondage)
  values (p_titre, coalesce(p_texte, ''), p_url, p_image, p_date, coalesce(p_epingle, false), sondage_propre(p_sondage));
end $$;

-- Modifier : p_sondage null = inchangé, {} = retiré (votes effacés), sinon remplacé.
-- Dès qu'il y a un vote, les choix sont figés (un vote ne doit pas changer de sens) ; la question reste modifiable.
drop function if exists admin_modifier_actu(text, uuid, text, text, text, date, text, boolean);
create or replace function admin_modifier_actu(p_code text, p_id uuid, p_titre text, p_texte text, p_url text, p_date date, p_image text, p_epingle boolean, p_sondage jsonb default null)
returns void language plpgsql security definer set search_path to 'public' as $$
declare avant jsonb; apres jsonb;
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
    p_image := null;
  end if;
  select sondage into avant from actus where id = p_id for update;   -- verrou : aucun vote ne passe pendant la modification
  if not found then raise exception 'Actu introuvable (déjà supprimée ?)'; end if;
  apres := case when p_sondage is null then avant else sondage_propre(p_sondage) end;
  if apres is null then
    delete from actus_votes where actu_id = p_id;
  elsif apres -> 'choix' is distinct from avant -> 'choix' and exists (select 1 from actus_votes where actu_id = p_id) then
    raise exception 'Des joueurs ont déjà voté : les choix ne peuvent plus changer (retire le sondage pour en refaire un)';
  end if;
  update actus set titre = p_titre, texte = coalesce(p_texte, ''), url = p_url, image = p_image,
                   date_evenement = p_date, epingle = coalesce(p_epingle, false), sondage = apres
  where id = p_id;
end $$;

-- Voter, changer son vote, ou le retirer (p_choix null)
create or replace function actu_voter(p_actu uuid, p_joueur uuid, p_choix integer) returns void
language plpgsql security definer set search_path to 'public' as $$
declare j uuid := joueur_effectif(p_joueur); s jsonb;
begin
  if not exists (select 1 from joueurs where id = j and actif) then raise exception 'Joueur inconnu'; end if;
  select sondage into s from actus where id = p_actu for share;
  if s is null then raise exception 'Sondage introuvable (retiré ?)'; end if;
  if p_choix is null then
    delete from actus_votes where actu_id = p_actu and joueur_id = j;
  elsif p_choix between 0 and jsonb_array_length(s -> 'choix') - 1 then
    insert into actus_votes (actu_id, joueur_id, choix) values (p_actu, j, p_choix)
    on conflict (actu_id, joueur_id) do update set choix = excluded.choix, created_at = now();
  else
    raise exception 'Choix inconnu';
  end if;
end $$;

-- Liste des actus : sondage et votes en plus. Les prénoms des votants ne sortent qu'avec un lien personnel ; sinon, les totaux seulement.
create or replace function actus_liste() returns json
language sql stable security definer set search_path to 'public' as $$
  select coalesce(json_agg(a order by a.epingle desc, a.created_at desc), '[]'::json)
  from (select x.id, x.titre, x.texte, x.url, x.image, x.date_evenement, x.epingle, x.created_at,
               (select coalesce(json_agg(json_build_object('id', j.id, 'prenom', j.prenom, 'emoji', r.emoji) order by r.created_at), '[]'::json)
                from actus_reactions r join joueurs j on j.id = r.joueur_id
                where r.actu_id = x.id) as reactions,
               x.sondage,
               (select coalesce(json_agg(case when moi_id() is null then json_build_object('choix', v.choix)
                                              else json_build_object('id', j.id, 'prenom', j.prenom, 'choix', v.choix) end order by v.created_at), '[]'::json)
                from actus_votes v join joueurs j on j.id = v.joueur_id
                where v.actu_id = x.id) as votes
        from actus x order by x.epingle desc, x.created_at desc limit 30) a;
$$;

-- Notification de publication : « Nouveau sondage » si l'actu en contient un
create or replace function notif_actu() returns trigger
language plpgsql security definer set search_path to 'public' as $$
begin
  perform notifier((select array_agg(id) from joueurs where actif), 'actu',
    case when new.sondage is null then 'Nouvelle actu' else 'Nouveau sondage' end, new.titre, './?o=actus', 'actu:' || new.id);
  return null;
end $$;

-- ---------- Réponse à une demande d'invité(e) ----------
-- Préférence « invite_rep », activée par défaut
create or replace function notif_defaut(k text) returns boolean
language sql immutable set search_path to '' as $$ select k in ('rappel', 'match', 'actu', 'equipes', 'invites', 'invite_rep') $$;

create or replace function notif_prefs_lire() returns json
language sql stable security definer set search_path to 'public' as $$
  select case when moi_id() is null then null else json_build_object(
    'rappel', notif_veut(moi_id(), 'rappel'), 'match', notif_veut(moi_id(), 'match'), 'actu', notif_veut(moi_id(), 'actu'),
    'seance', notif_veut(moi_id(), 'seance'), 'equipes', notif_veut(moi_id(), 'equipes'), 'invites', notif_veut(moi_id(), 'invites'),
    'invite_rep', notif_veut(moi_id(), 'invite_rep'),
    'admin', coalesce((select admin from joueurs where id = moi_id()), false),
    'appareils', (select count(*) from push_abonnements where joueur_id = moi_id())) end
$$;

create or replace function notif_prefs_maj(p_type text, p_actif boolean) returns void
language plpgsql security definer set search_path to 'public' as $$
declare j uuid := moi_id();
begin
  if j is null then raise exception 'Ouvre d’abord ton lien personnel (ou saisis ton code)'; end if;
  if p_type not in ('rappel', 'match', 'actu', 'seance', 'equipes', 'invites', 'invite_rep') or p_actif is null then raise exception 'Réglage inconnu'; end if;
  insert into notif_prefs (joueur_id, prefs) values (j, jsonb_build_object(p_type, p_actif))
  on conflict (joueur_id) do update set prefs = notif_prefs.prefs || jsonb_build_object(p_type, p_actif);
end $$;

-- Prévient le demandeur quand la décision change ; rien pour une séance passée ou annulée, ni si le demandeur a décidé lui-même
create or replace function notif_invite_rep() returns trigger
language plpgsql security definer set search_path to 'public' as $$
declare s seances;
begin
  if new.demandeur_id is null or new.demandeur_id is not distinct from moi_id() then return null; end if;
  select * into s from seances where id = new.seance_id;
  if s.annulee or s.date < (now() at time zone 'Europe/Paris')::date then return null; end if;
  perform notifier(array[new.demandeur_id], 'invite_rep',
    case new.statut when 'accepte' then 'Invité(e) accepté(e)' else 'Invité(e) refusé(e)' end,
    case new.statut when 'accepte' then new.prenom || ' peut venir à l’entraînement du ' || to_char(s.date, 'DD/MM') || '.'
                    else 'Désolé, ' || new.prenom || ' ne peut pas venir à l’entraînement du ' || to_char(s.date, 'DD/MM') || '.' end,
    './', 'invite_rep:' || new.id || ':' || now()::text);
  return null;
end $$;
revoke all on function notif_invite_rep() from public, anon, authenticated;
drop trigger if exists invites_notif_rep on invites;
create trigger invites_notif_rep after update of statut on invites for each row
  when (old.statut is distinct from new.statut and new.statut in ('accepte', 'refuse')) execute function notif_invite_rep();

notify pgrst, 'reload schema';
