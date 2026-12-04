# Les Loupiots — Des idées de sorties en famille

Application web qui aide les parents à trouver des idées de sorties et d'activités pour leurs enfants autour d'une ville ou d'une adresse, avec une liste de résultats et une carte interactive.

* **Site en ligne (Netlify) :** https://les-loupiots.netlify.app/
* **Suivi de projet (Kanban Trello) :** https://trello.com/b/Oc2H6JZU/suivi-projet-les-loupiots

---

## 1. Comment ouvrir et lancer le projet

Pour tester le site sur votre ordinateur, suivez ces étapes :

1. **Ouvrir le dossier du projet :**
   * Ouvrez votre éditeur de code (VS Code ou Antigravity IDE).
   * Cliquez sur **Fichier > Ouvrir un dossier** et choisissez le dossier **`MOD - 08`**.
2. **Ouvrir le terminal :**
   * En haut de l'éditeur, cliquez sur **Terminal > Nouveau terminal**.
3. **Installer les outils nécessaires :**
   * Le dossier `node_modules/` n'est pas envoyé avec le projet (il est ignoré par `.gitignore`).
   * Tapez cette commande dans le terminal et appuyez sur **Entrée** :
     ```bash
     npm install
     ```
4. **Démarrer le serveur local :**
   * Tapez cette commande dans le terminal et appuyez sur **Entrée** :
     ```bash
     npm run dev
     ```
5. **Voir le site dans le navigateur :**
   * Cliquez sur le lien **`http://localhost:5173`** qui apparaît dans le terminal (en maintenant la touche `Ctrl` enfoncée).

---

## 2. Outils et APIs utilisés

