-- v25 : le joueur voit son niveau en cours (profils.niveau) et sa demande en attente dans « Mon espace »
-- Confidentialité : mes_niveaux() ne prend aucun paramètre et ne lit que le joueur de la session (moi_id()).
-- Personne ne peut demander le niveau d'un autre joueur ; les admins gardent admin_niveaux_declares.
-- À lancer avant de pousser le site. Prérequis : v24. mon_niveau() (v16) n'est plus utilisée par le site.

-- actuel : niveau utilisé pour les équipes (null si pas encore attribué)
-- demande : niveau demandé par le joueur, tant qu'un admin n'a ni validé ni gardé (null sinon)
create or replace function public.mes_niveaux() returns json
language plpgsql stable security definer set search_path = public as $$
declare v uuid := moi_id(); a smallint; d smallint;
begin
  if v is null then raise exception 'Connexion requise : ouvre ton lien personnel'; end if;
  select niveau into a from profils where joueur_id = v;
  select niveau into d from niveaux_declares where joueur_id = v and not traite;
  return json_build_object('actuel', a, 'demande', case when d is distinct from a then d end);
end $$;
revoke execute on function public.mes_niveaux() from public, anon;
grant execute on function public.mes_niveaux() to authenticated;

-- p_niveau null, ou égal au niveau en cours = retirer sa demande.
-- Une demande déjà traitée (validée ou non) peut être refaite.
create or replace function public.maj_mon_niveau(p_niveau int) returns smallint
language plpgsql security definer set search_path = public as $$
declare v uuid := moi_id();
begin
  if v is null then raise exception 'Connexion requise : ouvre ton lien personnel'; end if;
  if p_niveau not between 1 and 5 then raise exception 'Niveau invalide'; end if;
  if p_niveau is null or p_niveau = (select niveau from profils where joueur_id = v) then
    delete from niveaux_declares where joueur_id = v;
    return p_niveau;
  end if;
  insert into niveaux_declares (joueur_id, niveau) values (v, p_niveau)
  on conflict (joueur_id) do update set niveau = excluded.niveau, traite = false, updated_at = now()
    where niveaux_declares.niveau <> excluded.niveau or niveaux_declares.traite;
  return p_niveau;
end $$;
revoke execute on function public.maj_mon_niveau(int) from public, anon;
grant execute on function public.maj_mon_niveau(int) to authenticated;
