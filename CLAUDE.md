# Volley Loisir Beaulieu : site des entraînements

Mini site mobile first pour gérer les présences aux entraînements d'un club de volley loisir (46 membres).
Séances : mardi 12h-14h et jeudi 20h-22h, toujours au même lieu. Coach : Nico. Je suis le capitaine.

## Préférences de travail
- Je parle français : réponds en français.
- Gratuit uniquement (Supabase offre gratuite, GitHub Pages). Aucune dépendance payante.
- Mobile first. Thème clair/sombre automatique. Couleurs du club : bleu marine #173889, jaune #edc406.
- Je suis assez technique pour déboguer : explique brièvement les choix, sans sur-expliquer.
- Avant de pousser, vérifie la syntaxe JS du `<script>` et, si possible, teste dans un navigateur (surtout le glisser-déposer des équipes, au toucher).

## Environnements (prod / preprod)
| | Prod | Preprod |
|---|---|---|
| Site | https://malikoom.github.io/vlb34/ | https://malikoom.github.io/vlb34/preprod/ |
| Fichiers | `index.html` + `config.js` | `preprod/index.html` + `preprod/config.js` |
| Supabase | `qbrbqvaebopuqspidzyn` (VLB34 - Entrainements) | `hnbkwejtrxfraumaktns` (VLB34 - Preprod) |

- `index.html` ne contient plus l'URL ni la clé : il lit `config.js` dans son dossier (`window.VLB_CONFIG`). Hors prod, un bandeau jaune s'affiche et le `localStorage` est préfixé (`preprod:`) pour ne pas mélanger les deux sites (même domaine).
- **Méthode** : on modifie `preprod/index.html` et on lance le SQL sur la base preprod ; on teste ; après validation de Seb, on lance le même SQL sur la prod PUIS on copie `preprod/index.html` sur `index.html` (`cp preprod/index.html index.html`) et on pousse. Les deux `index.html` doivent rester identiques en dehors d'un chantier en cours.
- **Edge Function** : déployer d'abord sur la preprod, puis sur la prod.
- **Données preprod** : copie des vraies données prod (niveaux compris, code admin identique), faite par SQL, jamais via un fichier du dépôt. Rafraîchir la copie si besoin en la refaisant.
- `keepalive.yml` pingue les deux bases chaque jour (URL et clé lues dans les deux `config.js`) : un projet gratuit se met en pause après 7 jours sans activité.