* **HTML5 :** Structure de la page (formulaire, cartes d'activités, zone de détail, carte).
* **CSS3 & Design System :** Mise en page responsive (ordinateur et mobile) avec des variables CSS (`tokens.css`) et des couleurs lisibles.
* **JavaScript :** Découpé en 3 fichiers pour que le code reste clair et bien rangé (`api.js`, `ui.js` et `script.js`).
* **Vite :** Serveur local pour lancer et tester le projet rapidement.
* **Axios :** Outil qui permet d'envoyer des demandes aux APIs et de récupérer leurs réponses.
* **API Géoplateforme (`data.geopf.fr`) :** Transforme la ville tapée en coordonnées GPS, suggère des adresses pendant la saisie et retrouve le nom de la ville via la géolocalisation.
* **API OpenAgenda via OpenDataSoft (`evenements-publics-openagenda`) :** Récupère les événements à venir adaptés aux enfants et aux familles autour de la ville (dates, tarifs, accessibilité, âges, photos et liens de réservation).
* **Leaflet & OpenStreetMap :** Affiche la grande carte interactive, la mini-carte sur chaque fiche activité, et permet d'ouvrir un itinéraire pré-rempli.

### Fonctionnement des APIs (résumé technique)
* **Adresses interrogées (endpoints) :**
  * `https://data.geopf.fr/geocodage/search/` (et `/reverse/` pour la géolocalisation)
  * `https://public.opendatasoft.com/api/explore/v2.1/catalog/datasets/evenements-publics-openagenda/records`
* **Méthode et paramètres envoyés :** requêtes **`GET`** via Axios avec :
  * Géoplateforme : `q` (nom de ville) et `limit` (1 pour centrer, 5 pour les suggestions).
  * OpenDataSoft : `limit` (100), `offset` (pour récupérer les pages suivantes jusqu'à 2 000 résultats) et `where` (dans le rayon choisi, pas encore terminé, adapté aux familles/enfants).
* **Données récupérées et affichées :** titre, description nettoyée, dates/horaires, tarif, public/âges, accessibilité, photos, adresse, coordonnées GPS et lien de réservation.
* **Gestion des erreurs :** bloc `try / catch / finally` dans `script.js` (désactive le bouton pendant la recherche, affiche les messages d'information, de liste vide ou d'erreur, puis réactive le bouton à la fin).

---

## 3. Organisation des dossiers et fichiers

```text
MOD - 08/
├── .agent/
│   └── skills/
│       └── design-system/
│           └── SKILL.md        # Règles de design et de comportement du projet
├── index.html                  # Page principale du site
├── style.css                   # Mise en page et styles de l'application
├── script.js                   # Fichier JS principal qui relie les actions de l'utilisateur aux APIs et à l'affichage
├── js/
│   ├── api.js                  # Fichier JS qui contacte les APIs avec Axios
│   └── ui.js                   # Fichier JS qui affiche les cartes et les messages dans la page
├── docs/
│   ├── design-system/
│   │   ├── index.html          # Page de présentation des composants graphiques
│   │   └── tokens.css          # Variables CSS (couleurs, polices, boutons, cartes)
│   ├── wireframes/             # Croquis et maquette finale du projet
│   ├── presentation-idee.md    # Présentation du concept de l'application
│   └── tests-api.md            # Notes de tests des APIs
├── assets/                     # Bannière (hero-family.jpg), logo et favicon du site
├── package.json                # Liste des outils installés (Vite, Axios)
├── .gitignore                  # Liste des fichiers ignorés par Git (node_modules/, dist/, .env)
└── README.md                   # Mode d'emploi et présentation du projet
```

---

## 4. Fonctionnalités et choix importants pour l'utilisateur

* **Pas de pop-up gênant :** Quand on clique sur une activité (dans la liste ou sur un point de la carte), une vue dédiée intégrée à la page s'affiche avec toutes les informations (en masquant temporairement les onglets de catégories, les bandeaux d'alerte et l'en-tête de résultats pour garder la lecture claire). Le bouton **← Retour** en haut à gauche (ou le fil d'Ariane `Région / Ville`) ramène directement à la vue précédente, avec tous les filtres intacts.
* **Choix entre Liste et Carte :** Un sélecteur permet d'afficher soit la grille d'activités (triées de la plus proche à la plus éloignée, avec statut, tarif avant le public, adresse complète sur une ligne et calendrier uniforme sur 3 lignes max), soit une grande carte interactive centrée sur le rayon choisi (5 à 100 km), avec une couleur par catégorie, un léger décalage visuel si plusieurs activités partagent la même adresse, et une épingle distincte pour la position recherchée.
* **Toutes les activités + effet de pages en One-Page :** L'API récupère automatiquement l'ensemble des résultats disponibles (au-delà de la limite de 100 par requête, jusqu'à 2 000 activités grâce à la pagination par `offset`). Pour garder la page fluide et rapide à lire tout en restant sur un site **One-Page**, une barre de pagination compacte (`←`, 3 à 4 numéros de pages glissants, `→` et `Page X sur Y`) découpe l'affichage par **48 activités par page sur ordinateur** (multiple de 3 et 4 colonnes, pour que toutes les lignes soient complètes sans trou) et **15 activités par page sur mobile**, sans jamais déborder sur petit écran.
* **Filtres pratiques et conservés :**
  * Filtre par catégorie (Toutes, Parcs & Nature, Culture & Spectacles, Sport & Loisirs, Ateliers Créatifs, Événements).
  * Filtre par tarif/budget (`Tous les tarifs`, `Gratuit uniquement`, `Moins de 10 €`, `Moins de 20 €`, `Moins de 30 €`, `Payant uniquement`), filtre mode accessible (avec le détail des handicaps sur la fiche détail), et filtre par grandes tranches d'âge (`0-3 ans`, `3-6 ans`, `6-12 ans`, `12-18 ans`, `Tout public`) calculées automatiquement à partir des âges de l'API.
  * **Mémoire des filtres :** Changer le rayon en kilomètres, la ville ou passer par la carte conserve la catégorie et la tranche d'âge déjà sélectionnées.
  * Exclusion automatique des événements réservés aux adultes, professionnels ou nocturnes/suggestifs (le filtre analyse le titre, le résumé, la description longue, les mots-clés et le lieu).
* **Fiche détail complète :** Bouton **← Retour** bien visible en haut à gauche, titre et adresse suivis directement de la galerie photo défilable (`520 px` sur ordinateur, `300 px` sur mobile), description structurée avec liens cliquables, liste d'informations pratiques (sur 2 lignes sur mobile pour éviter le texte écrasé), mini-carte avec trait de distance depuis la ville saisie, bouton **Réserver sur le site**, bouton **Voir l'itinéraire** (trajet OpenStreetMap pré-rempli), ainsi qu'une mention en bas de page précisant que les informations et le type de public viennent directement de l'organisateur, accompagnée d'un bouton **Signaler une erreur ou un contenu inapproprié** qui ouvre directement la messagerie avec l'activité et l'objet de signalement pré-remplis.
* **Messages clairs et responsive soigné :** 4 bandeaux d'alerte (information, succès, attention, erreur) informent l'utilisateur pendant la recherche, en cas de résultat vide ou en cas de problème réseau. Sur téléphone, l'en-tête reste épuré (sans icône superflue) et le bouton Rechercher possède une bordure blanche bien visible.

---

## 5. Avancement du projet

* **[x] Étape 1 — Maquettes et Design System :** Croquis, maquette finale et variables CSS (`tokens.css`).
* **[x] Étape 2 — Structure HTML et CSS :** Page complète et responsive (`index.html` et `style.css`).
* **[x] Étape 3 — Configuration et organisation :** Installation de Vite et Axios, création de `.gitignore`, `README.md` et séparation des fichiers JS.
* **[x] Étape 4 — Connexion aux APIs (`js/api.js`) :** Recherche de ville, géolocalisation, filtrage famille/enfants et tri par distance.
* **[x] Étape 5 — Affichage dynamique (`js/ui.js` & `script.js`) :** Liste, vue Carte Leaflet, vue détail dédiée, filtres en temps réel et mini-carte.

---

## 6. Limites actuelles (100 % front-end) et évolutions possibles

Le site fonctionne aujourd'hui **uniquement côté navigateur (front-end)**, sans serveur back-end ni base de données. Ce choix permet de garder le projet simple et rapide à lancer, mais il entraîne deux limites faciles à expliquer :

* **Pourquoi il n'y a pas encore d'IA pour analyser les textes et les photos :**
  * **Sécurité des clés API :** Utiliser une intelligence artificielle (pour lire chaque annonce ou détecter des photos suggestives) demande une clé API secrète. Dans un site 100 % front-end, tout le code est visible dans le navigateur (F12) : une clé secrète pourrait donc être volée.
  * **Vitesse et coût :** Vérifier des centaines d'événements et d'images par IA à chaque recherche rendrait le site très lent et coûteux.
* **Ce qu'on pourrait ajouter plus tard avec un back-end (serveur Node.js + base de données) :**
  * Un script automatique tournerait **une fois par jour côté serveur** sur les nouveaux événements OpenAgenda.
  * Il enverrait les textes et les images à une IA de modération (analyse sémantique + détection d'images inappropriées) pour ne garder que les activités 100 % adaptées aux familles, puis enregistrerait cette liste propre. Le site lirait ensuite cette liste validée instantanément et en toute sécurité.


## 7. Suivi de projet (Trello)
[Consulter le tableau Trello en direct](https://trello.com/b/Oc2H6JZU/suivi-projet-les-loupiots)
---

## Autrice

Projet réalisé par **Flora BOUETH** — Formation Développeuse Web & Mobile.