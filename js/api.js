// js/api.js (réseau uniquement)
// Discute avec les APIs externes (Géoplateforme et OpenAgenda) via window.axios.

// ============================================================================
// PARTIE 1 : FONCTIONS UTILITAIRES (nettoyage, tarif, distance, adresse, etc.)
// ============================================================================

// Mémo : Garde les retours à la ligne avec .replace, lit le HTML en mémoire avec DOMParser,
// puis récupère uniquement le texte pur avec doc.body.textContent pour l'afficher en sécurité sans innerHTML.
function nettoyerTexteHtml(texte) {
    if (!texte) return '';
    const prepare = texte.replace(/<br\s*\/?>|<\/p>|<\/li>/gi, '\n');
    const doc = new DOMParser().parseFromString(prepare, 'text/html');
    return (doc.body.textContent || '').trim();
}

// Mémo : Nettoie les conditions tarifaires, repère si c'est gratuit,
// sinon extrait les montants en euros pour afficher le tarif et garder prixMin pour le filtre budget.
function formaterTarif(conditions) {
    if (!conditions || typeof conditions !== 'string') {
        return { gratuit: false, tarif: '', prixMin: null };
    }
    const texte = nettoyerTexteHtml(conditions).toLowerCase();
    if (texte.includes('gratuit') || texte.includes('entrée libre') || texte.includes('entree libre')) {
        return { gratuit: true, tarif: 'Gratuit', prixMin: 0 };
    }

    const prix = texte.match(/\d+(?:[.,]\d{1,2})?\s*(?:€|euros?)/gi);
    if (!prix) return { gratuit: false, tarif: '', prixMin: null };

    const nombres = prix.map((p) => parseFloat(p.replace(',', '.')));
    const prixMin = Math.min(...nombres);
    const prixMax = Math.max(...nombres);
    const tarif = prixMin === prixMax ? `${prixMin} €` : `${prixMin} € - ${prixMax} €`;

    return { gratuit: false, tarif: tarif.replace(/\./g, ','), prixMin };
}

// Mémo : Calcule la distance en km à vol d'oiseau entre le parent et l'activité (formule de Haversine) pour pouvoir trier les résultats.
function calculerDistanceKm(lat1, lon1, lat2, lon2) {
    const rayonTerreKm = 6371;
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLon = ((lon2 - lon1) * Math.PI) / 180;
    const a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos((lat1 * Math.PI) / 180) *
        Math.cos((lat2 * Math.PI) / 180) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return rayonTerreKm * c;
}

// Mémo : Arrondit la distance calculée en km avec une virgule française pour l'afficher proprement sur les badges.
function formaterDistance(km) {
    if (km < 1) return `${Math.max(1, Math.round(km * 10) / 10).toString().replace('.', ',')} km`;
    if (km < 10) return `${km.toFixed(1).replace('.', ',')} km`;
    return `${Math.round(km)} km`;
}

// Mémo : Sert de secours si l'API n'a pas rempli la ville : récupère le nom de la ville juste après le code postal à 5 chiffres.
function extraireVilleDepuisAdresse(adresse) {
    if (!adresse || typeof adresse !== 'string') return '';
    const matchCpVille = adresse.match(/\b\d{5}\s+([^,\n]+)/);
    if (matchCpVille && matchCpVille[1]) return matchCpVille[1].trim();
    return '';
}

// Mémo : Repère les codes postaux de Paris, Lyon et Marseille pour préciser l'arrondissement (ex : Paris 18e), sinon garde le nom de la ville.
function formaterVilleAvecArrondissement(item) {
    const villeBase = (item.location_city || '').trim() || extraireVilleDepuisAdresse(item.location_address);
    const cpSource = `${item.location_postalcode || ''} ${item.location_address || ''}`;
    const matchCpArr = cpSource.match(/\b(75|69|13)0(0[1-9]|1[0-9]|20)\b/);

    if (matchCpArr) {
        const dep = matchCpArr[1];
        const num = Number(matchCpArr[2]);
        const suffixe = num === 1 ? '1er' : `${num}e`;
        const villeNom = villeBase || (dep === '75' ? 'Paris' : dep === '69' ? 'Lyon' : 'Marseille');
        if (!new RegExp(`\\b${num}(?:er|e|ème)\\b`, 'i').test(villeNom)) {
            return `${villeNom} ${suffixe}`;
        }
        return villeNom;
    }

    const district = (item.location_district || '').trim();
    const matchDistrict = district.match(/(\d{1,2})\s*(?:er|e|ème)?\s*arrondissement/i);
    if (matchDistrict) {
        const num = Number(matchDistrict[1]);
        const suffixe = num === 1 ? '1er' : `${num}e`;
        if (villeBase && !new RegExp(`\\b${num}(?:er|e|ème)\\b`, 'i').test(villeBase)) {
            return `${villeBase} ${suffixe}`;
        }
        return district;
    }

    return villeBase || item.location_department || item.location_name || 'Lieu précisé sur la carte';
}

