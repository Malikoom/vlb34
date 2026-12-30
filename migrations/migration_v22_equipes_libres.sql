-- v22 : équipes au choix des joueurs (« équipes libres »)
-- Nico (mode admin) coche « Les joueurs choisissent leur équipe » et enregistre : seances.composition
-- reçoit {terrains, equipes, libre: true}. Jusqu'au début de la séance (heure de Paris), chaque joueur
-- « Présent » se place lui-même dans la moitié de terrain de son choix (6 max), ou se retire.
-- Nico garde la main : il peut déplacer n'importe qui, et décocher la case pour figer les équipes.
-- Un joueur qui n'est plus « Présent » est retiré automatiquement de son équipe tant que la séance est libre.
-- Pas de RPC existante remplacée : le SQL peut être lancé avant ou après le site.

-- Retire un prénom de toutes les équipes, puis l'ajoute dans l'équipe p_equipe (null : nulle part)
create or replace function public.compo_placer(p_equipes jsonb, p_prenom text, p_equipe int) returns jsonb
language plpgsql immutable set search_path to 'public' as $$
declare
  r jsonb := '[]'::jsonb;
  arr jsonb;
  i int;
begin
  for i in 0 .. coalesce(jsonb_array_length(p_equipes), 0) - 1 loop
    select coalesce(jsonb_agg(x.v order by x.o), '[]'::jsonb) into arr
      from jsonb_array_elements(p_equipes -> i) with ordinality x(v, o)
      where x.v <> to_jsonb(p_prenom);
    if i = p_equipe then arr := arr || to_jsonb(p_prenom); end if;
    r := r || jsonb_build_array(arr);
  end loop;
  return r;
end $$;
revoke execute on function public.compo_placer(jsonb, text, int) from public, anon, authenticated;

-- p_equipe : 0 = A, 1 = B… (équipes 2t et 2t+1 sur le terrain t+1) ; null = se retirer
create or replace function public.choisir_equipe(p_seance uuid, p_joueur uuid, p_equipe int) returns void
language plpgsql security definer set search_path to 'public' as $$
declare
  v_joueur uuid := joueur_effectif(p_joueur);
  v_prenom text;
  s seances%rowtype;
  n int;
  paris timestamp := now() at time zone 'Europe/Paris';
begin
  select prenom into v_prenom from joueurs where id = v_joueur and actif;
  if v_prenom is null then raise exception 'Joueur inconnu'; end if;
  select * into s from seances where id = p_seance for update;
  if s.id is null or s.annulee then raise exception 'Séance introuvable ou annulée'; end if;
  if s.composition is null or coalesce((s.composition ->> 'libre')::boolean, false) is not true then
    raise exception 'Les équipes de cette séance sont faites par Nico';
  end if;
  if paris >= s.date + s.debut then raise exception 'La séance a commencé : seul un admin peut changer les équipes'; end if;
  if not exists (select 1 from reponses where seance_id = p_seance and joueur_id = v_joueur and statut = 'present') then
    raise exception 'Réponds « Présent » pour choisir ton équipe';
  end if;
  n := 2 * coalesce((s.composition ->> 'terrains')::int, 0);
  if p_equipe is not null then
    if p_equipe < 0 or p_equipe >= n then raise exception 'Équipe inconnue'; end if;
    if (select count(*) from jsonb_array_elements_text(coalesce(s.composition -> 'equipes' -> p_equipe, '[]'::jsonb)) x
        where x <> v_prenom) >= 6 then
      raise exception 'Cette équipe est complète (6 joueurs)';
    end if;
  end if;
  -- équipes manquantes (composition enregistrée avec moins d'équipes que de terrains) : complétées vides
  update seances set composition = jsonb_set(s.composition, '{equipes}',
      compo_placer((select coalesce(jsonb_agg(coalesce(s.composition -> 'equipes' -> g, '[]'::jsonb) order by g), '[]'::jsonb)
                    from generate_series(0, n - 1) g), v_prenom, p_equipe))
    where id = p_seance;
end $$;
grant execute on function public.choisir_equipe(uuid, uuid, int) to anon, authenticated;

-- Un joueur qui n'est plus « Présent » quitte son équipe (séances libres seulement)
create or replace function public.equipes_libres_retirer() returns trigger
language plpgsql security definer set search_path to 'public' as $$
declare v_prenom text;
begin
  if old.statut is distinct from 'present' then return null; end if;
  if tg_op = 'UPDATE' and new.statut = 'present' then return null; end if;
  select prenom into v_prenom from joueurs where id = old.joueur_id;
  update seances set composition = jsonb_set(composition, '{equipes}', compo_placer(composition -> 'equipes', v_prenom, null))
    where id = old.seance_id and composition is not null
      and coalesce((composition ->> 'libre')::boolean, false)
      and jsonb_typeof(composition -> 'equipes') = 'array';
  return null;
end $$;
drop trigger if exists reponses_equipes_libres on public.reponses;
create trigger reponses_equipes_libres after update of statut or delete on public.reponses
  for each row execute function public.equipes_libres_retirer();

-- Notifications (v21) : « Choisis ton équipe » à l'ouverture, « Équipes du jour » quand Nico fige les équipes
-- (au lieu de la première composition). Sans effet si la v21 n'est pas passée (fonction notifier absente).
do $do$
begin
  if to_regproc('public.notifier') is null then return; end if;
  execute $f$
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
    perform notifier(inscrits, 'equipes', 'Choisis ton équipe', 'Séance du ' || jour || ' : chacun choisit son équipe. Réponds « Présent » puis place-toi sur un terrain.', './', 'libre:' || new.id);
  elsif not new.annulee and new.composition is not null and not lib_apres and (old.composition is null or lib_avant) then
    perform notifier((select array_agg(joueur_id) from reponses where seance_id = new.id and statut = 'present'),
      'equipes', 'Équipes du jour', 'Les équipes du ' || jour || ' sont prêtes : regarde dans quelle équipe tu es.', './', 'equipes:' || new.id);
  end if;
  return null;
end $$;
$f$;
end $do$;
