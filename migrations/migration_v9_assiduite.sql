-- ============================================================
-- Migration v9 : assiduité basée sur les réponses d'inscription (et plus sur les présences saisies)
-- À lancer UNE FOIS dans Supabase > SQL Editor (après migration_v8_invites_nico.sql)
-- Poussez le nouvel index.html seulement APRÈS cette migration.
-- ============================================================
create or replace function admin_assiduite(p_code text) returns json
language plpgsql security definer set search_path = public as $$
declare res json;
begin
  perform admin_ok(p_code);
  select json_build_object(
    'total', (select count(*) from seances
              where not annulee and date < (now() at time zone 'Europe/Paris')::date),
    'joueurs', (select coalesce(json_agg(x order by x.prenom), '[]'::json) from (
        select j.prenom,
               count(*) filter (where r.statut = 'present') as present,
               count(*) filter (where r.statut = 'pas_sur') as pas_sur,
               count(*) filter (where r.statut = 'absent')  as absent,
               count(*) filter (where r.statut = 'match')   as match,
               count(*) filter (where r.statut is null)     as sans_reponse
        from joueurs j
        cross join seances s
        left join reponses r on r.joueur_id = j.id and r.seance_id = s.id
        where j.actif and not s.annulee and s.date < (now() at time zone 'Europe/Paris')::date
        group by j.id, j.prenom) x)
  ) into res;
  return res;
end $$;
