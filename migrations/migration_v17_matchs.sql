-- v17 : matchs de championnat (Blocklieu, Ace-Culés) intégrés à l'appli (remplace les Google Sheets)
-- PREPROD seulement pour l'instant. Prérequis : v15 (liens personnels, moi_id(), joueur_effectif()).
-- Membres d'une équipe = joueurs.equipe (déjà utilisé par le moteur d'équipes).
-- Capitaine et adjoint : reconnus par leur session (lien personnel), jamais via p_joueur. Le mode Nico (code admin) a les mêmes droits.
-- Les données (calendrier, dispos, résultats) sont importées par SQL, hors dépôt.

create table if not exists public.equipes_comp (
  id text primary key,                         -- même valeur que joueurs.equipe (Blocklieu, AceCules)
  nom text not null,                           -- nom affiché (Ace-Culés)
  poule text,                                  -- « Niveau 3 - Poule 2 »
  club_re text,                                -- nom sur volley34.fr (VLB34/BLOCKLIEU)
  salle_domicile text,                         -- gymnase des matchs à domicile (lien Maps/Waze)
  min_joueurs int not null default 4 check (min_joueurs between 1 and 12),
  sets_gagnants int not null default 3 check (sets_gagnants between 1 and 5),
  journee_retour int not null default 8,
  capitaine_id uuid references public.joueurs(id) on delete set null,
  adjoint_id uuid references public.joueurs(id) on delete set null
);

create table if not exists public.matchs_comp (
  id uuid primary key default gen_random_uuid(),
  equipe_id text not null references public.equipes_comp(id) on update cascade,
  journee int not null check (journee between 1 and 60),
  date date not null,
  heure time not null,
  domicile boolean not null,
  ville text not null,                         -- ville du match (BEAULIEU, CLAPIERS…)
  salle text,                                  -- gymnase (extérieur)
  adversaire text not null,                    -- « CLAPIERS / Flying Cats »
  sets_pour int check (sets_pour between 0 and 5),
  sets_contre int check (sets_contre between 0 and 5),
  joue uuid[] not null default '{}',           -- joueurs ayant réellement joué
  unique (equipe_id, journee)
);
create index if not exists matchs_comp_date on public.matchs_comp (date);

create table if not exists public.dispos_comp (
  match_id uuid not null references public.matchs_comp(id) on delete cascade,
  joueur_id uuid not null references public.joueurs(id) on delete cascade,
  statut text not null check (statut in ('oui', 'pas_sur', 'non')),
  updated_at timestamptz not null default now(),
  primary key (match_id, joueur_id)
);

create table if not exists public.classement_cache (
  equipe_id text primary key references public.equipes_comp(id) on update cascade on delete cascade,
  donnees jsonb not null,
  maj_le timestamptz not null default now()
);

alter table public.equipes_comp enable row level security;
alter table public.matchs_comp enable row level security;
alter table public.dispos_comp enable row level security;
alter table public.classement_cache enable row level security;

-- Le jour d'un match, la séance du club le sait (bouton « Match » qui clignote, 2 terrains le jeudi)
create or replace function public.sync_equipes_match() returns trigger
language plpgsql security definer set search_path to 'public' as $$
begin
  if tg_op in ('UPDATE', 'DELETE') and not exists (select 1 from matchs_comp m where m.equipe_id = old.equipe_id and m.date = old.date) then
    update seances set equipes_match = array_remove(equipes_match, old.equipe_id) where date = old.date;
  end if;
  if tg_op in ('INSERT', 'UPDATE') then
    update seances set equipes_match = array_append(coalesce(equipes_match, '{}'), new.equipe_id)
    where date = new.date and not (new.equipe_id = any (coalesce(equipes_match, '{}')));
  end if;
  return null;
end $$;
drop trigger if exists matchs_comp_sync on public.matchs_comp;
create trigger matchs_comp_sync after insert or update of date, equipe_id or delete on public.matchs_comp
  for each row execute function public.sync_equipes_match();

-- Séances créées après les matchs : même synchronisation
create or replace function public.seance_equipes_match() returns trigger
language plpgsql security definer set search_path to 'public' as $$
begin
  new.equipes_match := (select coalesce(array_agg(distinct e order by e), '{}') from (
    select unnest(coalesce(new.equipes_match, '{}')) e union select m.equipe_id from matchs_comp m where m.date = new.date) x);
  return new;
end $$;
drop trigger if exists seances_equipes_match on public.seances;
create trigger seances_equipes_match before insert on public.seances
  for each row execute function public.seance_equipes_match();

-- Droits capitaine : capitaine ou adjoint connecté par son lien, ou mode Nico
create or replace function public.cap_ok(p_equipe text, p_code text) returns void
language plpgsql security definer set search_path to 'public' as $$
declare v uuid := moi_id();
begin
  if v is not null and exists (select 1 from equipes_comp e where e.id = p_equipe and v in (e.capitaine_id, e.adjoint_id)) then return; end if;
  if p_code is not null then perform admin_ok(p_code); return; end if;
  raise exception 'Réservé au capitaine et à son adjoint';