// Mémo : Prépare l'adresse courte "Code postal + Ville" (ex : 75018 Paris) pour aérer les cartes de la liste.
function formaterCodePostalVille(item) {
    const cpBrut = (item.location_postalcode || '').trim();
    const matchCpAdresse = (item.location_address || '').match(/\b\d{5}\b/);
    const cp = cpBrut || (matchCpAdresse ? matchCpAdresse[0] : '');
    const ville = (item.location_city || '').trim() || extraireVilleDepuisAdresse(item.location_address);
    const resultat = [cp, ville].filter(Boolean).join(' ');
    return resultat || formaterVilleAvecArrondissement(item);
}

// Mémo : Reconstruit l'adresse complète (rue, code postal, ville) sans doublon pour la fiche détail.
function formaterAdresseComplete(item) {
    const adresse = (item.location_address || '').trim();
    const cp = (item.location_postalcode || '').trim();
    const ville = (item.location_city || '').trim();

    if (!adresse) {
        return [cp, ville].filter(Boolean).join(' ');
    }

    const parties = [adresse];
    if (cp && !adresse.includes(cp)) {
        parties.push(ville && !adresse.toLowerCase().includes(ville.toLowerCase()) ? `${cp} ${ville}` : cp);
    } else if (ville && !adresse.toLowerCase().includes(ville.toLowerCase())) {
        parties.push(ville);
    }
    return parties.join(', ');
}

// Mémo : Vérifie par sécurité qu'un lien de réservation commence bien par http:// ou https:// avant de l'afficher.
function verifierLienHttp(url) {
    if (!url || typeof url !== 'string') return '';
    const propre = url.trim();
    return /^https?:\/\//i.test(propre) ? propre : '';
}

// Mémo : Transforme un texte JSON de l'API (status, timings, registration) en objet JS utilisable, sans planter si le format est invalide.
function parserJsonSure(valeur) {
    if (!valeur) return null;
    if (typeof valeur !== 'string') return valeur;
    try {
        return JSON.parse(valeur);
    } catch (_e) {
        return null;
    }
}

// Mémo : Lit le statut OpenAgenda (Programmé, Complet, Reporté, Annulé) et choisit la couleur du badge associée.
function extraireStatut(item) {
    const obj = parserJsonSure(item.status);
    const label = obj?.label?.fr ? String(obj.label.fr).trim() : '';
    const id = Number(obj?.id || 1);
    if (!label) return { label: 'Programmé', tone: 'neutral' };
    if (id === 6 || /annul/i.test(label)) return { label, tone: 'danger' };
    if (id === 5 || id === 4 || id === 2 || /complet|report|reprogramm/i.test(label)) {
        return { label, tone: 'warning' };
    }
    if (id === 3 || /en ligne/i.test(label)) return { label, tone: 'info' };
    return { label, tone: 'neutral' };
}

// Mémo : Récupère le format de l'activité (Sur place, En ligne ou Mixte) depuis le champ attendancemode de l'API.
function extraireModePresence(item) {
    const obj = parserJsonSure(item.attendancemode);
    return obj?.label?.fr ? String(obj.label.fr).trim() : '';
}

