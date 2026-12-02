# Compte-rendu des tests d'APIs — Projet Les Loupiots

Ce document présente les résultats des tests effectués sur les deux APIs utilisées par le projet **Les Loupiots** :
1. **API de Géocodage (`data.geopf.fr`)** : pour transformer une ville ou une adresse saisie par le parent en coordonnées géographiques (`longitude`, `latitude`).
2. **API OpenAgenda via OpenDataSoft** : pour récupérer les événements publics et activités à afficher aux parents.

---

## API 1 : API de Géocodage (`data.geopf.fr`)

* **URL de recherche :** `https://data.geopf.fr/geocodage/search?q=Paris&limit=1` (et `limit=5` pour proposer des suggestions d'adresses pendant la saisie).
* **URL de géolocalisation inverse :** `https://data.geopf.fr/geocodage/reverse?lat=48.8566&lon=2.3522&limit=1` (pour retrouver le nom de la ville et la région à partir du GPS).

### 1. Est-ce que l'API répond bien ?
- **Statut HTTP :** `200 OK` — L'API fonctionne parfaitement et répond rapidement.
- **Clé secrète (API Key) :** **Aucune clé requise.** L'API est publique et gratuite.
- **Utilisation depuis le navigateur :** L'en-tête `access-control-allow-origin: *` est présent, ce qui veut dire que tu peux l'appeler directement depuis ton code JavaScript côté navigateur sans erreur de sécurité (CORS).

### 2. Quelles données je peux récupérer ?
Quand Axios reçoit la réponse dans `res`, toutes les données JSON se trouvent dans `res.data`.
Dans cette API, les lieux trouvés sont rangés dans un tableau appelé **`res.data.features`**.

Pour récupérer le premier résultat trouvé, on accède à `res.data.features[0]`, qui contient deux grandes parties :
- `geometry.coordinates` : les coordonnées GPS (attention : **longitude en premier**, **latitude en second**).
- `properties` : toutes les informations textuelles sur le lieu.

#### Liste des infos utiles disponibles (avec l'exemple réel pour `Paris`) :
| Donnée | Où la trouver | Exemple réel reçu |
| :--- | :--- | :--- |
| **Nom complet / Libellé** | `lieu.properties.label` | `"Paris"` |
| **Nom du lieu** | `lieu.properties.name` | `"Paris"` |
| **Ville** | `lieu.properties.city` | `"Paris"` |
| **Code postal** | `lieu.properties.postcode` | `"75001"` |
| **Contexte (département, région)** | `lieu.properties.context` | `"75, Paris, Île-de-France"` |
| **Type de lieu** | `lieu.properties.type` | `"municipality"` (commune) |
| **Score de pertinence** | `lieu.properties.score` | `0.9702754545454544` (proche de 1 = très pertinent) |
| **Longitude** | `lieu.geometry.coordinates[0]` | `2.347` |
| **Latitude** | `lieu.geometry.coordinates[1]` | `48.859` |

#### Attention aux données vides (`null`) ou absentes :
- Si l'utilisateur tape une adresse qui n'existe pas, le tableau `res.data.features` sera **vide** (`[]`). Il faut donc toujours vérifier `if (res.data.features.length > 0)` avant de lire `features[0]`.
- Selon le type de recherche (une ville entière vs une rue précise), certaines propriétés comme `postcode` ou `street` peuvent varier ou ne pas être présentes.

### 3. Exemple de code simple (HTML + JS + Axios)

```html
<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8">
  <title>Test Géocodage - Les Loupiots</title>
  <!-- On charge Axios depuis un CDN -->
  <script src="https://cdn.jsdelivr.net/npm/axios/dist/axios.min.js"></script>
</head>
<body>
  <h1>Recherche de ville</h1>
  <div id="resultat-geo">Chargement...</div>

  <script>
    // On crée une fonction asynchrone pour pouvoir utiliser "await"
    async function chercherVille() {
      // On sélectionne la zone HTML où on veut afficher le résultat
      const zoneResultat = document.querySelector("#resultat-geo");

      try {
        // On appelle l'API de géocodage avec Axios
        const res = await axios.get("https://data.geopf.fr/geocodage/search?q=Paris&limit=1");

        // On récupère le tableau des lieux trouvés dans res.data.features
        const lieux = res.data.features;

        // On vérifie qu'on a bien trouvé au moins un lieu
        if (lieux.length === 0) {
          zoneResultat.textContent = "Aucun lieu trouvé.";
          return;
        }

        // On prend le premier résultat
        const premierLieu = lieux[0];

        // On extrait les infos utiles (attention : longitude d'abord, latitude ensuite)
        const nom = premierLieu.properties.label;
        const contexte = premierLieu.properties.context;
        const lon = premierLieu.geometry.coordinates[0];
        const lat = premierLieu.geometry.coordinates[1];

        // On vide le texte "Chargement..."
        zoneResultat.textContent = "";

        // On crée un paragraphe <p> pour afficher les infos proprement
        const paragraphe = document.createElement("p");
        paragraphe.textContent = `${nom} (${contexte}) — Latitude : ${lat}, Longitude : ${lon}`;

        // On ajoute le paragraphe dans la page HTML
        zoneResultat.appendChild(paragraphe);
      } catch (erreur) {
        // Si la requête échoue (pas d'internet, erreur serveur...), on affiche un message
        console.error("Erreur lors du géocodage :", erreur);
        zoneResultat.textContent = "Impossible de récupérer les coordonnées.";
      }
    }

    // On lance la fonction au chargement de la page
    chercherVille();
  </script>
</body>
</html>
```

---

## API 2 : API OpenAgenda (OpenDataSoft)

**URL testée :**
`https://public.opendatasoft.com/api/explore/v2.1/catalog/datasets/evenements-publics-openagenda/records?limit=2`

### 1. Est-ce que l'API répond bien ?
- **Statut HTTP :** `200 OK` — L'API répond correctement et renvoie les événements au format JSON.
- **Clé secrète (API Key) :** **Aucune clé requise.** L'accès en lecture est public et gratuit (avec un quota très large affiché dans les en-têtes : `X-RateLimit-Limit: 10000000`).
- **Utilisation depuis le navigateur :** L'en-tête `access-control-allow-origin: *` est présent, donc les appels Axios depuis ton site web fonctionneront sans blocage CORS.

### 2. Quelles données je peux récupérer ?
Quand Axios reçoit la réponse dans `res`, les données se trouvent dans `res.data` :
- `res.data.total_count` : le nombre total d'événements disponibles dans la base (`1319837` lors du test).
- **`res.data.results`** : un tableau contenant la liste des événements renvoyés (ici 2 événements car `limit=2`).

#### Liste des infos utiles disponibles (avec les exemples réels reçus) :
| Donnée | Où la trouver | Exemple réel (Résultat 1) | Exemple réel (Résultat 2) |
| :--- | :--- | :--- | :--- |
| **Titre** | `event.title_fr` | `"Centre social St Rambert d'Albon"` | `"Coupe de Normandie VTT - 25 septembre 2021 - Feuguerolles-Bully"` |
| **Résumé** | `event.description_fr` | `"organisé par Centre social St Rambert d'Albon"` | `"Coupe de Normandie et Trophée Régional des Jeunes Vététistes"` |
| **Description complète** | `event.longdescription_fr` | Texte HTML complet avec paragraphes et listes | Texte détaillé de l'événement |
| **Date lisible** | `event.daterange_fr` | `"Mardi 25 mai 2021, 19h00"` | `"Samedi 25 septembre 2021, 10h00"` |
| **Prochains horaires (JSON)** | `event.timings` | `[{"begin": "...", "end": "..."}]` | Liste des créneaux précis à venir |
| **Statut (JSON)** | `event.status` | `{"id": 1, "label": {"fr": "Programmé"}}` | `Programmé`, `Reporté`, `Complet`, `Annulé` |
| **Format de présence (JSON)** | `event.attendancemode` | `{"id": 1, "label": {"fr": "Sur place"}}` | `Sur place`, `En ligne`, `Mixte` |
| **Tarif / Conditions** | `event.conditions_fr` | `"Gratuit"` | `"10€"` ou tarif détaillé |
| **Mots-clés** | `event.keywords_fr` | `["breton", "bretone", "danse", "atelier", "26"]` | `["sport", "vtt", "feuguerolles bully", "calvados"]` |
| **Nom du lieu** | `event.location_name` | `"19 Avenue de Lyon, Saint-Rambert-d'Albon (26)"` | `"Feuguerolles Bully"` |
| **Adresse** | `event.location_address` | `"Centre Social et Culturel Municipal Rosa Parks\n19 Avenue de Lyon, 26140 Saint-Rambert-d'Albon, France"` | `"Feuguerolles Bully"` |
| **Ville / Code postal** | `event.location_city` / `event.location_postalcode` | `null` / `null` | `"Feuguerolles-Bully"` / `"14320"` |
| **Arrondissement** | `event.location_district` | `null` | `"20e Arrondissement"` |
| **Accès & transports** | `event.location_access_fr` | `null` | `"Métro ligne 7, Bus 54..."` |
| **Coordonnées GPS** | `event.location_coordinates` | `{"lon": 4.813975, "lat": 45.290874}` | `{"lon": -0.405175, "lat": 49.117471}` |
| **Images** | `event.originalimage` / `event.image` / `event.location_image` | `null` | URLs des photos de l'événement et du lieu |
| **Accessibilité** | `event.accessibility_label_fr` / `event.accessibility` | `null` | `["handicap moteur", "handicap visuel"]` / `"mi;vi"` |
| **Âge min / max** | `event.age_min` / `event.age_max` | `null` / `110` | `2` / `10` (sert à filtrer par tranche d'âge) |
| **Réservation & contacts (JSON)** | `event.registration` / `event.location_phone` | `null` | `[{"type": "link", "value": "..."}, {"type": "phone", ...}, {"type": "email", ...}]` |
| **Site du lieu / Lien en ligne** | `event.location_website` / `event.onlineaccesslink` | `null` | `"http://www.theatre-longjumeau.com"` |
| **Organisateur / Source** | `event.originagenda_title` | `"AgendaTrad"` | `"Que Faire à Paris"` |
| **Lien vers l'événement** | `event.canonicalurl` | `"https://openagenda.com/tootsweet/events/centre-social-st-rambert-dalbon-5148959"` | `"https://openagenda.com/tootsweet/events/coupe-de-normandie-vtt-25-septembre-2021"` |

#### Paramètres de requête (`where`) testés pour le site :
- **Rayon géographique :** `within_distance(location_coordinates, geom'POINT(lon lat)', rayonEnMetres)`
- **Activités non passées uniquement :** `lastdate_end >= 'dateHeureActuelleISO'`
- **Filtre enfants & familles (anti-adultes) :** `(age_min is null OR age_min < 15)` combiné avec `age_min <= 14`, `age_max <= 16` ou mots-clés (`enfant`, `jeune public`, `famille`, `tout-petits`, `bébé`, `kid`).

#### Attention aux données parfois vides (`null`) !
Comme on le voit dans les deux exemples réels ci-dessus, **beaucoup de champs peuvent valoir `null`** si l'organisateur ne les a pas remplis :
- `image` et `thumbnail` peuvent être `null` (il faut prévoir une image par défaut ou ne pas afficher de balise `<img>` quand c'est `null`).
- `location_city`, `location_postalcode`, `age_min`, `age_max`, `conditions_fr`, `keywords_fr` ou `description_fr` peuvent être `null`.
- Pense toujours à utiliser une valeur de secours en JavaScript, par exemple : `event.location_city || "Ville non précisée"`.

### 3. Exemple de code simple (HTML + JS + Axios)

```html
<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8">
  <title>Test OpenAgenda - Les Loupiots</title>
  <!-- On charge Axios depuis un CDN -->
  <script src="https://cdn.jsdelivr.net/npm/axios/dist/axios.min.js"></script>
</head>
<body>
  <h1>Activités OpenAgenda</h1>
  <ul id="liste-activites">Chargement...</ul>

  <script>
    // Fonction asynchrone pour récupérer et afficher les événements
    async function chargerActivites() {
      // On sélectionne la liste <ul> dans la page HTML
      const listeHTML = document.querySelector("#liste-activites");

      try {
        // On appelle l'API OpenDataSoft avec Axios
        const res = await axios.get(
          "https://public.opendatasoft.com/api/explore/v2.1/catalog/datasets/evenements-publics-openagenda/records?limit=2"
        );

        // Les événements sont stockés dans le tableau res.data.results
        const evenements = res.data.results;

        // On vide le texte "Chargement..."
        listeHTML.textContent = "";

        // Si aucun événement n'est trouvé, on affiche un message simple
        if (evenements.length === 0) {
          listeHTML.textContent = "Aucune activité trouvée.";
          return;
        }

        // On parcourt chaque événement un par un
        evenements.forEach((event) => {
          // On crée un élément de liste <li>
          const item = document.createElement("li");

          // On crée un titre <h3> pour le nom de l'activité
          const titre = document.createElement("h3");
          titre.textContent = event.title_fr || "Titre non disponible";

          // On crée un paragraphe <p> pour la date et la ville (avec gestion des valeurs null)
          const infos = document.createElement("p");
          const date = event.daterange_fr || "Date non précisée";
          const lieu = event.location_city || event.location_name || "Lieu non précisé";
          const tarif = event.conditions_fr || "Tarif non précisé";
          infos.textContent = `${date} — ${lieu} (${tarif})`;

          // On ajoute le titre et les infos dans le <li>
          item.appendChild(titre);
          item.appendChild(infos);

          // On ajoute le <li> dans la liste <ul> de la page
          listeHTML.appendChild(item);
        });
      } catch (erreur) {
        // En cas d'erreur réseau ou serveur, on prévient l'utilisateur
        console.error("Erreur lors du chargement des activités :", erreur);
        listeHTML.textContent = "Impossible de charger les activités.";
      }
    }

    // On exécute la fonction au chargement de la page
    chargerActivites();
  </script>
</body>
</html>
```

---

## Pour la suite du projet Les Loupiots
Ces deux APIs fonctionnent sans clé secrète et sont compatibles entre elles :
1. L'API de **Géocodage** te donne `lon` (`geometry.coordinates[0]`) et `lat` (`geometry.coordinates[1]`) à partir de la ville ou de l'adresse saisie par le parent.
2. Tu pourras ensuite utiliser ces coordonnées (ainsi que des filtres sur les mots-clés comme *enfant* ou *jeune public*) dans tes requêtes vers l'API **OpenAgenda** pour afficher les activités proches sur ta carte interactive.
