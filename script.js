/* =========================================================================
 * Les Loupiots — Script principal (à compléter)
 *
 * Repères DOM disponibles dans index.html :
 * - #search-form        : formulaire de recherche
 * - #search-input       : champ texte (ville ou adresse)
 * - #status-alert       : bandeau d'alerte (.ds-alert)
 * - #map                : conteneur de la carte Leaflet
 * - #activities-list    : conteneur de la liste des activités
 * - #activity-detail    : zone fixe de détail (zéro pop-up)
 *   - #detail-image
 *   - #detail-badge-date
 *   - #detail-badge-price
 *   - #detail-title
 *   - #detail-location
 *   - #detail-description
 *   - #detail-link
 *
 * Étapes à coder :
 * 1. Initialiser la carte Leaflet sur #map (centrée sur Paris par défaut).
 * 2. Appeler l'API de Géocodage (data.geopf.fr) avec Axios lors de la soumission du formulaire.
 * 3. Appeler l'API OpenAgenda (OpenDataSoft) avec Axios autour des coordonnées trouvées.
 * 4. Afficher les résultats dans #activities-list et les marqueurs sur #map.
 * 5. Mettre à jour #activity-detail au clic sur une carte ou un marqueur (sans pop-up).
 * ========================================================================= */
