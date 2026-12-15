-- v19 : outil de test, PREPROD SEULEMENT (ne pas passer en prod).
-- Le joueur dont l'id est dans reglages.incarnation_joueur (Seb, réglage créé à la main sur la preprod)
-- peut « prêter » sa session à un autre joueur pour voir et agir comme lui, puis revenir à lui.
-- La session garde le vrai joueur dans sessions_joueur.vrai_joueur_id ; moi_id() suit le joueur incarné,
-- donc tout le site (droits admin et capitaine compris) se comporte comme pour lui.

alter table public.sessions_joueur add column if not exists vrai_joueur_id uuid references public.joueurs(id) on delete cascade;

-- Le vrai joueur de la session (celui du lien personnel)
create or replace function public.vrai_moi_id() returns uuid
language sql stable security definer set search_path to 'public' as $$
  select coalesce(s.vrai_joueur_id, s.joueur_id) from sessions_joueur s where s.auth_uid = auth.uid()
$$;

-- p_joueur null = revenir à soi
create or replace function public.incarner(p_joueur uuid) returns json
language plpgsql security definer set search_path to 'public' as $$
declare v uuid := vrai_moi_id();
begin
  if v is null or not exists (select 1 from reglages where cle = 'incarnation_joueur' and valeur = v::text) then
    raise exception 'Réservé au test sur la preprod';
  end if;
  if p_joueur is null or p_joueur = v then
    update sessions_joueur set joueur_id = v, vrai_joueur_id = null where auth_uid = auth.uid();
  else
    if not exists (select 1 from joueurs where id = p_joueur and actif) then raise exception 'Joueur introuvable'; end if;
    update sessions_joueur set joueur_id = p_joueur, vrai_joueur_id = v where auth_uid = auth.uid();
  end if;
  return mon_profil();
end $$;
revoke execute on function public.incarner(uuid) from public, anon;
grant execute on function public.incarner(uuid) to authenticated;

-- Profil : dit au site si l'outil est disponible et qui est vraiment derrière
create or replace function public.mon_profil() returns json
language sql stable security definer set search_path to 'public' as $$
  select json_build_object('id', j.id, 'prenom', j.prenom, 'equipe', j.equipe, 'pseudo', j.pseudo, 'avatar', j.avatar, 'admin', j.admin,
    'genre', (select p.genre from profils p where p.joueur_id = j.id),
    'peut_basculer_genre', exists (select 1 from reglages r where r.cle = 'bascule_genre_joueur' and r.valeur = j.id::text),
    'peut_incarner', exists (select 1 from reglages r where r.cle = 'incarnation_joueur' and r.valeur = vrai_moi_id()::text),
    'vrai_prenom', case when vrai_moi_id() <> j.id then (select prenom from joueurs where id = vrai_moi_id()) end)
  from joueurs j where j.id = moi_id()
$$;

-- Rouvrir un lien personnel remet la session sur son propriétaire
create or replace function public.claim(p_code text) returns json
language plpgsql security definer set search_path to 'public' as $$
declare
  v text := btrim(coalesce(p_code, ''));
  j joueurs%rowtype;
begin
  if auth.uid() is null then
    raise exception 'Session absente : connexion anonyme non activee';
  end if;
  if length(v) >= 8 then
    select * into j from joueurs
    where actif and (token = lower(v) or code_court = upper(replace(replace(v, '-', ''), ' ', '')))
    limit 1;
  end if;
  if j.id is null then
    perform pg_sleep(0.7);
    raise exception 'Lien ou code invalide';
  end if;
  insert into sessions_joueur (auth_uid, joueur_id) values (auth.uid(), j.id)
  on conflict (auth_uid) do update set joueur_id = excluded.joueur_id, vrai_joueur_id = null;
  return json_build_object('id', j.id, 'prenom', j.prenom, 'equipe', j.equipe);
end $$;
