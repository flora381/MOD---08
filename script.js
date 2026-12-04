// script.js (orchestrateur à la racine)
// Relie les événements de la page aux appels réseau (js/api.js) et à l'affichage (js/ui.js).

import { geocoderAdresse, geocoderInverse, rechercherActivites, suggererAdresses } from './js/api.js';
import {
    initialiserCarte,
    mettreAJourCarte,
    afficherAlerte,
    mettreAJourEnTete,
    afficherDetailActivite,
    fermerDetailActivite,
    basculerVue,
    retourVuePrecedente,
    reinitialiserSelectionVue,
    afficherListeActivites,
    afficherPagination,
    mettreAJourOptionsPublic,
    correspondTrancheAge,
    mettreAJourCategories
} from './js/ui.js';

const formulaire = document.getElementById('search-form');
const champRecherche = document.getElementById('search-input');
const listeSuggestions = document.getElementById('address-suggestions');
const champRayon = document.getElementById('radius-select');
const selectCategorie = document.getElementById('category-select');
const boutonRechercher = document.getElementById('search-btn');
const boutonGeoloc = document.getElementById('geoloc-btn');
const selectPrix = document.getElementById('price-select');
const caseAccessible = document.getElementById('filter-accessible');
const selectPublic = document.getElementById('public-select');
const boutonsCategorie = document.querySelectorAll('.category-pill');
const btnVueListe = document.getElementById('view-btn-list');
const btnVueCarte = document.getElementById('view-btn-map');
const btnFermerDetail = document.getElementById('detail-close-btn');
const lienFilAccueil = document.getElementById('breadcrumb-home');
const lienFilVille = document.getElementById('breadcrumb-city');
const panneauDetail = document.getElementById('activity-detail');

let activitesCompletes = [];
let dernierLieu = { nom: 'Paris', latitude: 48.8566, longitude: 2.3522 };
let idActiviteSelectionnee = null;
let pageActuelle = 1;

function obtenirParPage() {
    if (window.innerWidth >= 1024) return 48;
    if (window.innerWidth >= 640) return 16;
    return 15;
}

