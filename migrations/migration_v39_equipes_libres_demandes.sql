-- ============================================================
-- Migration v39 : équipes libres, demandes pour rejoindre une équipe et nouvelles limites (règles de Seb, 01/01/2027)
-- * Un joueur « Présent » sans équipe peut demander à rejoindre une équipe en formation (statut 'demande').
--   N'importe quel membre accepte ou refuse ; le demandeur peut annuler ; une seule demande à la fois.
--   Une demande compte dans la taille max, comme une invitation. Entrer dans une équipe (créer, rejoindre, être accepté)
--   annule toutes ses autres demandes et invitations. Invitation et demande croisées : il entre directement.
-- * Équipes max : 2 par terrain (mardi 1 terrain, sinon 3, 2 s'il y a un match À DOMICILE ; un match à l'extérieur n'occupe
--   pas de terrain), et pas plus d'une équipe pour 3 inscrits, arrondi au nombre pair inférieur (on joue par paires), 2 au minimum.
-- * Un joueur qui n'est plus « Présent » disparaît aussi des équipes déjà publiées (les autres ne bougent pas).
-- * Activer les équipes libres abandonne les équipes déjà publiées ; les arrêter n'en fait pas revenir.
-- * « Équipes du jour » est toujours envoyée à la fin des équipes libres, même si la séance avait déjà été publiée.
-- * Verrou de la séance pris aussi quand un joueur n'est plus « Présent » et avant de relire une invitation.
-- Prérequis : v38. Ordre : ce SQL, puis l'Edge Function « equipes », puis le site. Peut être relancée.
-- ============================================================

alter table public.equipes_libres_joueurs drop constraint if exists equipes_libres_joueurs_statut_check;
alter table public.equipes_libres_joueurs add constraint equipes_libres_joueurs_statut_check check (statut in ('membre', 'invite', 'demande'));

create unique index if not exists equipes_libres_une_demande on public.equipes_libres_joueurs (seance_id, joueur_id) where statut = 'demande';

create or replace function public.libre_nb_max(s public.seances) returns int
language sql stable set search_path to 'public' as $$
  select 2 * greatest(1, least(
    case when extract(isodow from s.date) = 2 then 1
         when exists (select 1 from matchs_comp m where m.date = s.date and m.domicile) then 2 else 3 end,
    ((select count(*) from reponses where seance_id = s.id and statut = 'present')
      + (select count(*) from invites where seance_id = s.id and statut = 'accepte'))::int / 6))
$$;
revoke execute on function public.libre_nb_max(public.seances) from public, anon, authenticated;

-- Fait entrer un joueur dans une équipe où il a une ligne (invitation ou demande) et annule ses autres demandes et invitations.
-- Interne : la séance est déjà verrouillée et le joueur sans équipe.
create or replace function public.libre_entrer(p_equipe uuid, p_joueur uuid) returns void
language plpgsql security definer set search_path to 'public' as $$
declare sid uuid;
begin
  update equipes_libres_joueurs set statut = 'membre' where equipe_id = p_equipe and joueur_id = p_joueur returning seance_id into sid;
  delete from equipes_libres_joueurs where seance_id = sid and joueur_id = p_joueur and statut <> 'membre';
end $$;
revoke execute on function public.libre_entrer(uuid, uuid) from public, anon, authenticated;

create or replace function public.libre_a_equipe(p_seance uuid, p_joueur uuid) returns boolean
language sql stable security definer set search_path to 'public' as $$
  select exists (select 1 from equipes_libres_joueurs where seance_id = p_seance and joueur_id = p_joueur and statut = 'membre')
$$;
revoke execute on function public.libre_a_equipe(uuid, uuid) from public, anon, authenticated;

create or replace function public.libre_notifier(p_joueurs uuid[], p_titre text, p_corps text, p_cle text) returns void
language plpgsql security definer set search_path to 'public' as $$
begin
  perform notifier(p_joueurs, 'equipes', p_titre, p_corps, './', p_cle || ':' || now()::text);
exception when undefined_function then null;   -- base sans notifications
end $$;
revoke execute on function public.libre_notifier(uuid[], text, text, text) from public, anon, authenticated;

