-- v24 : 5 niveaux de joueurs au lieu de 4
-- Les niveaux 1 à 4 gardent leur valeur, le 5 (« Confirmé(e) ») s'ajoute en haut de l'échelle.
-- À lancer avant de pousser le site (sinon le choix du niveau 5 est refusé). Prérequis : v16.
-- Le passage des joueurs concernés de 4 à 5 est CONFIDENTIEL : fait par SQL, hors dépôt.

alter table public.profils drop constraint if exists profils_niveau_check;
alter table public.profils add constraint profils_niveau_check check (niveau between 1 and 5);

alter table public.niveaux_declares drop constraint if exists niveaux_declares_niveau_check;
alter table public.niveaux_declares add constraint niveaux_declares_niveau_check check (niveau between 1 and 5);

-- identique à la v16, avec 5 comme maximum
create or replace function public.maj_mon_niveau(p_niveau int) returns smallint
language plpgsql security definer set search_path = public as $$
declare v uuid := moi_id();
begin
  if v is null then raise exception 'Connexion requise : ouvre ton lien personnel'; end if;
  if p_niveau is null then
    delete from niveaux_declares where joueur_id = v;
    return null;
  end if;
  if p_niveau not between 1 and 5 then raise exception 'Niveau invalide'; end if;
  insert into niveaux_declares (joueur_id, niveau) values (v, p_niveau)
  on conflict (joueur_id) do update set niveau = excluded.niveau, traite = false, updated_at = now()
    where niveaux_declares.niveau <> excluded.niveau;
  return p_niveau;
end $$;
revoke execute on function public.maj_mon_niveau(int) from public, anon;
grant execute on function public.maj_mon_niveau(int) to authenticated;
