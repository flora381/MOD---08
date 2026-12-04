# Les Loupiots

## 1. Présentation du projet
**Les Loupiots** est une application web destinée aux parents. Son but est de leur permettre de trouver facilement une activité à faire avec leurs enfants à proximité de leur ville.

## 2. Fonctionnement prévu
- Le parent saisit sa ville ou son adresse postale.
- L'application détecte les coordonnées géographiques à partir de la recherche saisie.
- Elle recherche ensuite les activités disponibles à proximité grâce à ces coordonnées.
- Une **carte interactive** s'affiche avec des points repérant chaque activité.
- En cliquant sur un point, l'utilisateur peut consulter le détail de l'activité.

## 3. Backlog / User Story
> **En tant que** parent (utilisateur), **je veux** pouvoir rechercher à partir de mon adresse postale ou de ma ville les activités à faire avec mes enfants, **afin de** pouvoir organiser mes sorties à l'avance avec eux.

## 4. APIs utilisées
- **API de Géocodage (`data.geopf.fr`)** : permet de transformer une recherche textuelle (ville, rue, adresse) en coordonnées géographiques.
- **API OpenDataSoft (Événements publics OpenAgenda)** : permet de récupérer les événements publics à proposer aux parents, en appliquant un filtre par mots-clés (ex. *enfant*, *jeune public*) afin de ne conserver que les activités destinées aux enfants.

## 5. Suivi de projet (Trello)
[Consulter le tableau Trello en direct](https://trello.com/b/Oc2H6JZU/suivi-projet-les-loupiots)