// Mémo : Cherche la prochaine séance non passée dans timings et la met en forme en français (ex : Samedi 6 décembre · 14h00 - 16h00).
function extraireProchainHoraire(item) {
    const liste = parserJsonSure(item.timings);
    if (!Array.isArray(liste) || liste.length === 0) return '';

    const maintenant = Date.now();
    const aVenir = liste
        .filter((t) => t && t.begin && new Date(t.end || t.begin).getTime() >= maintenant)
        .sort((a, b) => new Date(a.begin).getTime() - new Date(b.begin).getTime());

    const cible = aVenir[0];
    if (!cible) return '';

    const debut = new Date(cible.begin);
    const fin = cible.end ? new Date(cible.end) : null;
    const fmtDate = new Intl.DateTimeFormat('fr-FR', {
        weekday: 'long',
        day: 'numeric',
        month: 'long'
    });
    const fmtHeure = new Intl.DateTimeFormat('fr-FR', {
        hour: '2-digit',
        minute: '2-digit'
    });

    const dateStr = fmtDate.format(debut);
    const dateCap = dateStr.charAt(0).toUpperCase() + dateStr.slice(1);
    const hDebut = fmtHeure.format(debut).replace(':', 'h');
    const hFin = fin ? fmtHeure.format(fin).replace(':', 'h') : '';
    return hFin ? `${dateCap} · ${hDebut} - ${hFin}` : `${dateCap} · ${hDebut}`;
}

// Mémo : Récupère le numéro de téléphone et l'e-mail de contact de l'activité (dans location_phone et registration) sans doublon.
function extraireContacts(item) {
    const telephones = [];
    const emails = [];

    if (typeof item.location_phone === 'string' && item.location_phone.trim()) {
        telephones.push(item.location_phone.trim());
    }

    const reg = parserJsonSure(item.registration);
    if (Array.isArray(reg)) {
        reg.forEach((el) => {
            if (!el || !el.value) return;
            const val = String(el.value).trim();
            if (el.type === 'phone' && val) telephones.push(val);
            if (el.type === 'email' && val) emails.push(val);
        });
    }

    return {
        telephone: [...new Set(telephones)][0] || '',
        email: [...new Set(emails)][0] || ''
    };
}

// Mémo : Trouve le meilleur lien externe sécurisé (http/https) pour le bouton Réserver sur le site.
function extraireLienReservation(item) {
    if (item.registration) {
        try {
            const liste = typeof item.registration === 'string' ? JSON.parse(item.registration) : item.registration;
            if (Array.isArray(liste)) {
                const entreeLien = liste.find((el) => el && el.type === 'link' && verifierLienHttp(el.value));
                if (entreeLien) return verifierLienHttp(entreeLien.value);
            }
        } catch (_e) {
            // Ignore JSON mal formé dans registration
        }
    }
    return verifierLienHttp(item.location_website)
        || verifierLienHttp(item.onlineaccesslink)
        || verifierLienHttp(item.canonicalurl);
}

const CODES_ACCESSIBILITE = {
    mi: 'Handicap moteur',
    vi: 'Handicap visuel',
    hi: 'Handicap auditif',
    pi: 'Handicap psychique',
    ii: 'Handicap intellectuel'
};

// Mémo : Traduit les codes d'accessibilité de l'API (mi, vi, hi, pi, ii) en texte français lisible sans doublon.
function formaterAccessibilite(item) {
    let libelles = [];

    if (Array.isArray(item.accessibility_label_fr) && item.accessibility_label_fr.length > 0) {
        libelles = item.accessibility_label_fr;
    } else if (typeof item.accessibility_label_fr === 'string' && item.accessibility_label_fr.trim()) {
        libelles = item.accessibility_label_fr.split(/[;,]/);
    } else if (typeof item.accessibility === 'string' && item.accessibility.trim()) {
        libelles = item.accessibility
            .split(/[;,]/)
            .map((code) => CODES_ACCESSIBILITE[code.trim().toLowerCase()] || '')
            .filter(Boolean);
    }

    const propres = [...new Set(
        libelles
            .map((txt) => String(txt || '').trim())
            .filter(Boolean)
            .map((txt) => txt.charAt(0).toUpperCase() + txt.slice(1))
    )];

    return propres.join(', ');
}

// Mémo : Vérifie par sécurité qu'une URL de photo envoyée par l'API commence bien par http:// ou https://.
function verifierImageHttp(url) {
    if (typeof url !== 'string') return '';
    const propre = url.trim();
    return /^https?:\/\//i.test(propre) ? propre : '';
}