create or replace function public.libre_creer(p_seance uuid, p_joueur uuid) returns uuid
language plpgsql security definer set search_path to 'public' as $$
declare v uuid := joueur_effectif(p_joueur); s seances; e uuid;
begin
  s := libre_seance(p_seance);
  if not libre_present(p_seance, v) then raise exception 'Réponds « Présent » pour former une équipe'; end if;
  select equipe_id into e from equipes_libres_joueurs where seance_id = p_seance and joueur_id = v and statut = 'membre';
  if e is not null then return e; end if;
  if (select count(*) from equipes_libres where seance_id = p_seance) >= libre_nb_max(s) then
    raise exception 'Plus de place pour une nouvelle équipe (% au maximum) : demande à en rejoindre une', libre_nb_max(s);
  end if;
  insert into equipes_libres (seance_id, cree_par) values (p_seance, v) returning id into e;
  delete from equipes_libres_joueurs where seance_id = p_seance and joueur_id = v;
  insert into equipes_libres_joueurs (equipe_id, seance_id, joueur_id, statut) values (e, p_seance, v, 'membre');
  return e;
end $$;

create or replace function public.libre_inviter(p_seance uuid, p_joueur uuid, p_invite uuid) returns void
language plpgsql security definer set search_path to 'public' as $$
declare v uuid := joueur_effectif(p_joueur); e uuid; t int; moi text; jour text; st text;
begin
  e := libre_creer(p_seance, p_joueur);   -- vérifie la séance et le joueur ; crée l'équipe s'il n'en a pas
  if p_invite = v then return; end if;
  if not libre_present(p_seance, p_invite) then raise exception 'Ce joueur n''est pas inscrit « Présent »'; end if;
  if libre_a_equipe(p_seance, p_invite) then raise exception 'Ce joueur est déjà dans une équipe'; end if;
  select statut into st from equipes_libres_joueurs where equipe_id = e and joueur_id = p_invite;
  if st = 'invite' then return; end if;
  if st = 'demande' then perform libre_repondre_demande(e, p_joueur, p_invite, true); return; end if;   -- il avait demandé : il entre
  t := libre_taille_max(p_seance);
  if (select count(*) from equipes_libres_joueurs where equipe_id = e) >= t then
    raise exception 'Ton équipe est complète (% joueurs, invitations et demandes comprises)', t;
  end if;
  insert into equipes_libres_joueurs (equipe_id, seance_id, joueur_id, statut, invite_par) values (e, p_seance, p_invite, 'invite', v);
  select coalesce(pseudo, prenom) into moi from joueurs where id = v;
  select to_char(date, 'DD/MM') into jour from seances where id = p_seance;
  perform libre_notifier(array[p_invite], 'Invitation dans une équipe', moi || ' t''invite dans son équipe pour la séance du ' || jour || '. Touche pour répondre.', 'libinv:' || e || ':' || p_invite);
end $$;

create or replace function public.libre_repondre(p_equipe uuid, p_joueur uuid, p_ok boolean) returns void
language plpgsql security definer set search_path to 'public' as $$
declare v uuid := joueur_effectif(p_joueur); sid uuid;
begin
  select seance_id into sid from equipes_libres where id = p_equipe;
  if sid is null then raise exception 'Cette invitation n''existe plus'; end if;
  perform libre_seance(sid);   -- verrou, puis relecture
  if not exists (select 1 from equipes_libres_joueurs where equipe_id = p_equipe and joueur_id = v and statut = 'invite') then
    raise exception 'Cette invitation n''existe plus';
  end if;
  if p_ok is not true then
    delete from equipes_libres_joueurs where equipe_id = p_equipe and joueur_id = v;
    return;
  end if;
  if not libre_present(sid, v) then raise exception 'Réponds « Présent » pour rejoindre une équipe'; end if;
  if libre_a_equipe(sid, v) then raise exception 'Tu es déjà dans une équipe : quitte-la d''abord'; end if;
  perform libre_entrer(p_equipe, v);
end $$;

-- Demander à rejoindre une équipe ; entre directement si l'équipe l'avait déjà invité
create or replace function public.libre_demander(p_equipe uuid, p_joueur uuid) returns void
language plpgsql security definer set search_path to 'public' as $$
declare v uuid := joueur_effectif(p_joueur); sid uuid; s seances; st text; t int; moi text;
begin
  select seance_id into sid from equipes_libres where id = p_equipe;
  if sid is null then raise exception 'Cette équipe n''existe plus'; end if;
  s := libre_seance(sid);
  if not exists (select 1 from equipes_libres where id = p_equipe) then raise exception 'Cette équipe n''existe plus'; end if;
  if not libre_present(sid, v) then raise exception 'Réponds « Présent » pour rejoindre une équipe'; end if;
  if libre_a_equipe(sid, v) then raise exception 'Tu es déjà dans une équipe : quitte-la d''abord'; end if;
  select statut into st from equipes_libres_joueurs where equipe_id = p_equipe and joueur_id = v;
  if st = 'demande' then return; end if;
  if st = 'invite' then perform libre_entrer(p_equipe, v); return; end if;
  if exists (select 1 from equipes_libres_joueurs where seance_id = sid and joueur_id = v and statut = 'demande') then
    raise exception 'Tu as déjà une demande en attente : annule-la d''abord';
  end if;
  t := libre_taille_max(sid);
  if (select count(*) from equipes_libres_joueurs where equipe_id = p_equipe) >= t then
    raise exception 'Cette équipe est complète (% joueurs, invitations et demandes comprises)', t;
  end if;
  insert into equipes_libres_joueurs (equipe_id, seance_id, joueur_id, statut) values (p_equipe, sid, v, 'demande');
  select coalesce(pseudo, prenom) into moi from joueurs where id = v;
  perform libre_notifier((select array_agg(joueur_id) from equipes_libres_joueurs where equipe_id = p_equipe and statut = 'membre'),
    'Demande pour ton équipe', moi || ' veut rejoindre ton équipe pour la séance du ' || to_char(s.date, 'DD/MM') || '. Touche pour répondre.', 'libdem:' || p_equipe || ':' || v);
