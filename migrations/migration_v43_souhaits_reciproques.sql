-- ============================================================
-- Migration v43 : les admins ne voient que les « J'aime jouer avec » réciproques
-- * admin_souhaits : un « aime » à sens unique ne compte pas dans les équipes (v34) ; il ne sort plus du serveur.
--   Les « préfère éviter » restent renvoyés, même à sens unique, car ils comptent.
-- * Aucune donnée modifiée. L'ancien site reste compatible. Peut être relancée.
-- ============================================================
create or replace function public.admin_souhaits(p_code text) returns json
language plpgsql security definer set search_path to 'public' as $$
begin
  perform admin_ok(p_code);
  return (select coalesce(json_agg(json_build_object('de', a.prenom, 'pour', b.prenom, 'poids', s.poids) order by a.prenom, b.prenom), '[]'::json)
          from souhaits_affinite s join joueurs a on a.id = s.joueur_id join joueurs b on b.id = s.cible_id
          where a.actif and b.actif
            and (s.poids < 0 or exists (select 1 from souhaits_affinite r where r.joueur_id = s.cible_id and r.cible_id = s.joueur_id and r.poids > 0)));
end $$;