function appliquerFiltresEnTempsReel(reinitialiserPage = true) {
    if (reinitialiserPage) pageActuelle = 1;
    const rayonKm = Number(champRayon ? champRayon.value : 10);
    const categorieChoisie = selectCategorie ? selectCategorie.value : '';
    const publicChoisi = selectPublic ? selectPublic.value : '';
    const prixChoisi = selectPrix ? selectPrix.value : '';

    let resultat = [...activitesCompletes];

    if (prixChoisi === 'free') {
        resultat = resultat.filter((act) => act.gratuit);
    } else if (prixChoisi === 'max-10') {
        resultat = resultat.filter((act) => act.gratuit || (typeof act.prixMin === 'number' && act.prixMin < 10));
    } else if (prixChoisi === 'max-20') {
        resultat = resultat.filter((act) => act.gratuit || (typeof act.prixMin === 'number' && act.prixMin < 20));
    } else if (prixChoisi === 'max-30') {
        resultat = resultat.filter((act) => act.gratuit || (typeof act.prixMin === 'number' && act.prixMin < 30));
    } else if (prixChoisi === 'paid') {
        resultat = resultat.filter((act) => !act.gratuit && typeof act.prixMin === 'number' && act.prixMin > 0);
    }

    if (caseAccessible && caseAccessible.checked) {
        resultat = resultat.filter((act) => act.accessible);
    }

    if (publicChoisi) {
        resultat = resultat.filter((act) => correspondTrancheAge(act, publicChoisi));
    }

    if (categorieChoisie && categorieChoisie !== 'incontournables') {
        resultat = resultat.filter((act) => act.categorieCode === categorieChoisie);
    }

    if (resultat.length === 0) {
        afficherAlerte('warning', `Aucune activité ne correspond à ces filtres autour de ${dernierLieu.nom}.`);
        afficherListeActivites([], null, null);
        afficherPagination(0, 1, obtenirParPage(), null);
        mettreAJourCarte(dernierLieu.latitude, dernierLieu.longitude, rayonKm, [], null);
        idActiviteSelectionnee = null;
        reinitialiserSelectionVue();
        retourVuePrecedente();
        return;
    }

    const selectionExiste = idActiviteSelectionnee !== null && resultat.some((act) => act.id === idActiviteSelectionnee);
    if (selectionExiste && panneauDetail && !panneauDetail.classList.contains('hidden')) {
        const activiteActive = resultat.find((act) => act.id === idActiviteSelectionnee);
        afficherDetailActivite(activiteActive, false);
    } else {
        idActiviteSelectionnee = null;
        reinitialiserSelectionVue();
        retourVuePrecedente();
    }

    const rafraichirSelection = (nouvelId) => {
        idActiviteSelectionnee = nouvelId;
        document.querySelectorAll('#activities-list .activity-card').forEach((carte) => {
            carte.classList.toggle('is-active', carte.dataset.activityId === String(nouvelId));
        });
    };

    const parPage = obtenirParPage();
    const totalPages = Math.max(1, Math.ceil(resultat.length / parPage));
    if (pageActuelle > totalPages) pageActuelle = totalPages;
    const debut = (pageActuelle - 1) * parPage;
    const resultatPage = resultat.slice(debut, debut + parPage);

    afficherListeActivites(resultatPage, idActiviteSelectionnee, rafraichirSelection);
    afficherPagination(resultat.length, pageActuelle, parPage, (nouvellePage) => {
        pageActuelle = nouvellePage;
        appliquerFiltresEnTempsReel(false);
        document.querySelector('.results-header-block')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    mettreAJourCarte(dernierLieu.latitude, dernierLieu.longitude, rayonKm, resultat, rafraichirSelection);
    afficherAlerte('success', `${resultat.length} sorties familiales trouvées autour de ${dernierLieu.nom}.`);
}

function scrollerVersResultats() {
    const cible = document.querySelector('.categories-column') || document.querySelector('.workspace-grid');
    if (!cible) return;
    const hauteurHeader = document.querySelector('.app-header')?.offsetHeight || 96;
    const y = cible.getBoundingClientRect().top + window.scrollY - hauteurHeader - 16;
    window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
}

async function lancerRecherche(villeSaisie, rayonKm, doitScroller = false) {
    if (!villeSaisie) return;
    if (boutonRechercher) boutonRechercher.disabled = true;
    afficherAlerte('info', `Recherche des sorties autour de ${villeSaisie}...`);

    try {
        const lieu = await geocoderAdresse(villeSaisie);
        dernierLieu = lieu;
        const activites = await rechercherActivites(lieu.latitude, lieu.longitude, rayonKm);

        const categorieActuelle = selectCategorie ? selectCategorie.value : '';
        const publicActuel = selectPublic ? selectPublic.value : '';

        activitesCompletes = activites;
        idActiviteSelectionnee = null;
        mettreAJourOptionsPublic(activitesCompletes, publicActuel);
        mettreAJourCategories(activitesCompletes, categorieActuelle);
        mettreAJourEnTete(lieu.nom, rayonKm, lieu.region);
        appliquerFiltresEnTempsReel();
        if (doitScroller) scrollerVersResultats();
    } catch (erreur) {
        console.error('Erreur lors de la recherche :', erreur);
        afficherAlerte('error', erreur.message || 'Impossible de charger les activités pour le moment.');
    } finally {
        if (boutonRechercher) boutonRechercher.disabled = false;
    }
}

// Autocomplétion d'adresses (<datalist>)
if (champRecherche && listeSuggestions) {
    champRecherche.addEventListener('input', async () => {
        const texte = champRecherche.value.trim();
        if (texte.length < 3) {
            listeSuggestions.innerHTML = '';
            return;
        }
        try {
            const suggestions = await suggererAdresses(texte);
            listeSuggestions.innerHTML = '';
            suggestions.forEach((label) => {
                const option = document.createElement('option');
                option.value = label;
                listeSuggestions.appendChild(option);
            });
        } catch (erreur) {
            console.error('Erreur suggestions :', erreur);
        }
    });
}

// Soumission du formulaire (#search-form)
if (formulaire) {
    formulaire.addEventListener('submit', (event) => {
        event.preventDefault();
        const ville = champRecherche ? champRecherche.value.trim() : 'Paris';
        const rayon = Number(champRayon ? champRayon.value : 10);
        lancerRecherche(ville, rayon, true);
    });
}

// Changement de rayon (#radius-select)
if (champRayon) {
    champRayon.addEventListener('change', () => {
        const ville = champRecherche && champRecherche.value.trim() ? champRecherche.value.trim() : dernierLieu.nom;
        lancerRecherche(ville, Number(champRayon.value), true);
    });
}

// Géolocalisation (#geoloc-btn)
if (boutonGeoloc) {
    boutonGeoloc.addEventListener('click', () => {
        if (!navigator.geolocation) {
            afficherAlerte('warning', 'La géolocalisation n’est pas prise en charge par votre navigateur.');
            document.getElementById('alert-warning')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            return;
        }

        boutonGeoloc.disabled = true;
        if (champRecherche) champRecherche.placeholder = 'Localisation en cours...';
        afficherAlerte('info', 'Localisation en cours...');

        navigator.geolocation.getCurrentPosition(
            async (position) => {
                try {
                    const { latitude, longitude } = position.coords;
                    const rayon = Number(champRayon ? champRayon.value : 10);
                    const infoPosition = await geocoderInverse(latitude, longitude);

                    dernierLieu = { nom: infoPosition.nom, region: infoPosition.region, latitude, longitude };
                    if (champRecherche) {
                        champRecherche.value = infoPosition.nom;
                        champRecherche.placeholder = 'Ma ville ou mon adresse';
                    }

                    const activites = await rechercherActivites(latitude, longitude, rayon);
                    activitesCompletes = activites;
                    idActiviteSelectionnee = activites.length > 0 ? activites[0].id : null;
                    const categorieActuelle = selectCategorie ? selectCategorie.value : '';
                    const publicActuel = selectPublic ? selectPublic.value : '';
                    mettreAJourOptionsPublic(activitesCompletes, publicActuel);
                    mettreAJourCategories(activitesCompletes, categorieActuelle);
                    mettreAJourEnTete(infoPosition.nom, rayon, infoPosition.region);
                    appliquerFiltresEnTempsReel();
                    scrollerVersResultats();
                } catch (erreur) {
                    afficherAlerte('error', 'Impossible de récupérer les activités autour de votre position.');
                    document.getElementById('alert-error')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                } finally {
                    boutonGeoloc.disabled = false;
                }
            },
            (err) => {
                boutonGeoloc.disabled = false;
                if (champRecherche) champRecherche.placeholder = 'Ma ville ou mon adresse';
                const message = err && err.code === 1
                    ? 'Accès à la géolocalisation refusé dans le navigateur. Autorisez la position ou saisissez votre ville.'
                    : 'Position GPS indisponible pour le moment sur cet appareil. Saisissez votre ville manuellement.';
                afficherAlerte('warning', message);
                document.getElementById('alert-warning')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            },
            { enableHighAccuracy: false, timeout: 8000, maximumAge: 60000 }
        );
    });
}

// Filtres rapides : prix + accessible PMR + public
if (selectPrix) selectPrix.addEventListener('change', () => appliquerFiltresEnTempsReel(true));
if (caseAccessible) caseAccessible.addEventListener('change', appliquerFiltresEnTempsReel);
if (selectPublic) selectPublic.addEventListener('change', appliquerFiltresEnTempsReel);

// Synchronisation catégories (#category-select et .category-pill)
function selectionnerCategorie(code) {
    if (selectCategorie) selectCategorie.value = code;
    boutonsCategorie.forEach((btn) => {
        btn.classList.toggle('is-active', btn.dataset.category === code);
    });
    appliquerFiltresEnTempsReel(true);
}

if (selectCategorie) {
    selectCategorie.addEventListener('change', () => selectionnerCategorie(selectCategorie.value));
}

boutonsCategorie.forEach((btn) => {
    btn.addEventListener('click', () => {
        const code = btn.dataset.category || '';
        const nouveauCode = selectCategorie && selectCategorie.value === code ? '' : code;
        selectionnerCategorie(nouveauCode);
    });
});

// Bascule Liste / Carte et bouton Retour de la fiche détail
if (btnVueListe) {
    btnVueListe.addEventListener('click', () => {
        idActiviteSelectionnee = null;
        basculerVue('list');
    });
}
if (btnVueCarte) {
    btnVueCarte.addEventListener('click', () => {
        idActiviteSelectionnee = null;
        basculerVue('map');
    });
}
if (btnFermerDetail) {
    btnFermerDetail.addEventListener('click', () => {
        idActiviteSelectionnee = null;
        retourVuePrecedente();
    });
}

[lienFilAccueil, lienFilVille].forEach((lien) => {
    if (!lien) return;
    lien.addEventListener('click', (e) => {
        if (panneauDetail && !panneauDetail.classList.contains('hidden')) {
            e.preventDefault();
            idActiviteSelectionnee = null;
            retourVuePrecedente();
        }
    });
});

let dernierParPage = obtenirParPage();
let timerResize = null;
window.addEventListener('resize', () => {
    clearTimeout(timerResize);
    timerResize = setTimeout(() => {
        const nouveauParPage = obtenirParPage();
        if (nouveauParPage !== dernierParPage && activitesCompletes.length > 0) {
            dernierParPage = nouveauParPage;
            appliquerFiltresEnTempsReel(false);
        }
    }, 150);
});

// Démarrage par défaut sur Paris
document.addEventListener('DOMContentLoaded', () => {
    initialiserCarte(48.8566, 2.3522);
    const villeInitiale = champRecherche && champRecherche.value.trim() ? champRecherche.value.trim() : 'Paris';
    const rayonInitial = Number(champRayon ? champRayon.value : 10);
    lancerRecherche(villeInitiale, rayonInitial);
});