## Architecture
- **Front** : un seul fichier `index.html` (HTML/CSS/JS natif, sans framework), publié sur GitHub Pages : https://malikoom.github.io/vlb34/ (configuration dans `config.js`)
- **Back** : Supabase (Postgres). Aucune table n'est lisible directement avec la clé publique : RLS activée sans politique. Tout passe par des fonctions SQL `security definer` appelées en RPC (`/rest/v1/rpc/<fonction>`).
- **Admin ("mode Nico")** : un code partagé stocké dans la table `reglages` (clé `code_admin`), vérifié par `admin_ok()` dans chaque fonction `admin_*`. Un code faux ralentit de 0,7 s. Le cadenas du header bascule le mode Nico.
- **Identité joueur** : il choisit son prénom (liste avec recherche), mémorisé dans `localStorage`. Ce n'est pas une authentification.
- **Liens personnels (preprod, v15)** : chaque joueur reçoit `https://<site>/#c=<joueurs.token>` (ou le code court de 8 caractères `joueurs.code_court`, champ « Saisir mon code »). Le front fait une connexion anonyme Supabase (`/auth/v1/signup`, seulement quand un code est fourni), appelle `claim(code)`, garde les jetons dans `localStorage` (`sess`) et envoie `Authorization: Bearer` dans `rpc()` ; le serveur utilise alors le joueur de la session et ignore `p_joueur`. Le `#c=` est retiré de la barre d'adresse. « ce n'est pas moi » appelle `quitter()`. Mode Nico > Liens personnels : copier le message ou le lien, renouveler (`admin_regenerer_lien`, déconnecte ses appareils). Tant que `reglages.auth_stricte = 'non'`, le choix du prénom marche encore (transition). Les liens et codes sont des secrets : jamais dans le dépôt.
- **Espace perso (preprod, v16)** : « Mon espace », ouvert par l’avatar en haut à droite (bouton `#moib`, à gauche du cadenas ; pas d’onglet), modifiable seulement avec une session rattachée (lien personnel ; jamais via `p_joueur`). Pseudo (`joueurs.pseudo`, 2 à 20 caractères, unique parmi pseudos et prénoms) affiché côté joueur à la place du prénom via `aff()`/`nomAv()` ; le prénom reste la clé (compositions, mode Nico). Mini avatar style manga (`joueurs.avatar` jsonb de petits entiers : teint, coiffure 0-4 femme / 5-9 homme, cheveux, barbe, yeux, expression, accessoire, fond ; maillot du club pour tous ; 5 choix max par catégorie pour tenir sur une ligne de téléphone ; dessiné en SVG par `avatarSvg`, valeurs contrôlées par `avatar_valide` côté SQL et `avVal` côté JS). `mon_profil()` renvoie le genre du joueur connecté seulement (`profils.genre`) : « Mon espace » ne propose que ses coiffures, et à la place de la barbe des bijoux et maquillage pour les femmes (même clé `b`, interprétée selon la coiffure 0-4 femme / 5-9 homme). Test : `basculer_genre_test()` inverse le genre du joueur dont l'id est dans `reglages.bascule_genre_joueur` ; ce réglage existe seulement sur la preprod (Seb), créé à la main, jamais en prod. Niveau auto-évalué (`niveaux_declares`, CONFIDENTIEL) : le joueur ne voit jamais `profils.niveau` ; Mode Nico > Niveaux déclarés : Valider (copie dans `profils`) ou Garder. Affinités déclarées (`souhaits_affinite`, +1/-1, 5 max par liste, CONFIDENTIEL : visibles du joueur et de Nico seulement) : effet direct sur le moteur via `affinites_moteur()` (service_role seulement) ; la paire de Nico prime, sinon somme des deux avis ramenée à -1/0/+1.
- La clé `sb_publishable_…` dans `index.html` est publique par conception. Ne jamais mettre de clé `service_role`/secrète dans le dépôt, ni le code admin, ni les niveaux des joueurs.

## Base de données
Tables : `joueurs` (prenom, equipe Blocklieu/AceCules/null, actif), `profils` (joueur_id, niveau 1-4, genre 1/2, passeur 0/1/2 : CONFIDENTIEL, lu par l'Edge Function ; exception v11 : `passeurs_du_jour()` publie seulement le prénom du passeur retenu dans chaque équipe composée, `admin_passeurs` donne le rôle aux admins), `seances` (date, debut, fin, annulee, note, apero, equipes_match, composition jsonb), `reponses` (statut present/pas_sur/absent/match, apero_choix oui/non, apero_apporte), `presences` (présence réelle saisie par Nico), `invites` (attente/accepte/refuse), `actus` (titre, texte, url, image, date_evenement, epingle), `actus_reactions` (actu_id, joueur_id, emoji : une réaction par joueur et par actu, v14), `reglages`, `affinites` (joueur_a < joueur_b, poids +1 bien ensemble / -1 à éviter / -2 jamais ensemble : CONFIDENTIEL comme les niveaux, RPC `admin_affinites` et `admin_set_affinite`, lue par l'Edge Function).

