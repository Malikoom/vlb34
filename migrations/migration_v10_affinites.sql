-- ============================================================
-- Migration v10 : affinités entre joueurs (pondération de la composition des équipes)
-- À lancer UNE FOIS dans Supabase > SQL Editor (après migration_v9_assiduite.sql et v8).
-- Poussez le nouvel index.html et déployez l'Edge Function « equipes » APRÈS cette migration.
--
-- Poids : +1 « jouent bien ensemble », -1 « à éviter », -2 « jamais ensemble ».
-- CONFIDENTIEL comme les niveaux : RLS sans politique, lecture uniquement via les RPC admin
-- (code Nico) et par l'Edge Function (service_role). Aucune affinité réelle dans le dépôt.
-- ============================================================
create table if not exists affinites (
  joueur_a uuid not null references joueurs(id) on delete cascade,
  joueur_b uuid not null references joueurs(id) on delete cascade,
  poids smallint not null check (poids in (-2, -1, 1)),
  updated_at timestamptz not null default now(),
  primary key (joueur_a, joueur_b),
  check (joueur_a < joueur_b)          -- une seule ligne par paire, ordre canonique
);
alter table affinites enable row level security;

-- Liste des paires (mode Nico)
create or replace function admin_affinites(p_code text) returns json
language plpgsql security definer set search_path = public as $$
declare res json;
begin
  perform admin_ok(p_code);
  select coalesce(json_agg(x order by x.a, x.b), '[]'::json) into res from (
    select f.joueur_a as id_a, f.joueur_b as id_b, ja.prenom as a, jb.prenom as b, f.poids
    from affinites f join joueurs ja on ja.id = f.joueur_a join joueurs jb on jb.id = f.joueur_b
  ) x;
  return res;
end $$;

-- Ajouter / modifier une paire ; p_poids null ou 0 = supprimer
create or replace function admin_set_affinite(p_code text, p_a uuid, p_b uuid, p_poids int) returns void
language plpgsql security definer set search_path = public as $$
declare x uuid := least(p_a, p_b); y uuid := greatest(p_a, p_b);
begin
  perform admin_ok(p_code);
  if p_a is null or p_b is null or p_a = p_b then raise exception 'Choisis deux joueurs différents'; end if;
  if coalesce(p_poids, 0) = 0 then
    delete from affinites where joueur_a = x and joueur_b = y;
    return;
  end if;
  if p_poids not in (-2, -1, 1) then raise exception 'Poids invalide'; end if;
  insert into affinites (joueur_a, joueur_b, poids) values (x, y, p_poids)
  on conflict (joueur_a, joueur_b) do update set poids = excluded.poids, updated_at = now();
end $$;