end $$;

-- Matchs des équipes du joueur (à venir et passés), avec dispos, résultats et droits capitaine
create or replace function public.matchs_liste(p_joueur uuid default null) returns json
language plpgsql stable security definer set search_path to 'public' as $$
declare v uuid := joueur_effectif(p_joueur, true); eq text; c uuid := moi_id();
begin
  select equipe into eq from joueurs where id = v and actif;
  if eq is null then return json_build_object('equipes', '[]'::json, 'matchs', '[]'::json); end if;
  return json_build_object(
    'equipes', (select coalesce(json_agg(json_build_object(
        'id', e.id, 'nom', e.nom, 'poule', e.poule, 'salle_domicile', e.salle_domicile,
        'min', e.min_joueurs, 'sets', e.sets_gagnants, 'retour', e.journee_retour,
        'capitaine', (select prenom from joueurs where id = e.capitaine_id),
        'adjoint', (select prenom from joueurs where id = e.adjoint_id),
        'cap', c is not null and c in (e.capitaine_id, e.adjoint_id),
        'membres', (select coalesce(json_agg(j.prenom order by j.prenom), '[]'::json) from joueurs j where j.equipe = e.id and j.actif)
      )), '[]'::json) from equipes_comp e where e.id = eq),
    'matchs', (select coalesce(json_agg(json_build_object(
        'id', m.id, 'equipe', m.equipe_id, 'journee', m.journee, 'date', m.date, 'heure', left(m.heure::text, 5),
        'domicile', m.domicile, 'ville', m.ville, 'salle', m.salle, 'adversaire', m.adversaire,
        'sets_pour', m.sets_pour, 'sets_contre', m.sets_contre,
        'joue', (select coalesce(json_agg(j.prenom order by j.prenom), '[]'::json) from joueurs j where j.id = any (m.joue)),
        'dispos', (select coalesce(json_agg(json_build_object('prenom', j.prenom, 'statut', d.statut) order by j.prenom), '[]'::json)
                   from dispos_comp d join joueurs j on j.id = d.joueur_id where d.match_id = m.id),
        'moi', (select statut from dispos_comp d where d.match_id = m.id and d.joueur_id = v)
      ) order by m.date, m.heure), '[]'::json) from matchs_comp m where m.equipe_id = eq)
  );
end $$;

-- Le joueur répond pour un match de son équipe (vide = annuler), jusqu'au jour du match inclus
create or replace function public.maj_ma_dispo(p_match uuid, p_joueur uuid, p_statut text) returns void
language plpgsql security definer set search_path to 'public' as $$
declare v uuid := joueur_effectif(p_joueur); m matchs_comp;
begin
  select * into m from matchs_comp where id = p_match;
  if m.id is null then raise exception 'Match introuvable'; end if;
  if not exists (select 1 from joueurs where id = v and actif and equipe = m.equipe_id) then raise exception 'Tu ne fais pas partie de cette équipe'; end if;
  if m.date < (now() at time zone 'Europe/Paris')::date then raise exception 'Ce match est passé'; end if;
  if coalesce(p_statut, '') = '' then delete from dispos_comp where match_id = p_match and joueur_id = v; return; end if;
  if p_statut not in ('oui', 'pas_sur', 'non') then raise exception 'Réponse inconnue'; end if;
  insert into dispos_comp (match_id, joueur_id, statut) values (p_match, v, p_statut)
    on conflict (match_id, joueur_id) do update set statut = excluded.statut, updated_at = now();
end $$;

-- Capitaine : réponse d'un membre (pour un joueur sans téléphone, par exemple)
create or replace function public.cap_dispo(p_code text, p_match uuid, p_joueur uuid, p_statut text) returns void
language plpgsql security definer set search_path to 'public' as $$
declare m matchs_comp;
begin
  select * into m from matchs_comp where id = p_match;
  if m.id is null then raise exception 'Match introuvable'; end if;
  perform cap_ok(m.equipe_id, p_code);
  if not exists (select 1 from joueurs where id = p_joueur and actif and equipe = m.equipe_id) then raise exception 'Ce joueur ne fait pas partie de l''équipe'; end if;
  if coalesce(p_statut, '') = '' then delete from dispos_comp where match_id = p_match and joueur_id = p_joueur; return; end if;
  if p_statut not in ('oui', 'pas_sur', 'non') then raise exception 'Réponse inconnue'; end if;
  insert into dispos_comp (match_id, joueur_id, statut) values (p_match, p_joueur, p_statut)
    on conflict (match_id, joueur_id) do update set statut = excluded.statut, updated_at = now();
end $$;

