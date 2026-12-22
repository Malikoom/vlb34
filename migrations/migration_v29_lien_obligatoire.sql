-- v29 : lien personnel obligatoire (fin de la transition de la v15).
-- Sans session rattachée, les fonctions joueur refusent les écritures (« Connexion requise : ouvre ton lien personnel »)
-- et le site ne propose plus la liste des prénoms. À lancer en même temps que le site qui retire cette liste.
update public.reglages set valeur = 'oui' where cle = 'auth_stricte';
insert into public.reglages (cle, valeur) values ('auth_stricte', 'oui') on conflict (cle) do update set valeur = 'oui';
