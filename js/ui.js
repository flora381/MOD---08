// js/ui.js (DOM et carte Leaflet uniquement)
// Manipule l'interface HTML et la carte Leaflet sans aucun appel réseau.

let carteLeaflet = null;
let calqueMarqueurs = null;
let carteDetailLeaflet = null;
let calqueDetailLeaflet = null;
let dernierCercleRayon = null;
let derniersPointsBounds = null;
let dernierPointDepart = { latitude: 48.8566, longitude: 2.3522 };
let vueActive = 'list';
let idDerniereCarteOuverte = null;

// Adresse e-mail qui reçoit les signalements
const EMAIL_SIGNALEMENT = 'f.amandineboueth@hotmail.com';

const COULEURS_CATEGORIES = {
    parcs: '#15803D',
    culture: '#E11D48',
    sport: '#1D4ED8',
    ateliers: '#B45309',
    evenements: '#7C3AED'
};

const CLASSES_BADGES_CATEGORIES = {
    parcs: 'badge-green',
    culture: 'badge-rose',
    sport: 'badge-blue',
    ateliers: 'badge-amber',
    evenements: 'badge-purple'
};

const SVG_SECOURS = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 400 250'%3E%3Crect width='400' height='250' fill='%23F1F5F9'/%3E%3Ccircle cx='200' cy='100' r='34' fill='%23CBD5E1'/%3E%3Cpath d='M184 108l12-14 10 10 8-8 10 12h-40z' fill='%23FFFFFF'/%3E%3Ctext x='200' y='168' font-family='sans-serif' font-size='15' font-weight='bold' fill='%23475569' text-anchor='middle'%3EVisuel non fourni%3C/text%3E%3C/svg%3E";

// Sécurise chaque image : photo réelle de l'API -> SVG neutre si absente ou erreur réseau
function appliquerImageSecurisee(imgElement, urlApi, _categorieCode, altTexte) {
    if (!imgElement) return;

    imgElement.alt = altTexte || 'Illustration sortie Les Loupiots';
    imgElement.onerror = () => {
        imgElement.onerror = null;
        imgElement.src = SVG_SECOURS;
    };

    imgElement.src = urlApi || SVG_SECOURS;
}

