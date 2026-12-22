-- v28 (PREPROD SEULEMENT, outil de test : ne pas passer en prod).
-- Score de chaque équipe (somme des niveaux) pour vérifier l'équilibre dans l'écran Équipes de l'admin.
-- p_equipes : [["prénom", …], …] ; réponse : un total par équipe, dans le même ordre.
-- Seuls les totaux sortent, jamais le niveau d'un joueur. Même règle que le moteur : invité ou niveau inconnu = 2,5.
-- Même double garde que « Remplir la séance » (v27) : admin de la session et reglages.remplissage_test = 'oui'.

create or replace function public.admin_scores_equipes(p_code text, p_equipes jsonb) returns jsonb
language plpgsql stable security definer set search_path to 'public' as $$
begin
  perform admin_ok(p_code);
  if not exists (select 1 from reglages where cle = 'remplissage_test' and valeur = 'oui') then
    raise exception 'Réservé au test sur la preprod';
  end if;
  return coalesce((
    select jsonb_agg((
      select coalesce(sum(coalesce(p.niveau, 2.5)), 0)
      from jsonb_array_elements_text(e.noms) n(nom)
      left join joueurs j on j.prenom = n.nom
      left join profils p on p.joueur_id = j.id) order by e.rang)
    from jsonb_array_elements(p_equipes) with ordinality e(noms, rang)), '[]'::jsonb);
end $$;
revoke execute on function public.admin_scores_equipes(text, jsonb) from public, anon;
grant execute on function public.admin_scores_equipes(text, jsonb) to authenticated;
