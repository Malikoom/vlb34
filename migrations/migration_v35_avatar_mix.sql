-- v35 : avatar, mélange des thèmes Classique / Manga
-- Nouvelle clé "m" (0-7) : éléments pris dans le thème manga, 1 coiffure, 2 couleur des cheveux, 4 visage (yeux, expression).
-- Sans "m", le site garde l'ancien sens de "s" (s = 1 : tout en manga) : les avatars enregistrés ne changent pas.
-- À lancer avant de pousser le site (sinon l'enregistrement d'avatar échoue).
create or replace function public.avatar_valide(a jsonb) returns boolean
language sql immutable as $$
  select a is null or (
    jsonb_typeof(a) = 'object'
    and coalesce((select bool_and(k in ('t','c','h','b','y','e','a','f','k','s','v','m')) from jsonb_object_keys(a) k), true)
    and coalesce((select bool_and(jsonb_typeof(v) = 'number' and (v::text)::numeric = trunc((v::text)::numeric)) from jsonb_each(a) e(k, v)), true)
    and coalesce((a->>'t')::int, 0) between 0 and 4
    and coalesce((a->>'c')::int, 0) between 0 and 9
    and coalesce((a->>'h')::int, 0) between 0 and 9
    and coalesce((a->>'b')::int, 0) between 0 and 4
    and coalesce((a->>'y')::int, 0) between 0 and 4
    and coalesce((a->>'e')::int, 0) between 0 and 4
    and coalesce((a->>'a')::int, 0) between 0 and 4
    and coalesce((a->>'f')::int, 0) between 0 and 2
    and coalesce((a->>'k')::int, 0) between 0 and 4
    and coalesce((a->>'s')::int, 0) between 0 and 1
    and coalesce((a->>'v')::int, 0) between 0 and 4
    and coalesce((a->>'m')::int, 0) between 0 and 7
  )
$$;
