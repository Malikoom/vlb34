-- v31 : avatar, thème manga et forme du visage
-- Nouvelles clés : "s" thème (0 classique, 1 manga), "v" forme du visage (0 ovale, 1 carré doux, 2 pointu, 3 manga, 4 rond).
-- "h" va jusqu'à 9 (10 couleurs en manga ; le site ramène une couleur classique hors liste à la valeur par défaut).
-- À lancer avant de pousser le site (sinon l'enregistrement d'avatar échoue).
create or replace function public.avatar_valide(a jsonb) returns boolean
language sql immutable as $$
  select a is null or (
    jsonb_typeof(a) = 'object'
    and coalesce((select bool_and(k in ('t','c','h','b','y','e','a','f','k','s','v')) from jsonb_object_keys(a) k), true)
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
  )
$$;
