-- ============================================================
-- Migration v34 : « J'aime jouer avec » ne compte que s'il est réciproque
-- * affinites_moteur : +1 si les deux joueurs s'apprécient ; -1 dès qu'un des deux préfère éviter l'autre ;
--   un « aime » à sens unique est sans effet. La paire d'un admin prime toujours.
-- * Aucune donnée modifiée. Sans dépendance avec le site. Peut être relancée.
-- ============================================================
create or replace function public.affinites_moteur(p_ids uuid[]) returns table (joueur_a uuid, joueur_b uuid, poids smallint)
language sql stable security definer set search_path to 'public' as $$
  with nico as (
    select f.joueur_a, f.joueur_b, f.poids from affinites f
    where f.joueur_a = any (p_ids) and f.joueur_b = any (p_ids)
  ), sh as (
    select least(s.joueur_id, s.cible_id) a, greatest(s.joueur_id, s.cible_id) b,
           (case when min(s.poids) < 0 then -1 when count(*) = 2 then 1 else 0 end)::smallint p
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