function remplirDescriptionAvecLiens(element, texte) {
    if (!element) return;
    element.textContent = '';

    const source = String(texte || '');
    const regexUrl = /(https?:\/\/[^\s<>"')\]]+)/gi;
    let dernierIndex = 0;
    let match;

    while ((match = regexUrl.exec(source)) !== null) {
        if (match.index > dernierIndex) {
            element.appendChild(document.createTextNode(source.slice(dernierIndex, match.index)));
        }

        let urlBrute = match[0];
        let ponctuationFinale = '';
        while (/[.,;:!?]$/.test(urlBrute)) {
            ponctuationFinale = urlBrute.slice(-1) + ponctuationFinale;
            urlBrute = urlBrute.slice(0, -1);
        }

        const lien = document.createElement('a');
        lien.href = urlBrute;
        lien.target = '_blank';
        lien.rel = 'noopener noreferrer';
        lien.className = 'ds-link';
        lien.textContent = urlBrute;
        element.appendChild(lien);

        if (ponctuationFinale) {
            element.appendChild(document.createTextNode(ponctuationFinale));
        }

        dernierIndex = regexUrl.lastIndex;
    }

    if (dernierIndex < source.length) {
        element.appendChild(document.createTextNode(source.slice(dernierIndex)));
    }
}

function creerSvgPinPosition(largeur = 16, hauteur = 16, contourBlanc = false) {
    const strokeCouleur = contourBlanc ? '#FFFFFF' : '#0F172A';
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${largeur}" height="${hauteur}" viewBox="0 0 24 24" fill="none" class="lucide" stroke="${strokeCouleur}" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" fill="#0F172A"/>
        <circle cx="12" cy="10" r="3.2" fill="#FFFFFF" stroke="none"/>
    </svg>`;
}

function creerIconePosition() {
    return L.divIcon({
        className: 'user-position-pin',
        html: `<div style="filter: drop-shadow(0 2px 4px rgba(15,23,42,0.35));">${creerSvgPinPosition(32, 36, true)}</div>`,
        iconSize: [32, 36],
        iconAnchor: [16, 34],
        tooltipAnchor: [0, -30]
    });
}

// 1. Initialise la carte Leaflet avec le fond OpenStreetMap (gratuit et sans clé API)
export function initialiserCarte(latitude = 48.8566, longitude = 2.3522) {
    const conteneurCarte = document.getElementById('map');
    if (!conteneurCarte || typeof L === 'undefined') return;

    carteLeaflet = L.map('map', {
        zoomSnap: 0.25,
        zoomDelta: 0.5
    }).setView([latitude, longitude], 12);

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap',
        maxZoom: 19
    }).addTo(carteLeaflet);

    calqueMarqueurs = L.layerGroup().addTo(carteLeaflet);
}

function centrerCarteSurResultats(nombreActivites = 0) {
    const mapEl = document.getElementById('map');
    if (!carteLeaflet || !mapEl || mapEl.classList.contains('hidden')) return;

    const utiliserPoints = nombreActivites > 0 && nombreActivites <= 15 && derniersPointsBounds;
    const cibleBounds = utiliserPoints
        ? derniersPointsBounds
        : (dernierCercleRayon ? dernierCercleRayon.getBounds() : derniersPointsBounds);
    if (!cibleBounds) return;

    const appliquerCadrage = () => {
        if (!carteLeaflet || mapEl.classList.contains('hidden')) return;
        carteLeaflet.invalidateSize(false);
        carteLeaflet.fitBounds(cibleBounds, {
            padding: utiliserPoints ? [60, 60] : [20, 20],
            maxZoom: 15,
            animate: false
        });
    };

    requestAnimationFrame(appliquerCadrage);
    setTimeout(appliquerCadrage, 80);
}

let dernierNombreActivites = 0;

// 2. Met à jour la carte (épingle centrale + cercle bleu pointillé + pastilles par catégorie)
export function mettreAJourCarte(latitude, longitude, rayonKm, activites, onSelectActivite) {
    dernierPointDepart = { latitude, longitude };
    dernierNombreActivites = activites.length;
    if (!carteLeaflet || !calqueMarqueurs) return;

    carteLeaflet.invalidateSize();
    calqueMarqueurs.clearLayers();

    // Cercle de rayon bleu pointillé + cadrage automatique pour qu'il tienne en entier dans le cadre
    const cercleRayon = L.circle([latitude, longitude], {
        radius: rayonKm * 1000,
        color: '#2563EB',
        weight: 2,
        dashArray: '6, 6',
        fillColor: '#3B82F6',
        fillOpacity: 0.08
    }).addTo(calqueMarqueurs);

    dernierCercleRayon = cercleRayon;

    // Repère central distinct (épingle bleu nuit avec rond blanc au centre façon Google Maps)
    L.marker([latitude, longitude], {
        icon: creerIconePosition(),
        zIndexOffset: 1000
    })
        .bindTooltip('Position recherchée', { direction: 'top' })
        .addTo(calqueMarqueurs);

    // Pastilles rondes colorées par catégorie (léger décalage si plusieurs activités partagent la même adresse)
    const compteurPositions = new Map();
    const coordonneesCadrage = [[latitude, longitude]];

    activites.forEach((activite) => {
        const cleCoord = `${activite.latitude.toFixed(5)},${activite.longitude.toFixed(5)}`;
        const indexDoublon = compteurPositions.get(cleCoord) || 0;
        compteurPositions.set(cleCoord, indexDoublon + 1);

        let latAffichee = activite.latitude;
        let lonAffichee = activite.longitude;
        if (indexDoublon > 0) {
            const angle = indexDoublon * ((2 * Math.PI) / 8);
            const anneau = Math.floor(indexDoublon / 8);
            const decalageBase = Math.max(0.00035, Math.min(0.0022, rayonKm * 0.00009));
            const decalage = decalageBase * (1 + anneau * 0.55);
            latAffichee += Math.sin(angle) * decalage;
            lonAffichee += Math.cos(angle) * decalage;
        }

        // Évite qu'un point soit caché exactement sous l'épingle centrale de position
        if (Math.abs(latAffichee - latitude) < 0.0006 && Math.abs(lonAffichee - longitude) < 0.0006) {
            latAffichee += 0.0012;
            lonAffichee += 0.0012;
        }

        coordonneesCadrage.push([latAffichee, lonAffichee]);

        const couleur = COULEURS_CATEGORIES[activite.categorieCode] || '#EA580C';
        const pastille = L.circleMarker([latAffichee, lonAffichee], {
            radius: 9,
            color: '#FFFFFF',
            weight: 2.5,
            fillColor: couleur,
            fillOpacity: 0.95
        }).addTo(calqueMarqueurs);

        pastille.bindTooltip(activite.titre, { direction: 'top', offset: [0, -6] });

        // Clic sur une pastille -> affiche le détail et fait défiler vers lui
        pastille.on('click', () => {
            afficherDetailActivite(activite, true);
            if (onSelectActivite) onSelectActivite(activite.id);
        });
    });

    derniersPointsBounds = activites.length > 0 ? L.latLngBounds(coordonneesCadrage) : null;
    centrerCarteSurResultats(activites.length);
}

// 3. Affiche un des bandeaux d'alerte (#alert-info, #alert-success, #alert-warning, #alert-error)
export function afficherAlerte(type, message) {
    const ids = ['alert-info', 'alert-success', 'alert-warning', 'alert-error'];
    ids.forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.classList.add('hidden');
    });

    const cible = document.getElementById(`alert-${type}`);
    if (cible) {
        cible.textContent = message;
        cible.classList.remove('hidden');
    }
}

// 4. Met à jour le nom de la ville, la région et le rayon dans l'en-tête et le fil d'Ariane
export function mettreAJourEnTete(nomVille, rayonKm, nomRegion) {
    const filRegion = document.getElementById('breadcrumb-region');
    const filAriane = document.getElementById('breadcrumb-city');
    const titreVille = document.getElementById('current-city-label');
    const titreRayon = document.getElementById('current-radius-label');

    if (filRegion && nomRegion) filRegion.textContent = nomRegion;
    if (filAriane) filAriane.textContent = nomVille;
    if (titreVille) titreVille.textContent = nomVille;
    if (titreRayon) titreRayon.textContent = `(${rayonKm} km)`;
}

// 5. Remplit et affiche la vue dédiée #activity-detail (masque la liste et la carte)
export function afficherDetailActivite(activite, doitScroller = true) {
    const panneauDetail = document.getElementById('activity-detail');
    const listeEl = document.getElementById('activities-list');
    const carteEl = document.getElementById('map');
    if (!panneauDetail || !activite) return;

    idDerniereCarteOuverte = activite.id;

    // Prépare le lien mailto: direct avec l'activité et un objet de signalement
    const lienSignalement = document.getElementById('detail-report-link');
    if (lienSignalement) {
        const sujet = `[Les Loupiots - Signalement] ${activite.titre}`;
        const corps = [
            'Bonjour,',
            '',
            'Je souhaite signaler cette activité sur Les Loupiots :',
            `- Activité : ${activite.titre}`,
            `- Organisateur : ${activite.organisateur || 'Non précisé'}`,
            `- Lieu : ${activite.adresse || 'Non précisé'}`,
            `- Lien : ${activite.lienReservation || window.location.href}`,
            '',
            'Motif du signalement :',
            '(Écrivez votre message ici)'
        ].join('\n');
        lienSignalement.href = `mailto:${EMAIL_SIGNALEMENT}?subject=${encodeURIComponent(sujet)}&body=${encodeURIComponent(corps)}`;
    }
    if (listeEl) listeEl.classList.add('hidden');
    if (carteEl) carteEl.classList.add('hidden');
    document.getElementById('activities-pagination')?.classList.add('hidden');
    document.querySelector('.categories-column')?.classList.add('hidden');
    document.querySelector('.alerts-zone')?.classList.add('hidden');
    document.querySelector('.results-header')?.classList.add('hidden');
    panneauDetail.classList.remove('hidden');

    const galerie = document.getElementById('detail-gallery');
    const badgeDistance = document.getElementById('detail-distance');
    const btnPrevPhoto = document.getElementById('detail-prev-photo');
    const btnNextPhoto = document.getElementById('detail-next-photo');

    const badgeCat = document.getElementById('detail-badge-category');
    const badgeStatut = document.getElementById('detail-badge-status');
    const titre = document.getElementById('detail-title');
    const lieu = document.getElementById('detail-location');
    const desc = document.getElementById('detail-description');
    const descToggle = document.getElementById('detail-desc-toggle');

    const pillDistance = document.getElementById('detail-pill-distance');
    const pillDate = document.getElementById('detail-pill-date');
    const pillPublic = document.getElementById('detail-pill-public');
    const pillAccess = document.getElementById('detail-pill-accessibility');
    const pillPrice = document.getElementById('detail-pill-price');
    const pillHoraires = document.getElementById('detail-pill-horaires');
    const pillMode = document.getElementById('detail-pill-mode');
    const pillTransport = document.getElementById('detail-pill-transport');
    const pillContact = document.getElementById('detail-pill-contact');
    const pillOrganizer = document.getElementById('detail-pill-organizer');
    const boutonReservation = document.getElementById('detail-booking-btn');
    const boutonItineraire = document.getElementById('detail-directions-btn');

    // Galerie photos : 1 photo centrée, 2 photos côte à côte, 3+ en bande scrollable horizontale
    const images = Array.isArray(activite.images) && activite.images.length > 0
        ? activite.images
        : (activite.image ? [activite.image] : []);

    if (galerie) {
        galerie.innerHTML = '';
        galerie.scrollLeft = 0;
        galerie.classList.remove('is-single', 'is-pair', 'is-strip');

        if (images.length <= 1) {
            galerie.classList.add('is-single');
            const img = document.createElement('img');
            img.id = 'detail-image';
            img.className = 'detail-photo';
            appliquerImageSecurisee(img, images[0] || '', activite.categorieCode, activite.titre);
            galerie.appendChild(img);
        } else {
            galerie.classList.add(images.length === 2 ? 'is-pair' : 'is-strip');
            images.forEach((url, idx) => {
                const img = document.createElement('img');
                if (idx === 0) img.id = 'detail-image';
                img.className = 'detail-photo';
                appliquerImageSecurisee(img, url, activite.categorieCode, `${activite.titre} (${idx + 1})`);
                galerie.appendChild(img);
            });
        }
    }

    const majFlechesGalerie = () => {
        const peutDefiler = Boolean(galerie && galerie.scrollWidth > galerie.clientWidth + 6);
        if (btnPrevPhoto) {
            btnPrevPhoto.classList.toggle('hidden', !peutDefiler);
            btnPrevPhoto.onclick = () => galerie && galerie.scrollBy({ left: -420, behavior: 'smooth' });
        }
        if (btnNextPhoto) {
            btnNextPhoto.classList.toggle('hidden', !peutDefiler);
            btnNextPhoto.onclick = () => galerie && galerie.scrollBy({ left: 420, behavior: 'smooth' });
        }
    };

    if (btnPrevPhoto) btnPrevPhoto.classList.add('hidden');
    if (btnNextPhoto) btnNextPhoto.classList.add('hidden');
    requestAnimationFrame(majFlechesGalerie);
    setTimeout(majFlechesGalerie, 180);

    if (badgeDistance) {
        if (activite.distanceLabel) {
            badgeDistance.textContent = activite.distanceLabel;
            badgeDistance.classList.remove('hidden');
        } else {
            badgeDistance.textContent = '';
            badgeDistance.classList.add('hidden');
        }
    }

    if (badgeCat) {
        badgeCat.textContent = activite.categorie;
        badgeCat.className = `ds-badge ${CLASSES_BADGES_CATEGORIES[activite.categorieCode] || 'badge-green'} detail-category-badge`;
    }
    if (badgeStatut) {
        if (activite.statutLabel) {
            badgeStatut.textContent = activite.statutLabel;
            badgeStatut.className = `ds-badge ds-badge--${activite.statutTone || 'success'} detail-status-badge`;
        } else {
            badgeStatut.className = 'ds-badge hidden';
        }
    }

    if (titre) titre.textContent = activite.titre;
    if (lieu) {
        const spanLieu = lieu.querySelector('span');
        if (spanLieu) {
            const texteAdresse = activite.adresse && activite.adresse !== activite.lieu
                ? `${activite.lieu} — ${activite.adresse}`
                : activite.lieu;
            spanLieu.textContent = texteAdresse;
        }
    }
    if (desc) remplirDescriptionAvecLiens(desc, activite.description);
    if (descToggle) descToggle.classList.add('hidden');

    const majPill = (el, valeur) => {
        if (!el) return;
        const span = el.querySelector('.detail-list-value') || el.querySelector('span');
        if (valeur) {
            if (span) span.textContent = valeur;
            el.classList.remove('hidden');
        } else {
            if (span) span.textContent = '';
            el.classList.add('hidden');
        }
    };

    majPill(pillDistance, activite.distanceLabel ? `${activite.distanceLabel} de votre recherche` : '');
    majPill(pillDate, activite.date);
    majPill(pillHoraires, activite.prochainHoraire);
    majPill(pillPublic, activite.publicLabel || 'Tout public');
    majPill(pillMode, activite.modePresence);
    majPill(pillAccess, activite.accessibleLabel);
    majPill(pillTransport, activite.transports);
    majPill(pillPrice, activite.gratuit ? 'Gratuit' : activite.tarif);
    majPill(pillOrganizer, activite.organisateur);

    if (pillContact) {
        const conteneurContact = pillContact.querySelector('.detail-list-value');
        if (conteneurContact) {
            conteneurContact.textContent = '';
            const aContact = Boolean(activite.telephone || activite.email);
            if (activite.telephone) {
                const lienTel = document.createElement('a');
                lienTel.href = `tel:${activite.telephone.replace(/\s+/g, '')}`;
                lienTel.className = 'ds-link';
                lienTel.textContent = activite.telephone;
                conteneurContact.appendChild(lienTel);
            }
            if (activite.telephone && activite.email) {
                conteneurContact.appendChild(document.createTextNode(' · '));
            }
            if (activite.email) {
                const lienMail = document.createElement('a');
                lienMail.href = `mailto:${activite.email}`;
                lienMail.className = 'ds-link';
                lienMail.textContent = activite.email;
                conteneurContact.appendChild(lienMail);
            }
            pillContact.classList.toggle('hidden', !aContact);
        }
    }

    if (boutonReservation) {
        if (activite.lienReservation) {
            boutonReservation.href = activite.lienReservation;
            boutonReservation.classList.remove('hidden');
        } else {
            boutonReservation.href = '#';
            boutonReservation.classList.add('hidden');
        }
    }

    if (boutonItineraire) {
        if (typeof activite.latitude === 'number' && typeof activite.longitude === 'number') {
            const latDep = dernierPointDepart.latitude;
            const lonDep = dernierPointDepart.longitude;
            boutonItineraire.href = `https://www.openstreetmap.org/directions?engine=fossgis_osrm_car&route=${latDep}%2C${lonDep}%3B${activite.latitude}%2C${activite.longitude}`;
            boutonItineraire.classList.remove('hidden');
        } else {
            boutonItineraire.href = '#';
            boutonItineraire.classList.add('hidden');
        }
    }

    if (typeof L !== 'undefined' && typeof activite.latitude === 'number' && typeof activite.longitude === 'number') {
        const conteneurMiniCarte = document.getElementById('detail-mini-map');
        if (conteneurMiniCarte) {
            if (!carteDetailLeaflet) {
                carteDetailLeaflet = L.map('detail-mini-map', {
                    zoomSnap: 0.25,
                    zoomDelta: 0.5
                }).setView([activite.latitude, activite.longitude], 14);
                L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
                    attribution: '&copy; OpenStreetMap',
                    maxZoom: 19
                }).addTo(carteDetailLeaflet);
                calqueDetailLeaflet = L.layerGroup().addTo(carteDetailLeaflet);
            }

            calqueDetailLeaflet.clearLayers();

            const latDep = dernierPointDepart.latitude;
            const lonDep = dernierPointDepart.longitude;

            // 1. Épingle de la ville / adresse saisie
            L.marker([latDep, lonDep], {
                icon: creerIconePosition(),
                zIndexOffset: 900
            })
                .bindTooltip('Position recherchée', { direction: 'top' })
                .addTo(calqueDetailLeaflet);

            // 2. Trait pointillé reliant la position recherchée à l'activité + étiquette de distance
            const ligneDistance = L.polyline(
                [[latDep, lonDep], [activite.latitude, activite.longitude]],
                {
                    color: '#EA580C',
                    weight: 3,
                    dashArray: '6, 8',
                    opacity: 0.9
                }
            ).addTo(calqueDetailLeaflet);

            if (activite.distanceLabel) {
                ligneDistance.bindTooltip(activite.distanceLabel, {
                    permanent: true,
                    direction: 'center',
                    className: 'detail-distance-line-label'
                });
            }

            // 3. Pastille colorée de l'activité (avec zone tactile élargie pour le responsive : clic -> remonte vers le titre)
            const couleur = COULEURS_CATEGORIES[activite.categorieCode] || '#EA580C';
            const remonterVersTitre = () => {
                const cibleTitre = document.getElementById('detail-title') || panneauDetail;
                const positionY = cibleTitre.getBoundingClientRect().top + window.scrollY - 90;
                window.scrollTo({ top: Math.max(0, positionY), behavior: 'smooth' });
            };

            L.circleMarker([activite.latitude, activite.longitude], {
                radius: 22,
                stroke: false,
                fillColor: couleur,
                fillOpacity: 0.01
            })
                .on('click', remonterVersTitre)
                .addTo(calqueDetailLeaflet);

            L.circleMarker([activite.latitude, activite.longitude], {
                radius: 10,
                color: '#FFFFFF',
                weight: 3,
                fillColor: couleur,
                fillOpacity: 1
            })
                .bindTooltip(activite.lieu || activite.titre, { direction: 'top', offset: [0, -8] })
                .on('click', remonterVersTitre)
                .addTo(calqueDetailLeaflet);

            const cadrageDetail = L.latLngBounds([
                [latDep, lonDep],
                [activite.latitude, activite.longitude]
            ]);
            const memesCoordonnees = Math.abs(latDep - activite.latitude) < 0.0001 && Math.abs(lonDep - activite.longitude) < 0.0001;

            const rafraichirMiniCarte = () => {
                if (carteDetailLeaflet) {
                    carteDetailLeaflet.invalidateSize(false);
                    const marge = window.innerWidth >= 1024 ? 36 : 26;
                    carteDetailLeaflet.fitBounds(cadrageDetail, {
                        padding: [marge, marge],
                        maxZoom: memesCoordonnees ? 15 : 17,
                        animate: false
                    });
                }
            };
            requestAnimationFrame(rafraichirMiniCarte);
            setTimeout(rafraichirMiniCarte, 120);
            setTimeout(rafraichirMiniCarte, 300);
        }
    }

    if (doitScroller) {
        panneauDetail.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
}

