-- ============================================================
-- Migration v37 : onglet Infos d'une séance, « Équipes libres » et génération automatique au début
-- * seances.auto_equipes : si vrai, les équipes sont générées (mode équilibré) et publiées à l'heure du début,
--   même si personne n'a l'appli ouverte. Jamais si des équipes existent déjà (publiées par un admin, ou équipes libres v22).
-- * pg_cron lance equipes_auto_lancer() toutes les 5 minutes : pour une séance commencée, non finie, sans composition et avec
--   au moins 6 présents, elle appelle l'Edge Function « equipes » (action « debut ») par pg_net. Si l'appel échoue ou s'il manque
--   des joueurs, nouvel essai 5 minutes plus tard, jusqu'à la fin de la séance.
-- * admin_maj_seance : p_libre et p_auto en plus (null = inchangé). L'ancien site reste compatible.
-- * admin_sauver_equipes : effacer les équipes pendant la séance coupe la génération automatique (sinon elles reviendraient).
-- Prérequis : v21 (pg_cron, pg_net, reglages.notifs_url), v22, v33.
-- Ordre : ce SQL, puis l'Edge Function « equipes », puis le site. Peut être relancée.
-- ============================================================
alter table public.seances add column if not exists auto_equipes boolean not null default false;

drop function if exists public.admin_maj_seance(text, uuid, boolean, text, boolean, text[], time, time);
create or replace function public.admin_maj_seance(p_code text, p_seance uuid, p_annulee boolean, p_note text, p_apero boolean,
                                                   p_equipes text[] default null, p_debut time default null, p_fin time default null,
                                                   p_libre boolean default null, p_auto boolean default null) returns void
language plpgsql security definer set search_path to 'public' as $$
declare s seances; eq text[]; compo jsonb; etait boolean; t int;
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
    -- terrains par défaut : 1 le mardi, 2 s'il y a match, sinon 3 (comme l'écran Équipes, où l'admin peut les changer)
    t := case when extract(isodow from s.date) = 2 then 1 when cardinality(eq) > 0 then 2 else 3 end;
    compo := coalesce(compo, jsonb_build_object('terrains', t, 'equipes', (select jsonb_agg('[]'::jsonb) from generate_series(1, 2 * t)))) || '{"libre": true}';
  elsif not p_libre and etait then
    -- équipes figées telles quelles ; si personne ne s'est placé, il n'y a rien à publier
    compo := case when exists (select 1 from jsonb_array_elements(coalesce(compo -> 'equipes', '[]'::jsonb)) x where jsonb_array_length(x) > 0)
                  then compo - 'libre' end;
  end if;
  update seances set annulee = p_annulee, note = nullif(btrim(p_note), ''), apero = p_apero,
                     debut = coalesce(p_debut, debut), fin = coalesce(p_fin, fin), equipes_match = eq,
                     composition = compo, auto_equipes = coalesce(p_auto, auto_equipes)
  where id = p_seance;
end $$;
grant execute on function public.admin_maj_seance(text, uuid, boolean, text, boolean, text[], time, time, boolean, boolean) to anon, authenticated;

create or replace function public.admin_sauver_equipes(p_code text, p_seance uuid, p_compo jsonb) returns void
language plpgsql security definer set search_path to 'public' as $$
begin
  perform admin_ok(p_code);
  if p_compo is not null and (jsonb_typeof(p_compo) <> 'object' or length(p_compo::text) > 6000) then
    raise exception 'Composition invalide';
  end if;
  update seances set composition = p_compo,
                     auto_equipes = auto_equipes and not (p_compo is null and now() at time zone 'Europe/Paris' >= date + debut)
  where id = p_seance;
end $$;

-- Séances du jour et à venir dont les équipes seront générées au début (écran admin)
create or replace function public.admin_seances_auto(p_code text) returns json
language plpgsql stable security definer set search_path to 'public' as $$
begin
  perform admin_ok(p_code);
  return (select coalesce(json_agg(id), '[]'::json) from seances where auto_equipes and date >= (now() at time zone 'Europe/Paris')::date);
end $$;
grant execute on function public.admin_seances_auto(text) to anon, authenticated;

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
           where x.auto_equipes and not x.annulee and x.composition is null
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

select cron.unschedule(jobid) from cron.job where jobname = 'vlb_equipes_auto';
select cron.schedule('vlb_equipes_auto', '*/5 * * * *', 'select public.equipes_auto_lancer()');
notify pgrst, 'reload schema';
