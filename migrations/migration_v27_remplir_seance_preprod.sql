-- v27 (PREPROD SEULEMENT, outil de test : ne pas passer en prod).
-- Remplit une séance avec p_nb joueurs présents tirés au hasard (1 à 32).
-- Double garde : admin de la session, et réglage reglages.remplissage_test = 'oui',
-- créé à la main sur la preprod (jamais en prod), comme pour l'outil « Incarner ».
-- Chaque appel refait le tirage : les présents non tirés redeviennent « pas répondu ».
-- Les joueurs Absent ou Match ne sont tirés que s'il n'y a pas assez des autres.
-- Les invités acceptés ne sont pas touchés et s'ajoutent au nombre demandé.

create or replace function public.admin_remplir_seance(p_code text, p_seance uuid, p_nb integer) returns integer
language plpgsql security definer set search_path to 'public' as $$
declare tires uuid[];
begin
  perform admin_ok(p_code);
  if not exists (select 1 from reglages where cle = 'remplissage_test' and valeur = 'oui') then
    raise exception 'Réservé au test sur la preprod';
  end if;
  if p_nb is null or p_nb not between 1 and 32 then
    raise exception 'Choisis un nombre entre 1 et 32';
  end if;
  perform 1 from seances where id = p_seance for update;
  if not found then raise exception 'Séance introuvable'; end if;

  select array_agg(id) into tires from (
    select j.id from joueurs j
    left join reponses r on r.joueur_id = j.id and r.seance_id = p_seance
    where j.actif
    order by coalesce(r.statut in ('absent', 'match'), false), random()
    limit p_nb) t;

  perform maj_statut(p_seance, r.joueur_id, '') from reponses r
    where r.seance_id = p_seance and r.statut = 'present' and r.joueur_id <> all(coalesce(tires, '{}'));
  perform maj_statut(p_seance, t.id, 'present') from unnest(tires) t(id);
  return coalesce(cardinality(tires), 0);
end $$;
revoke execute on function public.admin_remplir_seance(text, uuid, integer) from public, anon;
grant execute on function public.admin_remplir_seance(text, uuid, integer) to authenticated;
