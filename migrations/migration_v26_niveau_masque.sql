-- v26 : le niveau initial reste masqué tant que le joueur n'a pas enregistré le sien
-- - rien d'enregistré : rien n'est affiché ;
-- - même niveau que l'initial : il devient « mon niveau » tout de suite, sans validation ;
-- - niveau différent : demande en attente, sans révéler le niveau initial ;
-- - une fois la demande tranchée par un admin (validée ou non), le niveau retenu est affiché.
-- À lancer avant de pousser le site. Prérequis : v25.

-- vrai dès que le joueur a le droit de voir son niveau en cours
alter table public.profils add column if not exists niveau_montre boolean not null default false;
-- demandes déjà tranchées avant la v26 : le niveau est connu du joueur
update public.profils p set niveau_montre = true
  from public.niveaux_declares d where d.joueur_id = p.joueur_id and d.traite and not p.niveau_montre;

-- actuel est null tant que le niveau est masqué : la réponse ne trahit pas son existence
create or replace function public.mes_niveaux() returns json
language plpgsql stable security definer set search_path = public as $$
declare v uuid := moi_id(); a smallint; d smallint;
begin
  if v is null then raise exception 'Connexion requise : ouvre ton lien personnel'; end if;
  select niveau into a from profils where joueur_id = v and niveau_montre;
  select niveau into d from niveaux_declares where joueur_id = v and not traite;
  return json_build_object('actuel', a, 'demande', case when d is distinct from a then d end);
end $$;

-- p_niveau null = retirer sa demande ; égal au niveau en cours = le confirmer (il devient visible)
create or replace function public.maj_mon_niveau(p_niveau int) returns smallint
language plpgsql security definer set search_path = public as $$
declare v uuid := moi_id();
begin
  if v is null then raise exception 'Connexion requise : ouvre ton lien personnel'; end if;
  if p_niveau not between 1 and 5 then raise exception 'Niveau invalide'; end if;
  if p_niveau is null then
    delete from niveaux_declares where joueur_id = v;
    return null;
  end if;
  update profils set niveau_montre = true where joueur_id = v and niveau = p_niveau;
  if found then
    delete from niveaux_declares where joueur_id = v;
    return p_niveau;
  end if;
  insert into niveaux_declares (joueur_id, niveau) values (v, p_niveau)
  on conflict (joueur_id) do update set niveau = excluded.niveau, traite = false, updated_at = now()
    where niveaux_declares.niveau <> excluded.niveau or niveaux_declares.traite;
  return p_niveau;
end $$;

create or replace function public.admin_niveaux_declares(p_code text) returns json
language plpgsql security definer set search_path = public as $$
begin
  perform admin_ok(p_code);
  -- niveau aligné entre-temps sur la demande : rien à trancher, le joueur le voit
  update profils p set niveau_montre = true
    from niveaux_declares d where d.joueur_id = p.joueur_id and d.niveau = p.niveau and not d.traite;
  update niveaux_declares d set traite = true
    from profils p where p.joueur_id = d.joueur_id and p.niveau = d.niveau and not d.traite;
  return (select coalesce(json_agg(json_build_object('id', j.id, 'prenom', j.prenom, 'declare', d.niveau, 'actuel', p.niveau, 'le', d.updated_at) order by d.updated_at), '[]'::json)
          from niveaux_declares d join joueurs j on j.id = d.joueur_id left join profils p on p.joueur_id = d.joueur_id
          where not d.traite and j.actif);
end $$;

-- p_valider : true = le niveau demandé devient le niveau du joueur ; false = garder le niveau actuel.
-- Dans les deux cas le joueur voit ensuite le niveau retenu.
create or replace function public.admin_decider_niveau(p_code text, p_joueur uuid, p_valider boolean) returns void
language plpgsql security definer set search_path = public as $$
declare n smallint;
begin
  perform admin_ok(p_code);
  select niveau into n from niveaux_declares where joueur_id = p_joueur;
  if n is null then raise exception 'Aucune déclaration pour ce joueur'; end if;
  if p_valider then
    insert into profils (joueur_id, niveau, niveau_montre) values (p_joueur, n, true)
    on conflict (joueur_id) do update set niveau = excluded.niveau, niveau_montre = true;
  else
    update profils set niveau_montre = true where joueur_id = p_joueur;
  end if;
  update niveaux_declares set traite = true where joueur_id = p_joueur;
end $$;
