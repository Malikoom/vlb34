-- ============================================================
-- Migration v12 : un seul passeur surligné par équipe
-- À lancer UNE FOIS dans Supabase > SQL Editor (après v11).
-- Poussez le nouvel index.html APRÈS cette migration.
--
-- Dans chaque équipe composée : le joueur au rôle de passeur le plus haut (2 puis 1).
-- Entre passeurs de même rôle, tirage « au hasard » mais stable (même résultat à chaque
-- affichage et pour tout le monde) : on prend la plus petite clé cle_tirage(id séance || ':' || prénom).
-- Le mode Nico (index.html, fonction cleTirage) applique exactement le même calcul.
-- ============================================================

-- Somme des codes des caractères pondérés par leur position (1, 2, 3…). Pas de sécurité en jeu :
-- sert seulement à départager des égalités de façon reproductible côté navigateur.
create or replace function cle_tirage(t text) returns bigint
language sql immutable set search_path = public as $$
  select coalesce(sum(ascii(c)::bigint * o), 0)
  from regexp_split_to_table(t, '') with ordinality x(c, o);
$$;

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
    select distinct on (id, ord) id, prenom
    from m
    order by id, ord, passeur desc, cle_tirage(id::text || ':' || prenom), prenom collate "C"
  )
  select coalesce(json_object_agg(id::text, noms), '{}'::json)
  from (select id, json_agg(prenom order by prenom) as noms from choisis group by id) t;
$$;
grant execute on function passeurs_du_jour() to anon, authenticated;