export function fermerDetailActivite() {
    const panneauDetail = document.getElementById('activity-detail');
    if (panneauDetail) panneauDetail.classList.add('hidden');
    document.querySelector('.categories-column')?.classList.remove('hidden');
    document.querySelector('.alerts-zone')?.classList.remove('hidden');
    document.querySelector('.results-header')?.classList.remove('hidden');
}

export function basculerVue(mode) {
    vueActive = mode === 'map' ? 'map' : 'list';
    const listeEl = document.getElementById('activities-list');
    const carteEl = document.getElementById('map');
    const btnListe = document.getElementById('view-btn-list');
    const btnCarte = document.getElementById('view-btn-map');

    fermerDetailActivite();

    const estCarte = vueActive === 'map';
    const paginationEl = document.getElementById('activities-pagination');
    if (listeEl) listeEl.classList.toggle('hidden', estCarte);
    if (carteEl) carteEl.classList.toggle('hidden', !estCarte);
    if (paginationEl) {
        const aDesPages = paginationEl.children.length > 0;
        paginationEl.classList.toggle('hidden', estCarte || !aDesPages);
    }

    if (btnListe) {
        btnListe.classList.toggle('active', !estCarte);
        btnListe.classList.toggle('is-active', !estCarte);
        btnListe.setAttribute('aria-pressed', String(!estCarte));
    }
    if (btnCarte) {
        btnCarte.classList.toggle('active', estCarte);
        btnCarte.classList.toggle('is-active', estCarte);
        btnCarte.setAttribute('aria-pressed', String(estCarte));
    }

    if (!estCarte && idDerniereCarteOuverte !== null) {
        const idCible = idDerniereCarteOuverte;
        requestAnimationFrame(() => {
            const carteCible = document.querySelector(`#activities-list .activity-card[data-activity-id="${CSS.escape(String(idCible))}"]`);
            if (carteCible) {
                carteCible.scrollIntoView({ behavior: 'auto', block: 'center' });
            }
        });
    }

    idDerniereCarteOuverte = null;
    document.querySelectorAll('#activities-list .activity-card.is-active').forEach((carte) => {
        carte.classList.remove('is-active');
    });

    if (estCarte && carteLeaflet) {
        centrerCarteSurResultats(dernierNombreActivites);
    }
}