-- Capitaine : score (null/null = effacer) et joueurs ayant joué (n'importe quel joueur actif du club)
create or replace function public.cap_resultat(p_code text, p_match uuid, p_pour int, p_contre int, p_joue uuid[]) returns void
language plpgsql security definer set search_path to 'public' as $$
declare m matchs_comp; s int;
begin
  select * into m from matchs_comp where id = p_match;
  if m.id is null then raise exception 'Match introuvable'; end if;
  perform cap_ok(m.equipe_id, p_code);
  if m.date > (now() at time zone 'Europe/Paris')::date then raise exception 'Le match n''a pas encore eu lieu'; end if;
  select sets_gagnants into s from equipes_comp where id = m.equipe_id;
  if (p_pour is null) <> (p_contre is null) then raise exception 'Saisis les deux scores'; end if;
  if p_pour is not null and not ((p_pour = s and p_contre between 0 and s - 1) or (p_contre = s and p_pour between 0 and s - 1)) then
    raise exception 'Score impossible : une équipe doit gagner % sets', s;
  end if;
  update matchs_comp set sets_pour = p_pour, sets_contre = p_contre,
    joue = coalesce((select array_agg(distinct j.id) from joueurs j where j.id = any (coalesce(p_joue, '{}')) and j.actif), '{}')
  where id = p_match;
end $$;

-- Capitaine : créer (p_id null) ou modifier un match
create or replace function public.cap_enregistrer_match(p_code text, p_id uuid, p_equipe text, p_journee int, p_date date, p_heure time,
  p_domicile boolean, p_ville text, p_salle text, p_adversaire text) returns uuid
language plpgsql security definer set search_path to 'public' as $$
declare eq text := p_equipe; r uuid;
begin
  if p_id is not null then select equipe_id into eq from matchs_comp where id = p_id; if eq is null then raise exception 'Match introuvable'; end if; end if;
  perform cap_ok(eq, p_code);
  if p_journee is null or p_date is null or p_heure is null or p_domicile is null then raise exception 'Journée, date, heure et lieu sont obligatoires'; end if;
  if coalesce(btrim(p_ville), '') = '' or coalesce(btrim(p_adversaire), '') = '' then raise exception 'Ville et adversaire sont obligatoires'; end if;
  if char_length(p_ville) > 60 or char_length(coalesce(p_salle, '')) > 120 or char_length(p_adversaire) > 80 then raise exception 'Texte trop long'; end if;
  if exists (select 1 from matchs_comp where equipe_id = eq and journee = p_journee and id is distinct from p_id) then raise exception 'La journée % existe déjà', p_journee; end if;
  if p_id is null then
    insert into matchs_comp (equipe_id, journee, date, heure, domicile, ville, salle, adversaire)
    values (eq, p_journee, p_date, p_heure, p_domicile, btrim(upper(p_ville)), nullif(btrim(p_salle), ''), btrim(p_adversaire)) returning id into r;
  else
    update matchs_comp set journee = p_journee, date = p_date, heure = p_heure, domicile = p_domicile, ville = btrim(upper(p_ville)),
      salle = nullif(btrim(p_salle), ''), adversaire = btrim(p_adversaire) where id = p_id returning id into r;
  end if;
  return r;
end $$;

create or replace function public.cap_supprimer_match(p_code text, p_match uuid) returns void
language plpgsql security definer set search_path to 'public' as $$
declare eq text;
begin
  select equipe_id into eq from matchs_comp where id = p_match;
  if eq is null then raise exception 'Match introuvable'; end if;
  perform cap_ok(eq, p_code);
  delete from matchs_comp where id = p_match;
end $$;

revoke execute on function public.sync_equipes_match() from public, anon, authenticated;
revoke execute on function public.seance_equipes_match() from public, anon, authenticated;
revoke execute on function public.cap_ok(text, text) from public, anon, authenticated;

-- Les deux équipes (capitaine et adjoint : à renseigner par SQL selon les prénoms de la base)
insert into public.equipes_comp (id, nom, poule, club_re, min_joueurs, sets_gagnants, journee_retour) values
  ('Blocklieu', 'Blocklieu', 'Niveau 3 - Poule 2', 'VLB34/BLOCKLIEU', 4, 3, 8),
  ('AceCules', 'Ace-Culés', 'Niveau 4 - Poule 2', 'VLB34/ACE-CULES', 4, 3, 8)
on conflict (id) do nothing;
update public.equipes_comp e set capitaine_id = j.id from public.joueurs j where e.capitaine_id is null and
  ((e.id = 'Blocklieu' and j.prenom = 'Seb') or (e.id = 'AceCules' and j.prenom = 'Kevin'));
update public.equipes_comp e set adjoint_id = j.id from public.joueurs j where e.adjoint_id is null and
  ((e.id = 'Blocklieu' and j.prenom = 'Simon') or (e.id = 'AceCules' and j.prenom = 'Bryan'));
