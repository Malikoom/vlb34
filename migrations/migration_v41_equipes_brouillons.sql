-- ============================================================
-- Migration v41 : brouillon des équipes enregistré en base
--  - table à part (equipes_brouillons, un brouillon par séance) : il ne sort donc pas par equipes_du_jour(), ne notifie pas,
--    et la génération automatique au début (composition is null) ne le prend pas pour des équipes publiées
--  - admins seulement (admin_ok dans chaque fonction), brouillon commun à tous les admins
--  - version : un enregistrement parti d'une version dépassée est refusé ({conflit: true}), sauf s'il vient du même
--    appareil (réponse perdue en route) ; deux admins n'écrasent donc pas le travail l'un de l'autre sans le savoir
-- Remplace admin_sauver_equipes (v37) : publier ou effacer les équipes supprime aussi le brouillon.
-- L'ancien site reste compatible. À lancer avant de pousser le site.
-- ============================================================

create table if not exists public.equipes_brouillons (
  seance_id uuid primary key references public.seances(id) on delete cascade,
  contenu jsonb not null,
  version int not null default 1,
  appareil text,
  maj_par uuid references public.joueurs(id) on delete set null,
  maj_le timestamptz not null default now()
);
alter table public.equipes_brouillons enable row level security;   -- aucune politique : accès par RPC uniquement
revoke all on public.equipes_brouillons from anon, authenticated;

-- Brouillons des séances du jour et à venir : {id de séance: {contenu, version, maj_le, par}}
create or replace function public.admin_equipes_brouillons(p_code text) returns json
language plpgsql security definer set search_path to 'public' as $$
begin
  perform admin_ok(p_code);
  return (select coalesce(json_object_agg(b.seance_id, json_build_object('contenu', b.contenu, 'version', b.version, 'maj_le', b.maj_le, 'par', j.prenom)), '{}'::json)
          from equipes_brouillons b join seances s on s.id = b.seance_id left join joueurs j on j.id = b.maj_par
          where s.date >= (now() at time zone 'Europe/Paris')::date);
end $$;

-- p_contenu null : supprime le brouillon. p_version : dernière version connue de l'appareil (0 = aucun brouillon).
-- Renvoie {version} (0 = plus de brouillon) ou {conflit: true, par}.
create or replace function public.admin_garder_equipes(p_code text, p_seance uuid, p_contenu jsonb, p_version int, p_appareil text) returns json
language plpgsql security definer set search_path to 'public' as $$
declare b equipes_brouillons; v int;
begin
  perform admin_ok(p_code);
  if p_contenu = 'null'::jsonb then p_contenu := null; end if;
  if p_contenu is not null and (jsonb_typeof(p_contenu) <> 'object' or jsonb_typeof(p_contenu -> 'aff') is distinct from 'object'
                                or length(p_contenu::text) > 12000) then
    raise exception 'Brouillon invalide';
  end if;
  perform 1 from seances where id = p_seance for update;   -- verrou : deux admins, ou une publication au même moment
  if not found then raise exception 'Séance introuvable'; end if;
  select * into b from equipes_brouillons where seance_id = p_seance;
  if not found then
    if p_contenu is null then return json_build_object('version', 0); end if;
    if coalesce(p_version, 0) <> 0 then return json_build_object('conflit', true, 'par', null); end if;   -- publié ou abandonné ailleurs
  elsif b.version is distinct from p_version and b.appareil is distinct from left(p_appareil, 60) then
    return json_build_object('conflit', true, 'par', (select prenom from joueurs where id = b.maj_par));
  end if;
  if p_contenu is null then
    delete from equipes_brouillons where seance_id = p_seance;
    return json_build_object('version', 0);
  end if;
  insert into equipes_brouillons as e (seance_id, contenu, appareil, maj_par) values (p_seance, p_contenu, left(p_appareil, 60), moi_id())
  on conflict (seance_id) do update set contenu = excluded.contenu, version = e.version + 1, appareil = excluded.appareil,
                                        maj_par = excluded.maj_par, maj_le = now()
  returning version into v;
  delete from equipes_brouillons x using seances s where s.id = x.seance_id and s.date < (now() at time zone 'Europe/Paris')::date - 7;   -- ménage
  return json_build_object('version', v);
end $$;

-- v37 + suppression du brouillon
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
  delete from equipes_brouillons where seance_id = p_seance;
end $$;

revoke all on function public.admin_equipes_brouillons(text) from public;
revoke all on function public.admin_garder_equipes(text, uuid, jsonb, int, text) from public;
grant execute on function public.admin_equipes_brouillons(text) to anon, authenticated;
grant execute on function public.admin_garder_equipes(text, uuid, jsonb, int, text) to anon, authenticated;

notify pgrst, 'reload schema';