export function retourVuePrecedente() {
    basculerVue(vueActive);
}

export function reinitialiserSelectionVue() {
    idDerniereCarteOuverte = null;
}

// 6. Affiche la grille des cartes d'activités dans #activities-list
export function afficherListeActivites(activites, idActif, onSelectActivite) {
    const conteneur = document.getElementById('activities-list');
    if (!conteneur) return;

    conteneur.innerHTML = '';

    activites.forEach((activite) => {
        const carte = document.createElement('article');
        carte.className = 'ds-card activity-card';
        if (activite.id === idActif) {
            carte.classList.add('is-active');
        }
        carte.dataset.activityId = activite.id;

        const media = document.createElement('div');
        media.className = 'card-media';

        const image = document.createElement('img');
        image.className = 'card-photo';
        appliquerImageSecurisee(image, activite.image, activite.categorieCode, activite.titre);

        const badge = document.createElement('span');
        badge.className = `ds-badge ${CLASSES_BADGES_CATEGORIES[activite.categorieCode] || 'badge-green'}`;
        badge.textContent = activite.categorie;

        media.appendChild(image);

        if (activite.distanceLabel) {
            const badgeDistance = document.createElement('span');
            badgeDistance.className = 'ds-badge card-distance-badge';
            badgeDistance.innerHTML = `${creerSvgPinPosition(15, 15, false)}<span>${activite.distanceLabel}</span>`;
            media.appendChild(badgeDistance);
        }

        const body = document.createElement('div');
        body.className = 'card-body';

        const badgesRow = document.createElement('div');
        badgesRow.className = 'card-badges-row';
        badgesRow.appendChild(badge);

        if (activite.statutLabel) {
            const badgeStatut = document.createElement('span');
            badgeStatut.className = `ds-badge ds-badge--${activite.statutTone || 'success'}`;
            badgeStatut.textContent = activite.statutLabel;
            badgesRow.appendChild(badgeStatut);
        }

        if (activite.gratuit || activite.tarif) {
            const badgeTarif = document.createElement('span');
            badgeTarif.className = activite.gratuit ? 'ds-badge ds-badge--success' : 'ds-badge';
            badgeTarif.textContent = activite.gratuit ? 'Gratuit' : activite.tarif;
            badgesRow.appendChild(badgeTarif);
        }

        const badgePublic = document.createElement('span');
        badgePublic.className = `ds-badge card-public-badge ${activite.publicCode === 'jeune' ? 'ds-badge--info badge-public-jeune' : 'badge-public-tout'}`;
        badgePublic.textContent = activite.publicLabel || 'Tout public';
        badgesRow.appendChild(badgePublic);

        if (activite.accessibleLabel) {
            const listeHandicaps = activite.accessibleLabel.split(',').map((s) => s.trim()).filter(Boolean);
            const badgeAccess = document.createElement('span');
            badgeAccess.className = 'ds-badge badge-accessibility card-accessibility-badge';
            badgeAccess.title = activite.accessibleLabel;
            badgeAccess.textContent = listeHandicaps.length > 1
                ? `♿ Accessible (${listeHandicaps.length})`
                : `♿ ${listeHandicaps[0]}`;
            badgesRow.appendChild(badgeAccess);
        }

        const titre = document.createElement('h3');
        titre.className = 'card-title';
        titre.textContent = activite.titre;

        const lieu = document.createElement('p');
        lieu.className = 'card-location';
        const svgNS = 'http://www.w3.org/2000/svg';
        const iconePin = document.createElementNS(svgNS, 'svg');
        iconePin.setAttribute('class', 'lucide');
        iconePin.setAttribute('width', '14');
        iconePin.setAttribute('height', '14');
        iconePin.setAttribute('viewBox', '0 0 24 24');
        iconePin.setAttribute('fill', 'none');
        iconePin.setAttribute('stroke', 'currentColor');
        iconePin.setAttribute('stroke-width', '1.75');
        iconePin.setAttribute('stroke-linecap', 'round');
        iconePin.setAttribute('stroke-linejoin', 'round');
        iconePin.setAttribute('aria-hidden', 'true');
        iconePin.innerHTML = '<polygon points="1 6 1 22 8 18 16 22 23 18 23 2 16 6 8 2 1 6"></polygon><line x1="8" y1="2" x2="8" y2="18"></line><line x1="16" y1="6" x2="16" y2="22"></line>';
        const texteLieu = document.createElement('span');
        const adresseCarte = activite.codePostalVille || activite.ville || activite.lieu;
        texteLieu.textContent = adresseCarte;
        lieu.title = adresseCarte;
        lieu.appendChild(iconePin);
        lieu.appendChild(texteLieu);

        const bouton = document.createElement('button');
        bouton.type = 'button';
        bouton.className = 'card-cta';
        bouton.textContent = "Voir l'activité →";

        body.appendChild(badgesRow);
        body.appendChild(titre);
        body.appendChild(lieu);

        if (activite.date) {
            const dateBox = document.createElement('div');
            dateBox.className = 'card-date-box';

            const iconeCal = document.createElementNS(svgNS, 'svg');
            iconeCal.setAttribute('width', '22');
            iconeCal.setAttribute('height', '22');
            iconeCal.setAttribute('viewBox', '0 0 24 24');
            iconeCal.setAttribute('fill', 'none');
            iconeCal.setAttribute('stroke', 'currentColor');
            iconeCal.setAttribute('stroke-width', '1.9');
            iconeCal.setAttribute('stroke-linecap', 'round');
            iconeCal.setAttribute('stroke-linejoin', 'round');
            iconeCal.setAttribute('aria-hidden', 'true');
            iconeCal.innerHTML = '<rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line>';

            const separateur = document.createElement('span');
            separateur.className = 'card-date-divider';
            separateur.setAttribute('aria-hidden', 'true');

            const dateTexteWrap = document.createElement('div');
            dateTexteWrap.className = 'card-date-text';

            const partiesDate = activite.date.split(/\s+-\s+|\s+au\s+/i);
            if (partiesDate.length === 2) {
                const ligne1 = document.createElement('span');
                ligne1.className = 'card-date-start';
                ligne1.textContent = /^du\b/i.test(partiesDate[0].trim())
                    ? partiesDate[0].trim()
                    : `Du ${partiesDate[0].trim()}`;

                const finBrute = partiesDate[1].trim();
                const indexVirgule = finBrute.indexOf(',');
                const texteFin = indexVirgule !== -1 ? finBrute.slice(0, indexVirgule).trim() : finBrute;
                const textePrecision = indexVirgule !== -1 ? finBrute.slice(indexVirgule + 1).trim() : '';

                const ligne2 = document.createElement('span');
                ligne2.className = 'card-date-end';
                ligne2.textContent = `au ${texteFin}`;

                dateTexteWrap.appendChild(ligne1);
                dateTexteWrap.appendChild(ligne2);

                if (textePrecision) {
                    const ligne3 = document.createElement('span');
                    ligne3.className = 'card-date-extra';
                    ligne3.textContent = textePrecision.charAt(0).toUpperCase() + textePrecision.slice(1);
                    dateTexteWrap.appendChild(ligne3);
                }
            } else {
                const ligneUnique = document.createElement('span');
                ligneUnique.className = 'card-date-end';
                ligneUnique.textContent = activite.date;
                dateTexteWrap.appendChild(ligneUnique);
            }

            dateBox.appendChild(iconeCal);
            dateBox.appendChild(separateur);
            dateBox.appendChild(dateTexteWrap);
            body.appendChild(dateBox);
        }

        body.appendChild(bouton);

        carte.appendChild(media);
        carte.appendChild(body);

        carte.addEventListener('click', () => {
            afficherDetailActivite(activite, true);
            if (onSelectActivite) onSelectActivite(activite.id);
        });

        conteneur.appendChild(carte);
    });
}

