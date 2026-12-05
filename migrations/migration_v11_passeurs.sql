-- ============================================================
-- Migration v11 : passeur de chaque équipe affiché dans une autre couleur
-- À lancer UNE FOIS dans Supabase > SQL Editor (après v10).
-- Poussez le nouvel index.html APRÈS cette migration.
--
-- `profils` reste CONFIDENTIEL : on n'expose ni les niveaux ni l'échelle 0/1/2.
--  - passeurs_du_jour() (public) : pour chaque séance de equipes_du_jour(), les prénoms
--    retenus comme passeur DANS CHAQUE ÉQUIPE composée : le(s) « rôle principal » (2),
--    à défaut le(s) « si besoin » (1). Rien pour les joueurs hors composition.
--  - admin_passeurs(p_code) (mode Nico) : prénom + rôle 1/2 des joueurs actifs passeurs,
--    pour recalculer la couleur pendant le glisser-déposer.
-- ============================================================
create or replace function passeurs_du_jour() returns json
language sql stable security definer set search_path = public as $$
  with eq as (
    select s.id, e.ord, e.equipe
    from seances s, jsonb_array_elements(s.composition -> 'equipes') with ordinality e(equipe, ord)
    where s.composition is not null
      and jsonb_typeof(s.composition -> 'equipes') = 'array'
      and s.date >= (now() at time zone 'Europe/Paris')::date - 1
  ), m as (
    select eq.id, eq.ord, j.prenom, p.passeur
    from eq
    cross join lateral jsonb_array_elements_text(case when jsonb_typeof(eq.equipe) = 'array' then eq.equipe else '[]'::jsonb end) n(prenom)
    join joueurs j on j.prenom = n.prenom
    join profils p on p.joueur_id = j.id
    where p.passeur > 0
  ), choisis as (
    select id, prenom from (
      select m.*, max(passeur) over (partition by id, ord) as mx from m
    ) x where passeur = mx
  )
  select coalesce(json_object_agg(id::text, noms), '{}'::json)
  from (select id, json_agg(distinct prenom) as noms from choisis group by id) t;
$$;
grant execute on function passeurs_du_jour() to anon, authenticated;

create or replace function admin_passeurs(p_code text) returns json
language plpgsql security definer set search_path = public as $$
declare res json;
begin
  perform admin_ok(p_code);
  select coalesce(json_object_agg(j.prenom, p.passeur), '{}'::json) into res
  from joueurs j join profils p on p.joueur_id = j.id
  where j.actif and p.passeur > 0;
  return res;
end $$;
