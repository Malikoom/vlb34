-- v18 : le mode Nico ne dépend plus d'un code partagé mais du profil (joueurs.admin), via la session du lien personnel.
-- PREPROD seulement pour l'instant. Prérequis : v15 (moi_id()), v17 (cap_ok).
-- Les fonctions admin_* gardent leur paramètre p_code (signatures inchangées) mais l'ignorent :
-- admin_ok() vérifie seulement que le joueur connecté est administrateur.
-- reglages.code_admin n'est plus utilisé (on peut le supprimer une fois la prod migrée).

alter table public.joueurs add column if not exists admin boolean not null default false;

create or replace function public.admin_ok(p_code text) returns void
language plpgsql security definer set search_path to 'public' as $$
begin
  if not exists (select 1 from joueurs where id = moi_id() and admin and actif) then
    perform pg_sleep(0.7);
    raise exception 'Réservé aux administrateurs (ouvre ton lien personnel)';
  end if;
end $$;

-- Pour les Edge Functions (clé service_role) : l'utilisateur Supabase de la requête est-il administrateur ?
create or replace function public.est_admin_uid(p_uid uuid) returns boolean
language sql stable security definer set search_path to 'public' as $$
  select exists (select 1 from sessions_joueur s join joueurs j on j.id = s.joueur_id where s.auth_uid = p_uid and j.admin and j.actif)
$$;
revoke execute on function public.est_admin_uid(uuid) from public, anon, authenticated;
grant execute on function public.est_admin_uid(uuid) to service_role;

-- Capitaine, adjoint ou administrateur
create or replace function public.cap_ok(p_equipe text, p_code text) returns void
language plpgsql security definer set search_path to 'public' as $$
declare v uuid := moi_id();
begin
  if v is not null and (exists (select 1 from equipes_comp e where e.id = p_equipe and v in (e.capitaine_id, e.adjoint_id))
                        or exists (select 1 from joueurs where id = v and admin and actif)) then return; end if;
  raise exception 'Réservé au capitaine, à son adjoint et aux administrateurs';
end $$;
revoke execute on function public.cap_ok(text, text) from public, anon, authenticated;

-- Le profil dit au site s'il faut montrer le cadenas
create or replace function public.mon_profil() returns json
language sql stable security definer set search_path to 'public' as $$
  select json_build_object('id', j.id, 'prenom', j.prenom, 'equipe', j.equipe, 'pseudo', j.pseudo, 'avatar', j.avatar, 'admin', j.admin,
    'genre', (select p.genre from profils p where p.joueur_id = j.id),
    'peut_basculer_genre', exists (select 1 from reglages r where r.cle = 'bascule_genre_joueur' and r.valeur = j.id::text))
  from joueurs j where j.id = moi_id()
$$;

-- Administrateurs actuels : Nico et Seb
update public.joueurs set admin = true where prenom in ('Nico', 'Seb');