`schema.sql` (racine) : schéma complet, instantané de la prod du 5 décembre 2026 (inclut v2 à v7 et v9). Pour une base neuve : `schema.sql`, puis `migrations/migration_v8_invites_nico.sql` (passée en prod le 5/12/2026, après l'instantané), puis les migrations v10 et suivantes (v10 à v13 passées en prod le 7/12/2026) (`migration_v10_affinites.sql`, `migration_v11_passeurs.sql`, `migration_v12_un_passeur.sql`, `migration_v13_assiduite_match.sql`, puis `migration_v14_actus_modifier.sql`).
Historique des migrations, dans l'ordre : `migration_v2.sql`, `migration_v3_actus.sql`, `migration_v4_actus_liens.sql`, `migration_v5_actus_image.sql`, `migration_v6_apero.sql`, `migration_v7_equipes.sql`, `migration_v8_invites_nico.sql`, `migration_v9_assiduite.sql`, `migration_v10_affinites.sql`, `migration_v11_passeurs.sql`, `migration_v12_un_passeur.sql`, `migration_v13_assiduite_match.sql`, `migration_v14_actus_modifier.sql` (passée en prod le 7/12/2026). Puis `migration_v15_liens_personnels.sql` (preprod seulement, 9/12/2026 ; prérequis : connexion anonyme activée). Puis `migration_v16_espace_perso.sql` (preprod seulement, 9/12/2026) et Edge Function `equipes` v8 sur la preprod (lit `affinites_moteur`, repli sur `affinites` si la base n'a pas la v16).
Quand une migration remplace une fonction RPC, pousser `index.html` seulement après l'avoir lancée.
Ces fichiers SQL sont dans `migrations/` (aucun secret). Le script d'import des profils (niveaux réels) n'est JAMAIS dans le dépôt, les affinités réelles non plus.

