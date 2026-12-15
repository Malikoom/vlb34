-- v16 : espace perso du joueur (pseudo, mini avatar, affinités déclarées, niveau auto-évalué)
-- PREPROD seulement pour l'instant. Prérequis : v15 (liens personnels, moi_id()).
-- Le prénom reste la clé (compositions d'équipes, mode Nico, choix du prénom) ; le pseudo est un nom d'affichage.
-- Modifiable uniquement avec une session rattachée (lien personnel) : jamais via p_joueur.

alter table public.joueurs add column if not exists pseudo text;
alter table public.joueurs add column if not exists avatar jsonb;

-- Pseudo unique (sans tenir compte de la casse) parmi les pseudos ; le contrôle contre les prénoms est dans la fonction
create unique index if not exists joueurs_pseudo_key on public.joueurs (lower(pseudo)) where pseudo is not null;

-- Avatar style manga : {"t": teint 0-4, "c": coiffure 0-9 (0-4 femme, 5-9 homme), "h": cheveux 0-5, "b": barbe 0-4,
--                       "y": yeux 0-4, "e": expression 0-4, "a": accessoire 0-4, "f": fond 0-2} (maillot du club pour tous)
create or replace function public.avatar_valide(a jsonb) returns boolean
language sql immutable as $$
  select a is null or (
    jsonb_typeof(a) = 'object'
    and coalesce((select bool_and(k in ('t','c','h','b','y','e','a','f')) from jsonb_object_keys(a) k), true)
    and coalesce((select bool_and(jsonb_typeof(v) = 'number' and (v::text)::numeric = trunc((v::text)::numeric)) from jsonb_each(a) e(k, v)), true)
    and coalesce((a->>'t')::int, 0) between 0 and 4
    and coalesce((a->>'c')::int, 0) between 0 and 9
    and coalesce((a->>'h')::int, 0) between 0 and 5
    and coalesce((a->>'b')::int, 0) between 0 and 4
    and coalesce((a->>'y')::int, 0) between 0 and 4
    and coalesce((a->>'e')::int, 0) between 0 and 4
    and coalesce((a->>'a')::int, 0) between 0 and 4
    and coalesce((a->>'f')::int, 0) between 0 and 2
  )
$$;
alter table public.joueurs drop constraint if exists joueurs_avatar_ok;
alter table public.joueurs add constraint joueurs_avatar_ok check (public.avatar_valide(avatar));

-- Liste publique : ajoute pseudo et avatar (déjà affichables par tous, comme le prénom)
create or replace function public.liste_joueurs() returns json
language sql stable security definer set search_path to 'public' as $$
  select coalesce(json_agg(json_build_object('id', id, 'prenom', prenom, 'pseudo', pseudo, 'avatar', avatar) order by prenom), '[]'::json)
  from joueurs where actif;
$$;

create or replace function public.mon_profil() returns json
language sql stable security definer set search_path to 'public' as $$
  select json_build_object('id', j.id, 'prenom', j.prenom, 'equipe', j.equipe, 'pseudo', j.pseudo, 'avatar', j.avatar)
  from joueurs j where j.id = moi_id()
$$;

-- Le joueur connecté change son pseudo (null ou vide = revenir au prénom) et son avatar
create or replace function public.maj_mon_profil(p_pseudo text, p_avatar jsonb) returns json
language plpgsql security definer set search_path to 'public' as $$
declare
  v uuid := moi_id();
  ps text := nullif(regexp_replace(btrim(coalesce(p_pseudo, '')), '\s+', ' ', 'g'), '');
begin
  if v is null then raise exception 'Connexion requise : ouvre ton lien personnel'; end if;
  if ps is not null then
    if char_length(ps) < 2 or char_length(ps) > 20 then raise exception 'Le pseudo doit faire entre 2 et 20 caractères'; end if;
    if ps ~ '[[:cntrl:]<>]' then raise exception 'Caractères non autorisés dans le pseudo'; end if;
    if ps = (select prenom from joueurs where id = v) then ps := null;   -- même chose que le prénom : pas de pseudo
    elsif exists (select 1 from joueurs where id <> v and (lower(prenom) = lower(ps) or lower(pseudo) = lower(ps))) then
      raise exception 'Ce pseudo est déjà pris';
    end if;
  end if;
  if not avatar_valide(p_avatar) then raise exception 'Avatar invalide'; end if;
  update joueurs set pseudo = ps, avatar = p_avatar where id = v;
  return mon_profil();
end $$;

revoke execute on function public.maj_mon_profil(text, jsonb) from public, anon;
grant execute on function public.maj_mon_profil(text, jsonb) to authenticated;

-- ---------- Affinités déclarées par le joueur (souhaits) ----------
-- CONFIDENTIEL : seul le joueur voit les siens, Nico voit tout (admin_souhaits). RLS sans politique.
-- +1 « j'aime jouer avec », -1 « je préfère éviter » (le « jamais ensemble » reste réservé à Nico). 5 max de chaque.
-- Effet direct sur le moteur (affinites_moteur) : la paire de Nico prime ; sinon somme des deux souhaits (A→B, B→A) ramenée à -1/0/+1.
create table if not exists public.souhaits_affinite (
  joueur_id uuid not null references public.joueurs(id) on delete cascade,
  cible_id uuid not null references public.joueurs(id) on delete cascade,
  poids smallint not null check (poids in (-1, 1)),
  updated_at timestamptz not null default now(),
  primary key (joueur_id, cible_id),
  check (joueur_id <> cible_id)
);
alter table public.souhaits_affinite enable row level security;

create or replace function public.mes_affinites() returns json
language plpgsql stable security definer set search_path to 'public' as $$
declare v uuid := moi_id();
begin
  if v is null then raise exception 'Connexion requise : ouvre ton lien personnel'; end if;
  return (select coalesce(json_agg(json_build_object('id', j.id, 'prenom', j.prenom, 'poids', s.poids) order by j.prenom), '[]'::json)
          from souhaits_affinite s join joueurs j on j.id = s.cible_id
          where s.joueur_id = v and j.actif);
end $$;

-- p_poids : 1, -1, ou 0/null pour retirer
create or replace function public.maj_mon_affinite(p_cible uuid, p_poids int) returns json
language plpgsql security definer set search_path to 'public' as $$
declare v uuid := moi_id();
begin
  if v is null then raise exception 'Connexion requise : ouvre ton lien personnel'; end if;
  if p_cible is null or p_cible = v then raise exception 'Choisis un autre joueur'; end if;
  if not exists (select 1 from joueurs where id = p_cible and actif) then raise exception 'Joueur introuvable'; end if;
  if coalesce(p_poids, 0) = 0 then
    delete from souhaits_affinite where joueur_id = v and cible_id = p_cible;
  else
    if p_poids not in (-1, 1) then raise exception 'Choix invalide'; end if;
    if (select count(*) from souhaits_affinite where joueur_id = v and poids = p_poids and cible_id <> p_cible) >= 5 then
      raise exception '5 joueurs maximum dans cette liste';
    end if;
    insert into souhaits_affinite (joueur_id, cible_id, poids) values (v, p_cible, p_poids)
    on conflict (joueur_id, cible_id) do update set poids = excluded.poids, updated_at = now();
  end if;
  return mes_affinites();
end $$;

revoke execute on function public.mes_affinites() from public, anon;
revoke execute on function public.maj_mon_affinite(uuid, int) from public, anon;
grant execute on function public.mes_affinites() to authenticated;
grant execute on function public.maj_mon_affinite(uuid, int) to authenticated;

-- Mode Nico : tous les souhaits (lecture seule)
create or replace function public.admin_souhaits(p_code text) returns json
language plpgsql security definer set search_path to 'public' as $$
begin
  perform admin_ok(p_code);
  return (select coalesce(json_agg(json_build_object('de', a.prenom, 'pour', b.prenom, 'poids', s.poids) order by a.prenom, b.prenom), '[]'::json)
          from souhaits_affinite s join joueurs a on a.id = s.joueur_id join joueurs b on b.id = s.cible_id
          where a.actif and b.actif);
end $$;

-- Pour l'Edge Function equipes (service_role seulement) : affinités effectives entre les joueurs donnés
create or replace function public.affinites_moteur(p_ids uuid[]) returns table (joueur_a uuid, joueur_b uuid, poids smallint)
language sql stable security definer set search_path to 'public' as $$
  with nico as (
    select f.joueur_a, f.joueur_b, f.poids from affinites f
    where f.joueur_a = any (p_ids) and f.joueur_b = any (p_ids)
  ), sh as (
    select least(s.joueur_id, s.cible_id) a, greatest(s.joueur_id, s.cible_id) b, sign(sum(s.poids))::smallint p
    from souhaits_affinite s
    where s.joueur_id = any (p_ids) and s.cible_id = any (p_ids)
    group by 1, 2
  )
  select * from nico
  union all
  select sh.a, sh.b, sh.p from sh
  where sh.p <> 0 and not exists (select 1 from nico n where n.joueur_a = sh.a and n.joueur_b = sh.b)
$$;
revoke execute on function public.affinites_moteur(uuid[]) from public, anon, authenticated;
grant execute on function public.affinites_moteur(uuid[]) to service_role;

-- ---------- Niveau auto-évalué (option « auto-évaluation privée ») ----------
-- Le joueur choisit son niveau (1 à 4) sans jamais voir celui de Nico (profils.niveau, CONFIDENTIEL).
-- Nico voit les déclarations à traiter avec son niveau actuel, et valide (copie dans profils) ou ignore.
-- Seul profils.niveau compte pour le moteur.
create table if not exists public.niveaux_declares (
  joueur_id uuid primary key references public.joueurs(id) on delete cascade,
  niveau smallint not null check (niveau between 1 and 4),
  traite boolean not null default false,
  updated_at timestamptz not null default now()
);
alter table public.niveaux_declares enable row level security;

create or replace function public.mon_niveau() returns smallint
language plpgsql stable security definer set search_path to 'public' as $$
declare v uuid := moi_id();
begin
  if v is null then raise exception 'Connexion requise : ouvre ton lien personnel'; end if;
  return (select niveau from niveaux_declares where joueur_id = v);
end $$;

-- p_niveau null = retirer sa déclaration
create or replace function public.maj_mon_niveau(p_niveau int) returns smallint
language plpgsql security definer set search_path to 'public' as $$
declare v uuid := moi_id();
begin
  if v is null then raise exception 'Connexion requise : ouvre ton lien personnel'; end if;
  if p_niveau is null then
    delete from niveaux_declares where joueur_id = v;
    return null;
  end if;
  if p_niveau not between 1 and 4 then raise exception 'Niveau invalide'; end if;
  insert into niveaux_declares (joueur_id, niveau) values (v, p_niveau)
  on conflict (joueur_id) do update set niveau = excluded.niveau, traite = false, updated_at = now()
    where niveaux_declares.niveau <> excluded.niveau;
  return p_niveau;
end $$;

revoke execute on function public.mon_niveau() from public, anon;
revoke execute on function public.maj_mon_niveau(int) from public, anon;
grant execute on function public.mon_niveau() to authenticated;
grant execute on function public.maj_mon_niveau(int) to authenticated;

-- Mode Nico : déclarations à traiter (différentes du niveau actuel ou joueur sans profil)
create or replace function public.admin_niveaux_declares(p_code text) returns json
language plpgsql security definer set search_path to 'public' as $$
begin
  perform admin_ok(p_code);
  update niveaux_declares d set traite = true
   from profils p where p.joueur_id = d.joueur_id and p.niveau = d.niveau and not d.traite;   -- déjà d'accord : rien à faire
  return (select coalesce(json_agg(json_build_object('id', j.id, 'prenom', j.prenom, 'declare', d.niveau, 'actuel', p.niveau, 'le', d.updated_at) order by d.updated_at), '[]'::json)
          from niveaux_declares d join joueurs j on j.id = d.joueur_id left join profils p on p.joueur_id = d.joueur_id
          where not d.traite and j.actif);
end $$;

-- p_valider : true = le niveau déclaré devient le niveau du joueur ; false = garder le niveau actuel
create or replace function public.admin_decider_niveau(p_code text, p_joueur uuid, p_valider boolean) returns void
language plpgsql security definer set search_path to 'public' as $$
declare n smallint;
begin
  perform admin_ok(p_code);
  select niveau into n from niveaux_declares where joueur_id = p_joueur;
  if n is null then raise exception 'Aucune déclaration pour ce joueur'; end if;
  if p_valider then
    insert into profils (joueur_id, niveau) values (p_joueur, n)
    on conflict (joueur_id) do update set niveau = excluded.niveau;
  end if;
  update niveaux_declares set traite = true where joueur_id = p_joueur;
end $$;

-- ---------- Genre du joueur connecté (avatar : coiffures et bijoux/maquillage ou barbe) ----------
-- mon_profil renvoie le genre (profils.genre, 1 homme / 2 femme) du joueur connecté SEULEMENT : jamais celui des autres.
-- Bascule de test : basculer_genre_test() inverse le genre du joueur dont l'id est dans reglages.bascule_genre_joueur.
-- Ce réglage n'est créé qu'à la main sur la PREPROD (pas dans ce fichier) : sans lui, la fonction refuse tout le monde.
create or replace function public.mon_profil() returns json
language sql stable security definer set search_path to 'public' as $$
  select json_build_object('id', j.id, 'prenom', j.prenom, 'equipe', j.equipe, 'pseudo', j.pseudo, 'avatar', j.avatar,
    'genre', (select p.genre from profils p where p.joueur_id = j.id),
    'peut_basculer_genre', exists (select 1 from reglages r where r.cle = 'bascule_genre_joueur' and r.valeur = j.id::text))
  from joueurs j where j.id = moi_id()
$$;

create or replace function public.basculer_genre_test() returns json
language plpgsql security definer set search_path to 'public' as $$
declare v uuid := moi_id();
begin
  if v is null or not exists (select 1 from reglages where cle = 'bascule_genre_joueur' and valeur = v::text) then
    raise exception 'Réservé aux tests';
  end if;
  insert into profils (joueur_id, niveau, genre) values (v, 2, 2)
  on conflict (joueur_id) do update set genre = case when profils.genre = 2 then 1 else 2 end;
  return mon_profil();
end $$;
revoke execute on function public.basculer_genre_test() from public, anon;
grant execute on function public.basculer_genre_test() to authenticated;
