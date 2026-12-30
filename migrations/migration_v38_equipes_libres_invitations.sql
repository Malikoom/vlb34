-- ============================================================
-- Migration v38 : équipes libres par invitations (remplace le « chacun se place sur un terrain » de la v22)
-- Une séance est en équipes libres quand composition = {libre: true, ...} (réglé dans Infos, v37).
-- Avant le début : un joueur « Présent » crée son équipe et invite d'autres présents (notification). L'invité rejoint
-- ou refuse ; rejoindre annule ses autres invitations. Tous les membres peuvent inviter ou retirer une invitation.
-- Taille max (membres + invitations) : 4 si 24 inscrits ou moins, 5 au-delà. Équipes max : 2 par terrain disponible
-- (mardi 1, jeudi 3, 2 s'il y a match). Les terrains ne sont pas montrés avant le début.
-- Au début : pg_cron appelle l'Edge Function « equipes » (action debut) même sans auto_equipes ; elle garde les équipes
-- formées (membres seulement), dissout les plus petites s'il y en a trop, tire les places au hasard, complète avec les
-- autres présents en mode équilibré et publie. Les invitations sans réponse tombent.
-- Prérequis : v22, v37. Ordre : ce SQL, puis l'Edge Function « equipes », puis le site. Peut être relancée.
-- ============================================================

create table if not exists public.equipes_libres (
  id uuid primary key default gen_random_uuid(),
  seance_id uuid not null references public.seances(id) on delete cascade,
  cree_par uuid references public.joueurs(id) on delete set null,
  created_at timestamptz not null default now()
);
create table if not exists public.equipes_libres_joueurs (
  equipe_id uuid not null references public.equipes_libres(id) on delete cascade,
  seance_id uuid not null references public.seances(id) on delete cascade,
  joueur_id uuid not null references public.joueurs(id) on delete cascade,
  statut text not null check (statut in ('membre', 'invite')),
  invite_par uuid references public.joueurs(id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (equipe_id, joueur_id)
);
create unique index if not exists equipes_libres_un_membre on public.equipes_libres_joueurs (seance_id, joueur_id) where statut = 'membre';
create index if not exists equipes_libres_seance on public.equipes_libres (seance_id);
alter table public.equipes_libres enable row level security;
alter table public.equipes_libres_joueurs enable row level security;

-- La v22 (se placer sur un terrain) n'est plus utilisée
drop function if exists public.choisir_equipe(uuid, uuid, int);

-- Séance ouverte aux équipes libres, verrouillée ; sinon erreur
create or replace function public.libre_seance(p_seance uuid) returns public.seances
language plpgsql security definer set search_path to 'public' as $$
declare s seances;
begin
  select * into s from seances where id = p_seance for update;
  if s.id is null or s.annulee then raise exception 'Séance introuvable ou annulée'; end if;
  if s.composition is null or coalesce((s.composition ->> 'libre')::boolean, false) is not true then
    raise exception 'Les équipes de cette séance sont faites par Nico';
  end if;
  if now() at time zone 'Europe/Paris' >= s.date + s.debut then raise exception 'La séance a commencé : les équipes sont faites'; end if;
  return s;
end $$;

create or replace function public.libre_present(p_seance uuid, p_joueur uuid) returns boolean
language sql stable security definer set search_path to 'public' as $$
  select exists (select 1 from reponses r join joueurs j on j.id = r.joueur_id
                 where r.seance_id = p_seance and r.joueur_id = p_joueur and r.statut = 'present' and j.actif)
$$;

-- 4 joueurs par équipe si 24 inscrits ou moins (présents + invités acceptés), 5 au-delà
create or replace function public.libre_taille_max(p_seance uuid) returns int
language sql stable security definer set search_path to 'public' as $$
  select case when (select count(*) from reponses where seance_id = p_seance and statut = 'present')
                 + (select count(*) from invites where seance_id = p_seance and statut = 'accepte') <= 24 then 4 else 5 end
$$;

-- 2 équipes par terrain disponible : mardi 1 terrain, sinon 3, ou 2 s'il y a match (comme le moteur)
create or replace function public.libre_nb_max(s public.seances) returns int
language sql stable set search_path to 'public' as $$
  select 2 * case when extract(isodow from s.date) = 2 then 1 when cardinality(coalesce(s.equipes_match, '{}')) > 0 then 2 else 3 end
$$;

create or replace function public.libre_nettoyer(p_seance uuid) returns void
language sql security definer set search_path to 'public' as $$
  delete from equipes_libres e where e.seance_id = p_seance
    and not exists (select 1 from equipes_libres_joueurs x where x.equipe_id = e.id and x.statut = 'membre')
$$;

-- Lecture publique : équipes en formation des séances libres à venir, par séance (prénoms seulement)
create or replace function public.equipes_libres_liste() returns json
language sql stable security definer set search_path to 'public' as $$
  select coalesce(json_object_agg(sid::text, eqs), '{}'::json) from (
    select e.seance_id sid, json_agg(json_build_object(
      'id', e.id,
      'membres', (select coalesce(json_agg(j.prenom order by x.created_at), '[]'::json) from equipes_libres_joueurs x join joueurs j on j.id = x.joueur_id
                  where x.equipe_id = e.id and x.statut = 'membre'),
      'invites', (select coalesce(json_agg(json_build_object('prenom', j.prenom, 'par', p.prenom) order by x.created_at), '[]'::json)
                  from equipes_libres_joueurs x join joueurs j on j.id = x.joueur_id left join joueurs p on p.id = x.invite_par
                  where x.equipe_id = e.id and x.statut = 'invite')
    ) order by e.created_at) eqs
    from equipes_libres e join seances s on s.id = e.seance_id
    where s.date >= (now() at time zone 'Europe/Paris')::date - 1 and coalesce((s.composition ->> 'libre')::boolean, false)
    group by e.seance_id) t
$$;
grant execute on function public.equipes_libres_liste() to anon, authenticated;

-- Créer son équipe (seul pour l'instant) ; renvoie son id
create or replace function public.libre_creer(p_seance uuid, p_joueur uuid) returns uuid
language plpgsql security definer set search_path to 'public' as $$
declare v uuid := joueur_effectif(p_joueur); s seances; e uuid;
begin
  s := libre_seance(p_seance);
  if not libre_present(p_seance, v) then raise exception 'Réponds « Présent » pour former une équipe'; end if;
  select equipe_id into e from equipes_libres_joueurs where seance_id = p_seance and joueur_id = v and statut = 'membre';
  if e is not null then return e; end if;
  if (select count(*) from equipes_libres where seance_id = p_seance) >= libre_nb_max(s) then
    raise exception 'Plus de place pour une nouvelle équipe (% au maximum) : rejoins-en une', libre_nb_max(s);
  end if;
  insert into equipes_libres (seance_id, cree_par) values (p_seance, v) returning id into e;
  delete from equipes_libres_joueurs where seance_id = p_seance and joueur_id = v and statut = 'invite';
  insert into equipes_libres_joueurs (equipe_id, seance_id, joueur_id, statut) values (e, p_seance, v, 'membre');
  return e;
end $$;
grant execute on function public.libre_creer(uuid, uuid) to anon, authenticated;

-- Inviter un présent sans équipe dans son équipe (créée au besoin)
create or replace function public.libre_inviter(p_seance uuid, p_joueur uuid, p_invite uuid) returns void
language plpgsql security definer set search_path to 'public' as $$
declare v uuid := joueur_effectif(p_joueur); e uuid; t int; moi text; jour text;
begin
  e := libre_creer(p_seance, p_joueur);   -- vérifie la séance et le joueur ; crée l'équipe s'il n'en a pas
  if p_invite = v then return; end if;
  if not libre_present(p_seance, p_invite) then raise exception 'Ce joueur n''est pas inscrit « Présent »'; end if;
  if exists (select 1 from equipes_libres_joueurs where seance_id = p_seance and joueur_id = p_invite and statut = 'membre') then
    raise exception 'Ce joueur est déjà dans une équipe';
  end if;
  if exists (select 1 from equipes_libres_joueurs where equipe_id = e and joueur_id = p_invite) then return; end if;
  t := libre_taille_max(p_seance);
  if (select count(*) from equipes_libres_joueurs where equipe_id = e) >= t then
    raise exception 'Ton équipe est complète (% joueurs, invitations comprises)', t;
  end if;
  insert into equipes_libres_joueurs (equipe_id, seance_id, joueur_id, statut, invite_par) values (e, p_seance, p_invite, 'invite', v);
  select coalesce(pseudo, prenom) into moi from joueurs where id = v;
  select to_char(date, 'DD/MM') into jour from seances where id = p_seance;
  begin
    perform notifier(array[p_invite], 'equipes', 'Invitation dans une équipe', moi || ' t''invite dans son équipe pour la séance du ' || jour || '. Touche pour répondre.', './', 'libinv:' || e || ':' || p_invite || ':' || now()::text);
  exception when undefined_function then null;   -- base sans notifications
  end;
end $$;
grant execute on function public.libre_inviter(uuid, uuid, uuid) to anon, authenticated;

-- Rejoindre (p_ok) ou refuser une invitation ; rejoindre annule ses autres invitations
create or replace function public.libre_repondre(p_equipe uuid, p_joueur uuid, p_ok boolean) returns void
language plpgsql security definer set search_path to 'public' as $$
declare v uuid := joueur_effectif(p_joueur); sid uuid;
begin
  select seance_id into sid from equipes_libres_joueurs where equipe_id = p_equipe and joueur_id = v and statut = 'invite';
  if sid is null then raise exception 'Cette invitation n''existe plus'; end if;
  perform libre_seance(sid);
  if not p_ok then
    delete from equipes_libres_joueurs where equipe_id = p_equipe and joueur_id = v;
    return;
  end if;
  if exists (select 1 from equipes_libres_joueurs where seance_id = sid and joueur_id = v and statut = 'membre') then
    raise exception 'Tu es déjà dans une équipe : quitte-la d''abord';
  end if;
  update equipes_libres_joueurs set statut = 'membre' where equipe_id = p_equipe and joueur_id = v;
  delete from equipes_libres_joueurs where seance_id = sid and joueur_id = v and statut = 'invite';
end $$;
grant execute on function public.libre_repondre(uuid, uuid, boolean) to anon, authenticated;

-- Quitter son équipe ; une équipe sans membre disparaît (avec ses invitations)
create or replace function public.libre_quitter(p_seance uuid, p_joueur uuid) returns void
language plpgsql security definer set search_path to 'public' as $$
declare v uuid := joueur_effectif(p_joueur);
begin
  perform libre_seance(p_seance);
  delete from equipes_libres_joueurs where seance_id = p_seance and joueur_id = v and statut = 'membre';
  perform libre_nettoyer(p_seance);
end $$;
grant execute on function public.libre_quitter(uuid, uuid) to anon, authenticated;

-- Retirer une invitation en attente de son équipe (tout membre)
create or replace function public.libre_annuler(p_seance uuid, p_joueur uuid, p_invite uuid) returns void
language plpgsql security definer set search_path to 'public' as $$
declare v uuid := joueur_effectif(p_joueur); e uuid;
begin
  perform libre_seance(p_seance);
  select equipe_id into e from equipes_libres_joueurs where seance_id = p_seance and joueur_id = v and statut = 'membre';
  if e is null then raise exception 'Tu n''es dans aucune équipe'; end if;
  delete from equipes_libres_joueurs where equipe_id = e and joueur_id = p_invite and statut = 'invite';
end $$;
grant execute on function public.libre_annuler(uuid, uuid, uuid) to anon, authenticated;

revoke execute on function public.libre_seance(uuid) from public, anon, authenticated;
revoke execute on function public.libre_present(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.libre_taille_max(uuid) from public, anon, authenticated;
revoke execute on function public.libre_nb_max(public.seances) from public, anon, authenticated;
revoke execute on function public.libre_nettoyer(uuid) from public, anon, authenticated;

-- Un joueur qui n'est plus « Présent » quitte son équipe et perd ses invitations (remplace la version v22)
create or replace function public.equipes_libres_retirer() returns trigger
language plpgsql security definer set search_path to 'public' as $$
begin
  if old.statut is distinct from 'present' then return null; end if;
  if tg_op = 'UPDATE' and new.statut = 'present' then return null; end if;
  delete from equipes_libres_joueurs where seance_id = old.seance_id and joueur_id = old.joueur_id;
  perform libre_nettoyer(old.seance_id);
  return null;
end $$;
drop trigger if exists reponses_equipes_libres on public.reponses;
create trigger reponses_equipes_libres after update of statut or delete on public.reponses
  for each row execute function public.equipes_libres_retirer();

-- Fin des équipes libres (publiées au début, figées ou désactivées par un admin) : les équipes en formation disparaissent
create or replace function public.equipes_libres_fin() returns trigger
language plpgsql security definer set search_path to 'public' as $$
begin
  if coalesce((old.composition ->> 'libre')::boolean, false) and not coalesce((new.composition ->> 'libre')::boolean, false) then
    delete from equipes_libres where seance_id = new.id;
  end if;
  return null;
end $$;
drop trigger if exists seances_equipes_libres_fin on public.seances;
create trigger seances_equipes_libres_fin after update of composition on public.seances
  for each row execute function public.equipes_libres_fin();

-- Notification d'ouverture : nouveau texte (le reste de la v22 ne change pas)
create or replace function public.notif_seance() returns trigger
language plpgsql security definer set search_path to 'public' as $$
declare inscrits uuid[]; jour text; lib_avant boolean; lib_apres boolean;
begin
  if new.date < (now() at time zone 'Europe/Paris')::date then return null; end if;
  jour := to_char(new.date, 'DD/MM');
  select array_agg(joueur_id) into inscrits from reponses where seance_id = new.id and statut in ('present', 'pas_sur');
  if new.annulee and not old.annulee then
    perform notifier(inscrits, 'seance', 'Séance annulée', 'La séance du ' || jour || ' est annulée.', './', 'annulee:' || new.id || ':' || now()::text);
  elsif not new.annulee and (new.date, new.debut, new.fin) is distinct from (old.date, old.debut, old.fin) then
    perform notifier(inscrits, 'seance', 'Séance modifiée', 'Séance du ' || jour || ' : ' || replace(to_char(new.debut, 'HH24"h"MI'), 'h00', 'h') || ' - ' || replace(to_char(new.fin, 'HH24"h"MI'), 'h00', 'h') || '.', './', 'modif:' || new.id || ':' || now()::text);
  elsif not new.annulee and old.annulee then
    perform notifier(inscrits, 'seance', 'Séance rétablie', 'La séance du ' || jour || ' a bien lieu.', './', 'retablie:' || new.id || ':' || now()::text);
  end if;
  lib_avant := old.composition is not null and coalesce((old.composition ->> 'libre')::boolean, false);
  lib_apres := new.composition is not null and coalesce((new.composition ->> 'libre')::boolean, false);
  if not new.annulee and lib_apres and not lib_avant then
    perform notifier(inscrits, 'equipes', 'Formez vos équipes', 'Séance du ' || jour || ' : crée ton équipe et invite tes partenaires. Les équipes seront complétées au début de la séance.', './', 'libre:' || new.id);
  elsif not new.annulee and new.composition is not null and not lib_apres and (old.composition is null or lib_avant) then
    perform notifier((select array_agg(joueur_id) from reponses where seance_id = new.id and statut = 'present'),
      'equipes', 'Équipes du jour', 'Les équipes du ' || jour || ' sont prêtes : regarde dans quelle équipe tu es.', './', 'equipes:' || new.id);
  end if;
  return null;
end $$;

-- Génération au début : aussi pour les séances en équipes libres, même sans auto_equipes (remplace la version v37)
create or replace function public.equipes_auto_lancer() returns integer
language plpgsql security definer set search_path to 'public' as $$
declare s record; n int := 0; paris timestamp := now() at time zone 'Europe/Paris';
        u text := (select regexp_replace(valeur, '/notifs/?$', '/equipes') from reglages where cle = 'notifs_url');
begin
  begin   -- historique de pg_cron : 14 jours suffisent (offre gratuite)
    delete from cron.job_run_details where end_time < now() - interval '14 days';
  exception when others then null;
  end;
  if u is null then return 0; end if;
  for s in select x.id from seances x
           where not x.annulee
             and ((x.auto_equipes and x.composition is null) or coalesce((x.composition ->> 'libre')::boolean, false))
             and x.date = paris::date and paris >= x.date + x.debut and paris < x.date + x.fin
             and (select count(*) from reponses r where r.seance_id = x.id and r.statut = 'present')
               + (select count(*) from invites i where i.seance_id = x.id and i.statut = 'accepte') >= 6
  loop
    perform net.http_post(url := u, body := jsonb_build_object('action', 'debut', 'seance', s.id), timeout_milliseconds := 30000);
    n := n + 1;
  end loop;
  return n;
end $$;
revoke execute on function public.equipes_auto_lancer() from public, anon, authenticated;

notify pgrst, 'reload schema';
