-- ============================================================
-- Migration v8 : Nico peut ajouter lui-même un(e) invité(e) (il en est le demandeur, accepté d'office)
-- À lancer UNE FOIS dans Supabase > SQL Editor (après migration_v7_equipes.sql)
-- Poussez le nouvel index.html seulement APRÈS cette migration.
-- ============================================================
create or replace function admin_ajouter_invite(p_code text, p_seance uuid, p_demandeur uuid, p_prenom text) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform admin_ok(p_code);
  p_prenom := btrim(coalesce(p_prenom, ''));
  if length(p_prenom) not between 1 and 40 then raise exception 'Prénom invalide'; end if;
  if not exists (select 1 from joueurs where id = p_demandeur) then raise exception 'Demandeur inconnu'; end if;
  insert into invites (seance_id, demandeur_id, prenom, statut) values (p_seance, p_demandeur, p_prenom, 'accepte');
end $$;
