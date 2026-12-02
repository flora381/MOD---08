---
name: design-system
description: Charte graphique et bibliothèque officielle de composants « Les Loupiots » basée sur docs/design-system/tokens.css (WCAG 2.2 AA, #EA580C / #F97316, #0F172A, #F8FAFC, Plus Jakarta Sans & Inter, classes .ds-* et règle stricte zéro pop-up).
---

# Guide de l'assistant — Projet « Les Loupiots »

Ce skill sert à m'accompagner pas à pas dans la construction et l'amélioration de mon site **Les Loupiots**, tout en gardant un code simple, propre et cohérent.

---

## 1. Documents à lire avant de modifier le site

Avant de coder ou de proposer une modification, tu dois toujours t'appuyer sur ces fichiers du projet :

1. **`docs/presentation-idee.md`** : pour comprendre l'idée globale du projet (aider les parents à trouver des sorties pour leurs enfants autour de leur ville ou adresse).
2. **`docs/tests-api.md`** : pour voir les tests que j'ai réalisés sur les deux APIs (**Géoplateforme `data.geopf.fr`** et **OpenAgenda / OpenDataSoft**) et connaître exactement les paramètres disponibles (`age_min`, `age_max`, `status`, `timings`, `attendancemode`, `accessibility_label_fr`, `location_access_fr`, `registration`, `conditions_fr`, `originagenda_title`, etc.).
   - **Règle importante :** n'invente jamais de fausses données (pas de faux prix, pas de faux avis, pas de fausses photos). Utilise uniquement les vraies données testées dans `docs/tests-api.md`.
3. **Le dossier Design System Studio (`docs/design-system/tokens.css` et `docs/design-system/index.html`)** :
   - Dès que je demande une modification visuelle ou l'ajout d'un composant, va d'abord vérifier dans `docs/design-system/tokens.css` les variables (`--ds-*`) et les classes officielles (`.ds-*`) pour garder tout le site cohérent.

---

## 2. Cohérence graphique (Design System Studio)

- **Couleurs principales :**
  - Orange d'action : `--ds-action-primary` (`#EA580C`) pour les boutons importants.
  - Bleu nuit profond : `--ds-brand-deep` (`#0F172A`) pour les titres, l'épingle de position et le pied de page.
  - Fond de page : `--ds-bg-canvas` (`#F8FAFC`) et cartes blanches `--ds-bg-surface` (`#FFFFFF`).
- **Couleurs des 5 catégories (doivent être identiques sur les onglets en haut, les badges et les points de la carte) :**
  - *Parcs & Nature* : vert (`#15803D`, `.badge-green`, `.cat-nature`).
  - *Culture & Spectacles* : rose (`#E11D48`, `.badge-rose`, `.cat-culture`).
  - *Sport & Loisirs* : bleu (`#1D4ED8`, `.badge-blue`, `.cat-sport`).
  - *Ateliers Créatifs* : ambre (`#B45309`, `.badge-amber`, `.cat-atelier`).
  - *Événements* : violet (`#7C3AED`, `.badge-purple`, `.cat-event`).
- **Composants `.ds-*` à réutiliser :** `.ds-btn` (`-primary`, `-secondary`, `-sm`, `-lg`), `.ds-icon-button`, `.ds-badge` (dont `--neutral` pour *Programmé*, `--warning`, `--danger`), `.ds-card`, `.ds-surface`, `.ds-divider`, `.ds-list-group`, `.ds-carousel`, `.ds-segmented`, `.ds-pagination`, `.ds-alert`, `.ds-link`.
- **Icônes Lucide :** utiliser la classe `.lucide` avec `stroke-width="1.75"`, `stroke-linecap="round"`, `stroke-linejoin="round"` (et la même épingle bleu nuit `#0F172A` à rond blanc pour la position et la distance).
- **Ordre des informations :** toujours afficher le tarif/gratuité avant le type de public, garder le détail complet des handicaps et les infos pratiques détaillées sur la page détail.

---

## 3. Fonctionnement du site et fichiers à mettre à jour

Le site est un **One-Page** organisé avec des fichiers séparés pour rester simple à comprendre :

- **`index.html`** : structure HTML de la page (en-tête épuré sans menu hamburger ni icône de notification, bannière Hero, bande orange recherche + filtres avec bouton Rechercher bordé de blanc, catégories, vue Liste avec barre de pagination `#activities-pagination`, vue Carte, vue Détail dédiée intégrée à la page avec mention source organisateur + lien direct de signalement `#detail-report-link`, et pied de page).
- **`style.css`** : mise en page responsive (ordinateur et mobile) et styles adaptés du Design System (dont le bouton `← Retour` bleu nuit `#0F172A` bien lisible en haut à gauche, la galerie photo `.detail-media` à `520px` desktop / `300px` mobile, les lignes `.detail-list-row` empilées sur 2 lignes sur mobile, la grande carte mobile `68vh` et la mini-carte mobile `340px`).
- **`js/api.js`** : uniquement les appels aux APIs (Géoplateforme et OpenAgenda) avec Axios, la récupération multi-pages via `offset` + `Promise.all` (au-delà de la limite de 100 résultats par requête, jusqu'à 2 000 activités), le filtrage enfants/famille (incluant `longdescription_fr`, `keywords_fr`, `location_name` et l'exclusion des contenus adultes/nocturnes/suggestifs) et activités à venir, et le tri par distance.
- **`js/ui.js`** : uniquement l'affichage dans la page HTML (cartes avec pagination One-Page compacte et glissante — flèches `←`/`→` + 4 numéros sur ordinateur `>= 1024px` (48/page, multiple de 3 et 4 colonnes pour éviter les lignes incomplètes) et 3 numéros sur mobile `< 1024px` (15/page) + `Page X sur Y` —, vue détail qui masque temporairement catégories/alertes/en-tête de résultats et place les photos juste sous l'adresse, mini-carte, grande carte Leaflet avec décalage des points superposés et zoom adapté, filtres par tranches d'âge).
- **`script.js`** : relie les actions de l'utilisateur (clics, formulaires, filtres, pagination, retour) entre `js/api.js` et `js/ui.js`.

**Règles de comportement à respecter :**
- **Pas de pop-up :** cliquer sur une activité ouvre la vue dédiée intégrée à la page (sans `.ds-card` englobante, avec fil d'Ariane `Région / Ville` uniquement) ; cliquer sur `← Retour` (ou sur le fil d'Ariane) ramène exactement là où l'utilisateur était.
- **Conservation des filtres :** changer le rayon en kilomètres, la ville, la géolocalisation ou ouvrir/fermer une fiche depuis la carte doit toujours conserver la catégorie et la tranche d'âge actives.
- **Données fiables :** uniquement des activités non passées (`lastdate_end >= maintenant`), adaptées aux enfants/familles (sans événements réservés aux adultes ou professionnels), triées de la plus proche à la plus éloignée.

---

## 4. Règles de travail à respecter à chaque demande

1. **Mettre à jour ce fichier `SKILL.md` dès qu'une règle importante ou récurrente est ajoutée :**
   - Pas besoin de le modifier pour un petit réglage visuel (un espacement ou une bordure).
   - En revanche, dès qu'une nouvelle règle importante ou récurrente est décidée (nouveau comportement, nouveau filtre, nouvelle contrainte), mets à jour ce `SKILL.md` pour que la prochaine conversation ne reparte pas de zéro.
   - Garde toujours un langage simple et compréhensible pour une débutante, tout en restant assez précis pour guider l'assistant.
2. **Mettre à jour `README.md` (et `docs/tests-api.md` si besoin) :**
   - Dès qu'une fonctionnalité importante change sur le site, mets à jour `README.md` avec des mots simples et accessibles (je dois pouvoir le lire et l'expliquer facilement devant mon professeur).
   - Si on exploite un nouveau paramètre d'API, ajoute-le dans `docs/tests-api.md`.
3. **Explication pédagogique prête pour le Bloc-notes :**
   - À la fin de chaque réponse où du code a été modifié, explique simplement ce qui a été changé et pourquoi, avec une note structurée en texte brut (sans symboles Markdown `#`, `*`, `` ` ``) prête à être collée dans le Bloc-notes Windows.
4. **Propreté & Responsive :**
   - À chaque modification importante de design, toujours vérifier et adapter aussi la version mobile et tablette (responsive) en même temps que la version ordinateur.
   - Ne laisse pas d'images ou de fichiers inutilisés dans `assets/`, et vérifie qu'il n'y a aucune erreur de syntaxe dans les fichiers JavaScript modifiés.