// Mémo : Rassemble les photos sécurisées de l'activité et du lieu sans doublon pour la carte et la galerie détail.
function extraireImages(item) {
    const candidates = [
        verifierImageHttp(item.originalimage || item.image || item.thumbnail),
        verifierImageHttp(item.location_image)
    ].filter(Boolean);

    return [...new Set(candidates)];
}

// Mémo : Analyse le titre, la description et les mots-clés de l'API pour ranger l'activité dans l'une des 5 catégories du site.
function determinerCategorie(item) {
    const texte = [
        item.title_fr || '',
        item.description_fr || '',
        Array.isArray(item.keywords_fr) ? item.keywords_fr.join(' ') : ''
    ].join(' ').toLowerCase();

    if (/parc|jardin|nature|forêt|foret|zoo|ferme|balade|plein air/.test(texte)) {
        return { code: 'parcs', label: 'Parcs & Nature', pleinAir: true };
    }
    if (/atelier|poterie|peinture|dessin|bricolage|créatif|creatif|cuisine/.test(texte)) {
        return { code: 'ateliers', label: 'Ateliers Créatifs', pleinAir: false };
    }
    if (/sport|escalade|vélo|velo|piscine|natation|foot|danse|jeux|loisir/.test(texte)) {
        return { code: 'sport', label: 'Sport & Loisirs', pleinAir: /plein air|vélo|velo|parc/.test(texte) };
    }
    if (/spectacle|théâtre|theatre|marionnette|concert|conte|musique|cinéma|cinema|musée|musee|expo/.test(texte)) {
        return { code: 'culture', label: 'Culture & Spectacles', pleinAir: false };
    }
    return { code: 'evenements', label: 'Événements', pleinAir: false };
}

// Mémo : Lit la région (ex : Île-de-France) dans la réponse de Géoplateforme pour l'afficher dans le fil d'Ariane.
function extraireRegion(properties) {
    const context = properties?.context || '';
    const parties = context.split(',').map((p) => p.trim()).filter(Boolean);
    return parties.length >= 3 ? parties[parties.length - 1] : (parties[1] || 'France');
}

// ============================================================================
// PARTIE 2 : API #1 — GÉOPLATEFORME (data.geopf.fr) — Adresses & GPS
// ============================================================================

// 1. Transforme une ville ou une adresse tapée en coordonnées GPS (latitude, longitude)
export async function geocoderAdresse(recherche) {
    const reponse = await window.axios.get('https://data.geopf.fr/geocodage/search/', {
        params: {
            q: recherche,
            limit: 1
        }
    });

    const resultats = reponse.data.features;
    if (!resultats || resultats.length === 0) {
        throw new Error('Ville ou adresse introuvable.');
    }

    const premierLieu = resultats[0];
    const [longitude, latitude] = premierLieu.geometry.coordinates;

    return {
        nom: premierLieu.properties.city || premierLieu.properties.label,
        region: extraireRegion(premierLieu.properties),
        latitude,
        longitude
    };
}

// 2. Transforme les coordonnées GPS du navigateur en nom de ville et région
export async function geocoderInverse(latitude, longitude) {
    const reponse = await window.axios.get('https://data.geopf.fr/geocodage/reverse/', {
        params: {
            lat: latitude,
            lon: longitude,
            limit: 1
        }
    });

    const resultats = reponse.data.features;
    if (!resultats || resultats.length === 0) {
        return { nom: 'Ma position', region: 'France' };
    }

    const premierLieu = resultats[0];
    return {
        nom: premierLieu.properties.city || premierLieu.properties.label || 'Ma position',
        region: extraireRegion(premierLieu.properties)
    };
}

