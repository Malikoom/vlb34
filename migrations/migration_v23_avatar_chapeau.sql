-- v23 : avatar, nouvelle clé "k" chapeau 0-5 (0 aucun, 1 casquette, 2 casquette à l'envers, 3 cowboy, 4 bonnet de Noël, 5 oreilles de chat)
-- Les autres clés ne changent pas (Blush/Fard et Bouc et moustache réutilisent les valeurs existantes de "b").
create or replace function public.avatar_valide(a jsonb) returns boolean
language sql immutable as $$
  select a is null or (
    jsonb_typeof(a) = 'object'
    and coalesce((select bool_and(k in ('t','c','h','b','y','e','a','f','k')) from jsonb_object_keys(a) k), true)
    and coalesce((select bool_and(jsonb_typeof(v) = 'number' and (v::text)::numeric = trunc((v::text)::numeric)) from jsonb_each(a) e(k, v)), true)
    and coalesce((a->>'t')::int, 0) between 0 and 4
    and coalesce((a->>'c')::int, 0) between 0 and 9
    and coalesce((a->>'h')::int, 0) between 0 and 5
    and coalesce((a->>'b')::int, 0) between 0 and 4
    and coalesce((a->>'y')::int, 0) between 0 and 4
    and coalesce((a->>'e')::int, 0) between 0 and 4
    and coalesce((a->>'a')::int, 0) between 0 and 4
    and coalesce((a->>'f')::int, 0) between 0 and 2
    and coalesce((a->>'k')::int, 0) between 0 and 5
  )
$$;