## Edge Function `equipes` (supabase/functions/equipes)
- `moteur.ts` : moteur pur (tests : `node --experimental-strip-types --test supabase/functions/equipes/moteur.test.ts`, données synthétiques uniquement). `index.ts` : service Deno, actions `brouillon` (Nico, code admin, rien d'enregistré) et `auto` (joueur « Présent », seulement pendant la séance à l'heure de Paris, sans composition existante, écriture atomique `composition is null`, verrouillée).
- Déployée avec `verify_jwt = false` (`supabase/config.toml`) car la clé publique n'est pas un JWT ; elle contrôle elle-même l'accès. Utilise `SUPABASE_SERVICE_ROLE_KEY` (variable d'environnement de la fonction, jamais dans le dépôt).
- Les niveaux ne sortent jamais du serveur : la réponse ne contient que des noms et des avertissements génériques.
- Règles : équipes de 3 à 6, 2 équipes par terrain ; terrains = plus petit nombre ≤ max (mardi 1 ; jeudi 3, ou 2 si match ; le choix de Nico est un maximum) gardant ≤ 6 par équipe, sans retirer un terrain où Nico a placé des joueurs (mieux vaut un 5c5 qu'un 3c3 + 2c2) ; jamais de niveau 1 dans une équipe de 3 (cède seulement devant « jamais 2 débutants ensemble ») ; mode équilibré = un passeur par équipe, faibles et genres répartis, jamais 2 débutants ensemble ; mode compétition = terrain 1 Blocklieu contre AceCules toujours en 4c4, groupe incomplet complété par des joueurs sans club, puis de l'autre club ; autres terrains ouverts seulement s'il reste ≥ 6 joueurs (sinon remplaçants sur le match), le moins possible ; au moins une fille et un passeur par équipe du match, un passeur « rôle principal » (2) prioritaire sur « si besoin » (1) ; ensuite chaque équipe du match aligne ses joueurs les plus forts (pas d’équilibrage entre les deux) ; un joueur sans club ne remplace un joueur du club que pour apporter une fille ou un passeur absents du club (avertissement générique sinon) ; les autres terrains suivent les règles du mode équilibré.
- Affinités (modes Équilibré, Compétition et génération auto ; pas Aléatoire, qui est côté navigateur) : ±1 ajoute un petit bonus/malus (`POIDS_AFFINITE`) qui départage des compositions proches ; -2 ajoute une forte pénalité (`PENALITE_JAMAIS`) et un avertissement générique si elle n'a pas pu être évitée. Les règles ci-dessus restent prioritaires.
- Quota gratuit ~500 000 appels/mois (à vérifier dans le tableau de bord Supabase).

## Edge Function `actus_image` (supabase/functions/actus_image)
- Nico envoie une photo pour une actu : le navigateur la réduit (JPEG 1200 px max), la fonction vérifie le code admin (`admin_verifier`), contrôle le format (JPEG/PNG/WebP, 1,5 Mo max), la dépose dans le bucket public `actus` (créé par la v14, aucune politique : écriture seulement par la clé service_role) et renvoie l'URL publique. `verify_jwt = false`.
- Les photos d'actus supprimées ou remplacées restent dans le bucket (1 Go gratuit, ~100 Ko par photo).

## Fonctionnalités en place
- Onglets **Entraînements** et **Actus** sous le header « Volley Loisir Beaulieu » (logo `logo.jpg` à côté d'`index.html`).
- Réponses Présent / Pas sûr(e) / Absent / Match (re-tap = annuler). Bouton Match clignotant si l'équipe du joueur a un match ce jour-là.
- Accordéons : « Qui vient ? » (groupes avec icône), « Équipes du jour » (terrains visuels, nom du joueur surligné), bloc Apéro (replié une fois répondu).
- Apéro : coché par Nico par séance ; le joueur répond oui + ce qu'il apporte, ou non ; il ne modifie que sa propre ligne.
- Invités : un joueur demande (3 max par séance), Nico accepte/refuse ; les acceptés comptent comme présents.
- Mode Nico : accordéon « Gérer les présents » (annuler une présence, rendre présent, ajouter un invité), séances à venir puis passées (accordéon), pastille jaune si invités à valider, création des séances sur une période, assiduité (comptage des réponses d’inscription par joueur, colonnes triables ; une réponse « Match » compte comme présent, v13), affinités entre joueurs (paires regroupées par catégorie dans des accordéons, alertes en haut : joueur mis à l’écart, groupe soudé, contradiction, trop de contraintes ; seuils `AF_*` dans `index.html`, rien n’est bloqué), composition des équipes en glisser-déposer (1 terrain le mardi ; 3 le jeudi, 2 s'il y a match) avec remplissage aléatoire équilibré (écart max 1 joueur entre équipes).
- Passeur en orange dans les équipes (vue joueur et mode Nico) : un seul par équipe, le rôle le plus haut (2 puis 1) ; entre égaux, tirage stable par `cle_tirage(id séance:prénom)` en SQL et `cleTirage` en JS (même calcul, à garder identiques). En mode Nico seulement, les autres passeurs de même rôle que le tiré au sort sont en orange clair ; aucune couleur hors des équipes (pas dans « À placer » ni les listes) (v11 + v12).
- Actus : titre, lien, date d'événement, texte, épinglage ; aperçu du lien (titre + image) via Microlink (gratuit, 25 requêtes/jour, bloqué par Facebook/Instagram). v14 : Nico peut modifier une actu, l'épingler/désépingler en un clic, ajouter une photo (prioritaire sur l'image du lien, image possible sans lien) ou la retirer ; chaque joueur peut laisser une réaction (👍 ❤️ 😂 🔥 🙋, retaper l’enlève), compteurs et prénoms visibles de tous.

## Pistes à venir
- Bouton « Je suis arrivé » pour les retardataires.
- Mini-tournois, notifications (PWA), message WhatsApp prérempli pour Nico (`wa.me`), job GitHub Actions `keepalive.yml` contre la mise en pause de Supabase.
- WhatsApp : aucun envoi automatique dans le groupe existant n'est possible gratuitement ; seuls les liens `wa.me` préremplis fonctionnent.

## Pièges connus
- Les dates `AAAA-MM-JJ` des séances sont comparées à la date locale du navigateur (`ajd()`), pas à `toISOString()` (décalage UTC).
- Les équipes enregistrées sont visibles de tous les joueurs immédiatement : penser à les effacer après des essais.
- `localStorage` peut être bloqué (Safari) : toujours dans un try/catch.