function determinerPublic(item) {
    const texte = [
        item.title_fr || '',
        item.description_fr || '',
        item.longdescription_fr || '',
        Array.isArray(item.keywords_fr) ? item.keywords_fr.join(' ') : ''
    ].join(' ').toLowerCase();

    const ageMin = typeof item.age_min === 'number' ? item.age_min : null;
    const ageMax = typeof item.age_max === 'number' ? item.age_max : null;
    const estJeuneParAge = (ageMin !== null && ageMin <= 14) || (ageMax !== null && ageMax <= 16);
    const estJeuneParMotCle = /enfant|jeune public|famille|tout-petit|bébé|bebe|kid/.test(texte);

    if (estJeuneParAge || estJeuneParMotCle) {
        let precisionAge = '';
        let publicExact = 'Jeune public';

        if (ageMin !== null && ageMax !== null) {
            precisionAge = ` (${ageMin}-${ageMax} ans)`;
            publicExact = ageMin === ageMax
                ? `Jeune public — ${ageMin} ans`
                : `Jeune public — ${ageMin} à ${ageMax} ans`;
        } else if (ageMin !== null) {
            precisionAge = ` (dès ${ageMin} ans)`;
            publicExact = `Jeune public — Dès ${ageMin} ans`;
        } else if (ageMax !== null) {
            precisionAge = ` (jusqu'à ${ageMax} ans)`;
            publicExact = `Jeune public — Jusqu'à ${ageMax} ans`;
        }

        return {
            code: 'jeune',
            label: `Jeune public${precisionAge}`,
            exact: publicExact,
            ageMin,
            ageMax
        };
    }

    return {
        code: 'tout-public',
        label: 'Tout public',
        exact: 'Tout public',
        ageMin,
        ageMax
    };
}

// ============================================================================
// PARTIE 3 : API #2 — OPENAGENDA / OPENDATASOFT — Activités & Sorties
// ============================================================================