end $$;
grant execute on function public.libre_demander(uuid, uuid) to anon, authenticated;

-- Annuler sa demande
create or replace function public.libre_annuler_demande(p_equipe uuid, p_joueur uuid) returns void
language plpgsql security definer set search_path to 'public' as $$
declare v uuid := joueur_effectif(p_joueur); sid uuid;
begin
  select seance_id into sid from equipes_libres where id = p_equipe;
  if sid is null then return; end if;
  perform libre_seance(sid);
  delete from equipes_libres_joueurs where equipe_id = p_equipe and joueur_id = v and statut = 'demande';
end $$;
grant execute on function public.libre_annuler_demande(uuid, uuid) to anon, authenticated;

-- Accepter (p_ok) ou refuser une demande : tout membre de l'équipe
create or replace function public.libre_repondre_demande(p_equipe uuid, p_joueur uuid, p_demandeur uuid, p_ok boolean) returns void
language plpgsql security definer set search_path to 'public' as $$
declare v uuid := joueur_effectif(p_joueur); sid uuid; s seances;
begin
  select seance_id into sid from equipes_libres where id = p_equipe;
  if sid is null then raise exception 'Cette équipe n''existe plus'; end if;
  s := libre_seance(sid);
  if not exists (select 1 from equipes_libres_joueurs where equipe_id = p_equipe and joueur_id = v and statut = 'membre') then
    raise exception 'Réservé aux membres de cette équipe';
  end if;
  if not exists (select 1 from equipes_libres_joueurs where equipe_id = p_equipe and joueur_id = p_demandeur and statut = 'demande') then
    raise exception 'Cette demande n''existe plus';
  end if;
  if p_ok is not true then
    delete from equipes_libres_joueurs where equipe_id = p_equipe and joueur_id = p_demandeur;
    return;
  end if;
  if not libre_present(sid, p_demandeur) then raise exception 'Ce joueur n''est plus inscrit « Présent »'; end if;
  perform libre_entrer(p_equipe, p_demandeur);
  perform libre_notifier(array[p_demandeur], 'Tu as une équipe', 'Ta demande est acceptée pour la séance du ' || to_char(s.date, 'DD/MM') || '.', 'libacc:' || p_equipe || ':' || p_demandeur);
end $$;
grant execute on function public.libre_repondre_demande(uuid, uuid, uuid, boolean) to anon, authenticated;

-- Lecture publique : demandes en plus (prénoms)
create or replace function public.equipes_libres_liste() returns json
language sql stable security definer set search_path to 'public' as $$
  select coalesce(json_object_agg(sid::text, eqs), '{}'::json) from (
    select e.seance_id sid, json_agg(json_build_object(
      'id', e.id,
      'membres', (select coalesce(json_agg(j.prenom order by x.created_at), '[]'::json) from equipes_libres_joueurs x join joueurs j on j.id = x.joueur_id
                  where x.equipe_id = e.id and x.statut = 'membre'),
      'invites', (select coalesce(json_agg(json_build_object('prenom', j.prenom, 'par', p.prenom) order by x.created_at), '[]'::json)
                  from equipes_libres_joueurs x join joueurs j on j.id = x.joueur_id left join joueurs p on p.id = x.invite_par
                  where x.equipe_id = e.id and x.statut = 'invite'),
      'demandes', (select coalesce(json_agg(j.prenom order by x.created_at), '[]'::json) from equipes_libres_joueurs x join joueurs j on j.id = x.joueur_id
                   where x.equipe_id = e.id and x.statut = 'demande')
    ) order by e.created_at) eqs
    from equipes_libres e join seances s on s.id = e.seance_id
    where s.date >= (now() at time zone 'Europe/Paris')::date - 1 and coalesce((s.composition ->> 'libre')::boolean, false)
    group by e.seance_id) t