const TRANCHES_AGE = [
    { code: '0-3', label: 'Tout-petits (dès 0 - 2 ans)', min: 0, max: 2 },
    { code: '3-6', label: 'Maternelle (dès 3 - 5 ans)', min: 3, max: 5 },
    { code: '6-12', label: 'Enfants (dès 6 - 11 ans)', min: 6, max: 11 },
    { code: '12-18', label: 'Ados (dès 12 ans)', min: 12, max: 15 },
    { code: 'jeune', label: 'Jeune public (âge non précisé)' },
    { code: 'tout', label: 'Tout public / Famille' }
];

export function correspondTrancheAge(activite, trancheCode) {
    if (!trancheCode) return true;
    if (trancheCode === 'tout') return activite.publicCode === 'tout-public';
    if (trancheCode === 'jeune') {
        return activite.publicCode === 'jeune' && activite.ageMin === null && activite.ageMax === null;
    }

    const tranche = TRANCHES_AGE.find((t) => t.code === trancheCode);
    if (!tranche) return true;

    const { ageMin, ageMax } = activite;
    if (ageMin === null && ageMax === null) return false;

    const minAct = ageMin !== null ? ageMin : 0;
    return minAct >= tranche.min && minAct <= tranche.max;
}

export function afficherPagination(totalElements, pageActuelle, parPage, onChangePage) {
    const conteneur = document.getElementById('activities-pagination');
    if (!conteneur) return;

    conteneur.innerHTML = '';
    const totalPages = Math.ceil(totalElements / parPage);
    if (totalPages <= 1) {
        conteneur.classList.add('hidden');
        return;
    }

    const creerBouton = (label, pageCible, estDesactive = false, estActif = false, ariaLabel = '') => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `pagination-btn${estActif ? ' is-active' : ''}`;
        btn.textContent = label;
        btn.disabled = estDesactive;
        if (ariaLabel) btn.setAttribute('aria-label', ariaLabel);
        if (estActif) btn.setAttribute('aria-current', 'page');
        btn.addEventListener('click', () => {
            if (!estDesactive && pageCible !== pageActuelle) {
                onChangePage(pageCible);
            }
        });
        return btn;
    };

    const maxBoutonsVisibles = window.innerWidth >= 1024 ? 4 : 3;
    const demiFenetre = Math.floor(maxBoutonsVisibles / 2);
    let debut = Math.max(1, pageActuelle - demiFenetre);
    let fin = Math.min(totalPages, debut + maxBoutonsVisibles - 1);
    if (fin - debut + 1 < maxBoutonsVisibles) {
        debut = Math.max(1, fin - maxBoutonsVisibles + 1);
    }

    conteneur.appendChild(creerBouton('←', pageActuelle - 1, pageActuelle <= 1, false, 'Page précédente'));

    for (let p = debut; p <= fin; p += 1) {
        conteneur.appendChild(creerBouton(String(p), p, false, p === pageActuelle, `Page ${p}`));
    }

    conteneur.appendChild(creerBouton('→', pageActuelle + 1, pageActuelle >= totalPages, false, 'Page suivante'));

    const infoPage = document.createElement('span');
    infoPage.className = 'pagination-info';
    infoPage.textContent = `Page ${pageActuelle} sur ${totalPages}`;
    conteneur.appendChild(infoPage);

    const detailOuvert = !document.getElementById('activity-detail')?.classList.contains('hidden');
    conteneur.classList.toggle('hidden', vueActive === 'map' || detailOuvert);
}