// 3. Récupère les activités familiales à venir autour du point GPS (jusqu'à 2 000 résultats)
export async function rechercherActivites(latitude, longitude, rayonKm = 10) {
    const rayonEnMetres = rayonKm * 1000;
    const maintenantIso = new Date().toISOString();
    const filtreJeunePublic = "((age_min is null OR age_min < 15) AND (age_min <= 14 OR age_max <= 16 OR search(keywords_fr, 'enfant') OR search(keywords_fr, 'enfants') OR search(keywords_fr, 'jeune public') OR search(keywords_fr, 'famille') OR search(keywords_fr, 'tout-petits') OR search(keywords_fr, 'bébé') OR search(keywords_fr, 'kid') OR search(title_fr, 'enfant') OR search(title_fr, 'famille') OR search(description_fr, 'enfant') OR search(description_fr, 'jeune public') OR search(description_fr, 'famille')))";

    const urlOpenAgenda = 'https://public.opendatasoft.com/api/explore/v2.1/catalog/datasets/evenements-publics-openagenda/records';
    const clauseWhere = `within_distance(location_coordinates, geom'POINT(${longitude} ${latitude})', ${rayonEnMetres}m) AND lastdate_end >= '${maintenantIso}' AND ${filtreJeunePublic}`;

    const premiereReponse = await window.axios.get(urlOpenAgenda, {
        params: {
            limit: 100,
            offset: 0,
            order_by: 'firstdate_begin asc',
            where: clauseWhere
        }
    });

    const totalDisponible = Math.min(Number(premiereReponse.data.total_count || 0), 2000);
    let tousLesBruts = [...(premiereReponse.data.results || [])];

    if (totalDisponible > 100) {
        const requetesPages = [];
        for (let decalage = 100; decalage < totalDisponible; decalage += 100) {
            requetesPages.push(
                window.axios.get(urlOpenAgenda, {
                    params: {
                        limit: 100,
                        offset: decalage,
                        order_by: 'firstdate_begin asc',
                        where: clauseWhere
                    }
                })
            );
        }
        const reponsesPages = await Promise.all(requetesPages);
        reponsesPages.forEach((rep) => {
            if (Array.isArray(rep.data.results)) {
                tousLesBruts = tousLesBruts.concat(rep.data.results);
            }
        });
    }

    const maintenantMs = Date.now();
    const regexAdulte = /r[eé]serv[eé] aux adultes|public adulte|uniquement adulte|interdit aux mineurs|d[eè]s 18 ans|\b18\+\b|c[oœ]ur de m[eé]tier|cr[eé]ateur de contenu|entrepreneurs?|afterwork|networking|\bb2b\b|sextoys?|lingerie|fantasmes?|coquin(e|s)?|[eé]rotique|libertin(e|s|age)?|sensuel(le|s)?|effeuillage|strip-?tease|burlesque|p[oô]le dance|speed[- ]?dating|c[eé]libataires?|aucun homme admis|sans regard masculin|dancefloor|bo[îi]te de nuit|night[- ]?club|happy hour|cocktails?|coupes? de champagne|champagne dans les coupes|d[eé]gustation de (vin|bi[eè]re|rhum|whisky|spiritueux|champagne)|bar [àa] (vin|cocktails?|bi[eè]res?|champagne)|jusqu['’][àa]\s*[1-6]h/i;
    const regexDebatSansAge = /\b(d[eé]bat|colloque|s[eé]minaire|table ronde)\b/i;
    const evenements = tousLesBruts.filter((item) => {
        if (item.lastdate_end && new Date(item.lastdate_end).getTime() < maintenantMs) return false;
        if (typeof item.age_min === 'number' && item.age_min >= 15) return false;
        const motsCles = Array.isArray(item.keywords_fr) ? item.keywords_fr.join(' ') : (item.keywords_fr || '');
        const texteGlobal = `${item.title_fr || ''} ${item.description_fr || ''} ${item.longdescription_fr || ''} ${motsCles} ${item.location_name || ''} ${item.originagenda_title || ''}`;
        if (regexAdulte.test(texteGlobal)) return false;
        if (item.age_min === null && item.age_max === null && regexDebatSansAge.test(texteGlobal)) return false;
        return true;
    });

    return evenements.map((item, index) => {
        const cat = determinerCategorie(item);
        const pub = determinerPublic(item);
        const infosTarif = formaterTarif(item.conditions_fr);
        const accessibleLabel = formaterAccessibilite(item);
        const statut = extraireStatut(item);
        const contacts = extraireContacts(item);
        const descriptionPropre = nettoyerTexteHtml(item.longdescription_fr || item.description_fr);
        const images = extraireImages(item);
        const actLat = item.location_coordinates ? item.location_coordinates.lat : latitude;
        const actLon = item.location_coordinates ? item.location_coordinates.lon : longitude;
        const distanceKm = calculerDistanceKm(latitude, longitude, actLat, actLon);

        return {
            id: item.uid || `act-${index}`,
            titre: item.title_fr || 'Sortie en famille',
            description: descriptionPropre || 'Aucune description détaillée disponible pour cette sortie.',
            date: item.daterange_fr ? item.daterange_fr.trim() : '',
            lieu: item.location_name || item.location_city || 'Lieu précisé sur la carte',
            ville: formaterVilleAvecArrondissement(item),
            codePostalVille: formaterCodePostalVille(item),
            adresse: formaterAdresseComplete(item),
            distanceKm,
            distanceLabel: formaterDistance(distanceKm),
            image: images[0] || '',
            images,
            gratuit: infosTarif.gratuit,
            tarif: infosTarif.tarif,
            prixMin: infosTarif.prixMin,
            lienReservation: extraireLienReservation(item),
            statutLabel: statut.label,
            statutTone: statut.tone,
            modePresence: extraireModePresence(item),
            prochainHoraire: extraireProchainHoraire(item),
            transports: nettoyerTexteHtml(item.location_access_fr),
            telephone: contacts.telephone,
            email: contacts.email,
            organisateur: (item.originagenda_title || '').trim(),
            accessible: Boolean(accessibleLabel),
            accessibleLabel,
            categorie: cat.label,
            categorieCode: cat.code,
            pleinAir: cat.pleinAir,
            publicCode: pub.code,
            publicLabel: pub.label,
            publicExact: pub.exact,
            ageMin: pub.ageMin,
            ageMax: pub.ageMax,
            latitude: actLat,
            longitude: actLon
        };
    }).sort((a, b) => a.distanceKm - b.distanceKm);
}

// ============================================================================
// PARTIE 4 : API #1 — GÉOPLATEFORME (Autocomplétion pendant la saisie)
// ============================================================================

// 4. Suggère jusqu'à 5 villes ou adresses pendant que le parent tape sa recherche
export async function suggererAdresses(recherche) {
    const reponse = await window.axios.get('https://data.geopf.fr/geocodage/search/', {
        params: {
            q: recherche,
            limit: 5
        }
    });

    const resultats = reponse.data.features || [];
    return resultats.map((item) => item.properties.label);
}