$$;

-- Plus « Présent » : perd équipe, invitations et demandes. Verrou de la séance : sinon une invitation envoyée au même instant resterait.
create or replace function public.equipes_libres_retirer() returns trigger
language plpgsql security definer set search_path to 'public' as $$
begin
  if old.statut is distinct from 'present' then return null; end if;
  if tg_op = 'UPDATE' and new.statut = 'present' then return null; end if;
  perform 1 from seances where id = old.seance_id for update;
  delete from equipes_libres_joueurs where seance_id = old.seance_id and joueur_id = old.joueur_id;
  perform libre_nettoyer(old.seance_id);
  perform equipes_retirer_absents(old.seance_id, array[old.joueur_id]);
  return null;
end $$;

-- Retire des équipes publiées (et des remplaçants) les joueurs qui ne sont pas « Présent », séance du jour ou à venir.
-- p_joueurs : ceux à vérifier. Appelée par le déclencheur ci-dessus (un joueur) et par l'Edge Function juste après la publication
-- (un joueur a pu se déclarer absent pendant le calcul).
create or replace function public.equipes_retirer_absents(p_seance uuid, p_joueurs uuid[]) returns void
language plpgsql security definer set search_path to 'public' as $$
declare s seances; c jsonb; n text;
begin
  select * into s from seances where id = p_seance for update;
  c := s.composition;
  if c is null or coalesce((c ->> 'libre')::boolean, false) or jsonb_typeof(c -> 'equipes') is distinct from 'array'
     or s.date < (now() at time zone 'Europe/Paris')::date then return; end if;
  for n in select j.prenom from joueurs j where j.id = any (p_joueurs)
           and not exists (select 1 from reponses r where r.seance_id = p_seance and r.joueur_id = j.id and r.statut = 'present') loop
    c := jsonb_set(c, '{equipes}', compo_placer(c -> 'equipes', n, null));
    if jsonb_typeof(c -> 'remplacants') = 'array' then c := jsonb_set(c, '{remplacants}', (c -> 'remplacants') - n); end if;
  end loop;
  if c is distinct from s.composition then update seances set composition = c where id = p_seance; end if;
end $$;
revoke execute on function public.equipes_retirer_absents(uuid, uuid[]) from public, anon, authenticated;
grant execute on function public.equipes_retirer_absents(uuid, uuid[]) to service_role;

create or replace function public.admin_maj_seance(p_code text, p_seance uuid, p_annulee boolean, p_note text, p_apero boolean,
                                                   p_equipes text[] default null, p_debut time default null, p_fin time default null,
                                                   p_libre boolean default null, p_auto boolean default null) returns void
language plpgsql security definer set search_path to 'public' as $$
declare s seances; eq text[]; compo jsonb; etait boolean;
begin
  perform admin_ok(p_code);
  select * into s from seances where id = p_seance for update;   -- verrou : un joueur peut choisir son équipe au même moment
  if s.id is null then raise exception 'Séance introuvable'; end if;
  if coalesce(p_fin, s.fin) <= coalesce(p_debut, s.debut) then raise exception 'L''heure de fin doit être après l''heure de début'; end if;
  select coalesce(array_agg(distinct m.equipe_id order by m.equipe_id), '{}') into eq from matchs_comp m where m.date = s.date;
  compo := s.composition;
  etait := compo is not null and coalesce((compo ->> 'libre')::boolean, false);
  if p_libre and not etait then
    if now() at time zone 'Europe/Paris' >= s.date + coalesce(p_debut, s.debut) then
      raise exception 'La séance a commencé : les joueurs ne peuvent plus choisir leur équipe';
    end if;
    compo := '{"libre": true}';   -- les équipes déjà publiées sont abandonnées : elles ne doivent pas revenir à l'arrêt des équipes libres
  elsif not p_libre and etait then
    compo := null;
  end if;
  update seances set annulee = p_annulee, note = nullif(btrim(p_note), ''), apero = p_apero,
                     debut = coalesce(p_debut, debut), fin = coalesce(p_fin, fin), equipes_match = eq,
                     composition = compo, auto_equipes = coalesce(p_auto, auto_equipes)
  where id = p_seance;
end $$;

-- « Équipes du jour » : clé unique à chaque fin des équipes libres (le reste de la v38 ne change pas)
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
      'equipes', 'Équipes du jour', 'Les équipes du ' || jour || ' sont prêtes : regarde dans quelle équipe tu es.', './', 'equipes:' || new.id || case when lib_avant then ':' || now()::text else '' end);
  end if;
  return null;
end $$;

notify pgrst, 'reload schema';
