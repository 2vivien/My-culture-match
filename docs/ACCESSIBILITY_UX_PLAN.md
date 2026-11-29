# Accessibilité & qualité UX (issue 19)

> Statut : plan d'audit ; à exécuter avant la beta.

## Axes d'audit (WCAG 2.1 AA)

1. **Navigation clavier** : focus visible, tab order logique, pas de piège de focus (modales, popups chat).
2. **Lecteurs d'écran** : labels ARIA sur les boutons icône (384 `<button>` à vérifier), `alt` sur les images, landmarks (`main`, `nav`, `header`).
3. **Contrastes** : texte sur fond (mode clair/sombre), badges, placeholders.
4. **Formulaires** : labels associés, messages d'erreur liés (`aria-describedby`), validation inline.
5. **Modales/dialogues** : `role="dialog"`, `aria-modal`, focus trap, restauration du focus.
6. **Contenu dynamique** : `aria-live` pour toasts/notifications, statuts de chargement.
7. **Cibles tactiles** : taille minimale 44×44 px sur mobile.
8. **Zoom & responsive** : pas de scroll horizontal, texte redimensionnable.
9. **Mouvement** : respect de `prefers-reduced-motion` (Framer Motion).
10. **Langue** : attribut `lang` sur `<html>`.

## Plan d'exécution

1. Audit automatisé (axe-core / Lighthouse) sur les pages clés (Auth, Feed, Explore, Love, Profil, Settings, Chat).
2. Correction des violations critiques (focus, labels, contrastes).
3. Tests manuels au clavier + lecteur d'écran (NVDA/VoiceOver).
4. Intégration de `eslint-plugin-jsx-a11y` en CI (lint).
5. Documentation des patterns accessibles dans `SKILL_web.md`.

## Références

- `myculturematch-web/src/components/ui/Dialog.tsx`
- `myculturematch-web/src/hooks/useDialogFocus.ts`, `src/lib/dialogFocus.ts`
- `myculturematch-web/src/components/layout/parts/*`
