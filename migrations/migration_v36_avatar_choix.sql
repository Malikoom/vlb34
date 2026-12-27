-- v36 : avatar, nouveaux choix (plus d'onglets de thème dans l'éditeur, chaque ligne défile)
-- b 0-9 (barbes 5-9 manga ; bijoux 1-4 classiques, 5-9 manga), a 0-8 (5-8 manga), k 0-10 (5-10 manga), f 0-7 (3 terrain, 4-7 manga).
-- À lancer avant de pousser le site (sinon l'enregistrement d'un nouveau choix échoue). L'ancien site reste compatible.
create or replace function public.avatar_valide(a jsonb) returns boolean
language sql immutable as $$
  select a is null or (
    jsonb_typeof(a) = 'object'
    and coalesce((select bool_and(k in ('t','c','h','b','y','e','a','f','k','s','v','m')) from jsonb_object_keys(a) k), true)
    and coalesce((select bool_and(jsonb_typeof(v) = 'number' and (v::text)::numeric = trunc((v::text)::numeric)) from jsonb_each(a) e(k, v)), true)
    and coalesce((a->>'t')::int, 0) between 0 and 4
    and coalesce((a->>'c')::int, 0) between 0 and 9
    and coalesce((a->>'h')::int, 0) between 0 and 9
    and coalesce((a->>'b')::int, 0) between 0 and 9
    and coalesce((a->>'y')::int, 0) between 0 and 4
    and coalesce((a->>'e')::int, 0) between 0 and 4
    and coalesce((a->>'a')::int, 0) between 0 and 8
    and coalesce((a->>'f')::int, 0) between 0 and 7
    and coalesce((a->>'k')::int, 0) between 0 and 10
    and coalesce((a->>'s')::int, 0) between 0 and 1
    and coalesce((a->>'v')::int, 0) between 0 and 4
    and coalesce((a->>'m')::int, 0) between 0 and 7
  )
$$;
