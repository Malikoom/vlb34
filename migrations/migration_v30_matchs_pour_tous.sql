-- v30 : tout le monde voit les matchs des deux équipes dans l'Agenda.
-- matchs_liste renvoie en plus « autres » : les matchs à venir des équipes dont le joueur ne fait pas partie, en version
-- courte (équipe, domicile/extérieur, journée, date, heure, ville, adversaire). Ni salle, ni dispos, ni membres, ni score.
-- Il faut toujours un lien personnel. Compatible avec l'ancien site (clé ignorée) ; à lancer avant de pousser le site.
create or replace function public.matchs_liste(p_joueur uuid default null) returns json
language plpgsql stable security definer set search_path to 'public' as $$
declare v uuid := joueur_effectif(p_joueur, true); eq text; c uuid := moi_id(); au json;
begin
  select equipe into eq from joueurs where id = v and actif;
  if not found then return json_build_object('equipes', '[]'::json, 'matchs', '[]'::json, 'autres', '[]'::json); end if;
  -- Matchs à venir des équipes dont le joueur ne fait pas partie : version courte, rien d'autre ne sort du serveur
  select coalesce(json_agg(json_build_object(
      'nom', e.nom, 'journee', m.journee, 'retour', m.journee >= e.journee_retour, 'date', m.date, 'heure', left(m.heure::text, 5),
      'domicile', m.domicile, 'ville', m.ville, 'adversaire', m.adversaire
    ) order by m.date, m.heure, e.nom), '[]'::json) into au
  from matchs_comp m join equipes_comp e on e.id = m.equipe_id
  where m.equipe_id is distinct from eq and m.date >= (now() at time zone 'Europe/Paris')::date;
  if eq is null then return json_build_object('equipes', '[]'::json, 'matchs', '[]'::json, 'autres', au); end if;
  return json_build_object(
    'equipes', (select coalesce(json_agg(json_build_object(
        'id', e.id, 'nom', e.nom, 'poule', e.poule, 'salle_domicile', e.salle_domicile,
        'min', e.min_joueurs, 'sets', e.sets_gagnants, 'retour', e.journee_retour,
        'capitaine', (select prenom from joueurs where id = e.capitaine_id),
        'adjoint', (select prenom from joueurs where id = e.adjoint_id),
        'cap', c is not null and c in (e.capitaine_id, e.adjoint_id),
        'membres', (select coalesce(json_agg(j.prenom order by j.prenom), '[]'::json) from joueurs j where j.equipe = e.id and j.actif)
      )), '[]'::json) from equipes_comp e where e.id = eq),
    'matchs', (select coalesce(json_agg(json_build_object(
        'id', m.id, 'equipe', m.equipe_id, 'journee', m.journee, 'date', m.date, 'heure', left(m.heure::text, 5),
        'domicile', m.domicile, 'ville', m.ville, 'salle', m.salle, 'adversaire', m.adversaire,
        'sets_pour', m.sets_pour, 'sets_contre', m.sets_contre,
        'joue', (select coalesce(json_agg(j.prenom order by j.prenom), '[]'::json) from joueurs j where j.id = any (m.joue)),
        'dispos', (select coalesce(json_agg(json_build_object('prenom', j.prenom, 'statut', d.statut) order by j.prenom), '[]'::json)
                   from dispos_comp d join joueurs j on j.id = d.joueur_id where d.match_id = m.id),
        'moi', (select statut from dispos_comp d where d.match_id = m.id and d.joueur_id = v)
      ) order by m.date, m.heure), '[]'::json) from matchs_comp m where m.equipe_id = eq),
    'autres', au
  );
end $$;