// 7. Remplit dynamiquement <select id="public-select"> par grandes tranches d'âge
export function mettreAJourOptionsPublic(activites, publicActif = '') {
    const selectPublic = document.getElementById('public-select');
    if (!selectPublic) return;

    selectPublic.innerHTML = '';

    const optionDefaut = document.createElement('option');
    optionDefaut.value = '';
    optionDefaut.textContent = 'Tous les publics (tous âges)';
    selectPublic.appendChild(optionDefaut);

    let valeurTrouvee = false;
    TRANCHES_AGE.forEach((tranche) => {
        const existe = activites.some((act) => correspondTrancheAge(act, tranche.code));
        if (existe) {
            const option = document.createElement('option');
            option.value = tranche.code;
            option.textContent = tranche.label;
            selectPublic.appendChild(option);
            if (tranche.code === publicActif) valeurTrouvee = true;
        }
    });

    selectPublic.value = valeurTrouvee ? publicActif : '';
}

// 8. Met à jour les catégories (#category-select et .category-pill) dans le même ordre exact
export function mettreAJourCategories(activites, categorieActive = '') {
    const ordreCategories = ['parcs', 'culture', 'sport', 'ateliers', 'evenements'];
    const selectCategorie = document.getElementById('category-select');
    const boutonsCategorie = document.querySelectorAll('.category-pill');

    const categoriesPresentes = new Map();
    activites.forEach((act) => {
        if (act.categorieCode && act.categorie && !categoriesPresentes.has(act.categorieCode)) {
            categoriesPresentes.set(act.categorieCode, act.categorie);
        }
    });

    let valeurConservee = '';
    if (categorieActive && categoriesPresentes.has(categorieActive)) {
        valeurConservee = categorieActive;
    }

    if (selectCategorie) {
        selectCategorie.innerHTML = '';

        const optionToutes = document.createElement('option');
        optionToutes.value = '';
        optionToutes.textContent = 'Toutes les activités';
        selectCategorie.appendChild(optionToutes);

        ordreCategories.forEach((code) => {
            if (categoriesPresentes.has(code)) {
                const option = document.createElement('option');
                option.value = code;
                option.textContent = categoriesPresentes.get(code);
                selectCategorie.appendChild(option);
            }
        });

        selectCategorie.value = valeurConservee;
    }

    boutonsCategorie.forEach((btn) => {
        const code = btn.dataset.category || '';
        if (code === '') {
            btn.classList.remove('hidden');
            btn.classList.toggle('is-active', valeurConservee === '');
            return;
        }
        const estPresente = categoriesPresentes.has(code);
        btn.classList.toggle('hidden', !estPresente);
        btn.classList.toggle('is-active', code === valeurConservee);
    });
}
