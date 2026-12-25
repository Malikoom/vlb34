-- ============================================================
-- Migration v33 : horaires modifiables, et matchs d'une séance tirés du seul calendrier
-- * admin_maj_seance accepte p_debut et p_fin (null = inchangé).
-- * seances.equipes_match (bouton « Match » qui clignote, 2 terrains le jeudi) n'est plus
--   réglable à la main : toujours calculé depuis matchs_comp. p_equipes est gardé mais ignoré,
--   pour que l'ancien site continue de marcher entre cette migration et le push.
-- * Les séances à venir cochées à la main sans match au calendrier sont remises d'accord.
-- À lancer sur la preprod, puis sur la prod AVANT de pousser le site. Peut être relancée.
-- ============================================================
begin;
drop function if exists public.admin_maj_seance(text, uuid, boolean, text, boolean, text[]);
create or replace function public.admin_maj_seance(p_code text, p_seance uuid, p_annulee boolean, p_note text, p_apero boolean,
                                                   p_equipes text[] default null, p_debut time default null, p_fin time default null) returns void
language plpgsql security definer set search_path to 'public' as $$
declare s seances;
begin
  perform admin_ok(p_code);
  select * into s from seances where id = p_seance;
  if s.id is null then raise exception 'Séance introuvable'; end if;
  if coalesce(p_fin, s.fin) <= coalesce(p_debut, s.debut) then raise exception 'L''heure de fin doit être après l''heure de début'; end if;
  update seances set annulee = p_annulee, note = nullif(btrim(p_note), ''), apero = p_apero,
                     debut = coalesce(p_debut, debut), fin = coalesce(p_fin, fin),
                     equipes_match = (select coalesce(array_agg(distinct m.equipe_id order by m.equipe_id), '{}') from matchs_comp m where m.date = seances.date)
  where id = p_seance;
end $$;
grant execute on function public.admin_maj_seance(text, uuid, boolean, text, boolean, text[], time, time) to anon, authenticated;

update public.seances s set equipes_match = x.eq
from (select s2.id, (select coalesce(array_agg(distinct m.equipe_id order by m.equipe_id), '{}') from public.matchs_comp m where m.date = s2.date) eq from public.seances s2) x
where x.id = s.id and s.date >= (now() at time zone 'Europe/Paris')::date
  and not (s.equipes_match @> x.eq and s.equipes_match <@ x.eq);
commit;
