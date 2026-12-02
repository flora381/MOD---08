---
name: design-system
description: Charte graphique et bibliothèque officielle de composants « Les Loupiots » basée sur docs/design-system/tokens.css (WCAG 2.2 AA, #EA580C / #F97316, #0F172A, #F8FAFC, Plus Jakarta Sans & Inter, classes .ds-* et règle stricte zéro pop-up).
---

# Design System — Projet « Les Loupiots »

Ce skill définit la bibliothèque obligatoire de tokens `--ds-*` et de classes `.ds-*` issue de [tokens.css](../../../docs/design-system/tokens.css), adaptée aux couleurs et besoins métier de **Les Loupiots** (conforme WCAG 2.2 Niveau AA).

---

## 1. Tokens CSS Obligatoires (`docs/design-system/tokens.css`)

### Palette Sémantique (WCAG 2.2 AA)
- `--ds-action-primary: #EA580C` (orange vif contrasté WCAG AA avec `#FFFFFF`, accent `--ds-action-primary-light: #F97316`, survol `--ds-action-primary-hover: #C2410C`)
- `--ds-text-primary: #0F172A` (bleu nuit profond, titres et texte fort)
- `--ds-text-secondary: #475569` (sous-titres, distances et métadonnées)
- `--ds-bg-canvas: #F8FAFC` / `--ds-bg-surface: #FFFFFF` / `--ds-bg-elevated: #F1F5F9`
- `--ds-border-subtle: #E2E8F0` / `--ds-border-strong: #EA580C`
- `--ds-status-success: #15803D` / `--ds-status-warning: #B45309` / `--ds-status-danger: #B91C1C` / `--ds-status-info: #1D4ED8`
- `--ds-accent-sun: #FACC15` (étoiles d'avis, soulignement et rayons Hero)

### Typographies
- `--ds-font-heading: 'Plus Jakarta Sans', sans-serif` (titres, logo, boutons)
- `--ds-font-body: 'Inter', sans-serif` (textes, formulaires, métadonnées)

---

## 2. Bibliothèque de Composants `.ds-*`

Utiliser systématiquement les classes définies dans `docs/design-system/tokens.css` :
- **Actions & Navigation** : `.ds-btn` (`.ds-btn-primary`, `.ds-btn-secondary`, `.ds-btn-ghost`, `.ds-btn-danger`, `.ds-btn-sm` / `-md` / `-lg`), `.ds-icon-button`, `.ds-segmented` / `.ds-segmented-btn`, `.ds-link`, `.ds-tabs`, `.ds-breadcrumbs`, `.ds-pagination`.
- **Formulaires** : `.ds-input`, `.ds-text-input`, `.ds-textarea`, `.ds-select`, `.ds-checkbox`, `.ds-radio`, `.ds-switch`, `.ds-slider`.
- **Conteneurs & Données** : `.ds-card`, `.ds-surface`, `.ds-list-group`, `.ds-table`, `.ds-avatar`, `.ds-divider`.
- **Feedback & États** : `.ds-badge` (`.ds-badge--primary`, `--success`, `--warning`, `--danger`), `.ds-alert` (`.ds-alert--info`, `--success`, `--warning`, `--danger`), `.ds-toast`, `.ds-tooltip`, `.ds-progress`, `.ds-spinner`, `.ds-skeleton`.

---

## 3. Règles Structurelles & Métier « Les Loupiots »

1. **Zéro pop-up & Détail en 1re ligne** : Le bouton « Voir l'activité » de chaque carte affiche la fiche complète dans `#activity-detail` en haut de la colonne centrale (avec bouton « Fermer ✕ » et classe `.hidden`).
2. **Hero panoramique pleine largeur** : `assets/hero-family.png` en `background-image: cover` avec dégradé translucide à gauche.
3. **Carte `#map` vide dans le HTML** : Aperçu CSS en arrière-plan (repère bleu central `#2563EB` + épingles par catégorie `#16A34A`, `#F97316`, `#7C3AED` + zoom `+`/`-`).
4. **Navigation sans compte utilisateur** : Uniquement `Accueil`, `Activités`, `Carte` (zéro Favoris/Profil). Footer bleu nuit `#0F172A` en 3 colonnes (Identité, Stack & Outils, Signature Portfolio Flora BOUETH) avec `padding-bottom: 92px` sur mobile.
