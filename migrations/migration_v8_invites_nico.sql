-- ============================================================
-- Migration v8 : Nico peut ajouter lui-même un(e) invité(e) (sans joueur demandeur)
-- À lancer UNE FOIS dans Supabase > SQL Editor (après migration_v7_equipes.sql)
-- Poussez le nouvel index.html seulement APRÈS cette migration.
-- ============================================================

alter table invites alter column demandeur_id drop not null;

create or replace function admin_ajouter_invite(p_code text, p_seance uuid, p_prenom text) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform admin_ok(p_code);
  p_prenom := btrim(coalesce(p_prenom, ''));
  if length(p_prenom) not between 1 and 40 then raise exception 'Prénom invalide'; end if;
  insert into invites (seance_id, demandeur_id, prenom, statut) values (p_seance, null, p_prenom, 'accepte');
end $$;

-- admin_detail : un invité ajouté par Nico n'a pas de demandeur
create or replace function admin_detail(p_code text, p_seance uuid) returns json
language plpgsql security definer set search_path = public as $$
declare res json;
begin
  perform admin_ok(p_code);
  select json_build_object(
    'joueurs', (select coalesce(json_agg(json_build_object(
                  'id', j.id, 'prenom', j.prenom, 'statut', r.statut,
                  'apero', (r.apero_choix = 'oui'), 'venu', (p.joueur_id is not null)
                ) order by j.prenom), '[]'::json)
                from joueurs j
                left join reponses r on r.joueur_id = j.id and r.seance_id = p_seance
                left join presences p on p.joueur_id = j.id and p.seance_id = p_seance
                where j.actif),
    'invites', (select coalesce(json_agg(json_build_object(
                  'id', i.id, 'prenom', i.prenom, 'statut', i.statut, 'demandeur', coalesce(d.prenom, 'Nico')
                ) order by i.created_at), '[]'::json)
                from invites i left join joueurs d on d.id = i.demandeur_id
                where i.seance_id = p_seance)
  ) into res;
  return res;
end $$;
