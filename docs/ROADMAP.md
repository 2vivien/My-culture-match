# Roadmap rigoureuse — My Culture Match

> Source de vérité opérationnelle. Chaque phase a une deadline, des livrables, une revue de code et un gate de validation.

## Cadence de revue de code

- **Revue hebdomadaire** (chaque lundi) : PR de la semaine, revue croisée par un second développeur.
- **Revue de sécurité** (avant chaque milestone P0) : audit des endpoints modifiés, permissions, rate limits.
- **Revue de performance** (avant M1 et M4) : load tests k6, profiling feed/search/chat.
- **Gate de release** (avant chaque déploiement prod) : CI verte + smoke test + migrations validées + checklist.

## Phase 0 — Fondations (terminée)

- ✅ M0 Sécurité & confidentialité (0 issue ouverte).
- ✅ M3 Communauté (0 issue ouverte).
- ✅ Documentation centralisée (`docs/INDEX.md`, `docs/BACKLOG_USER_STORIES.md`).
- ✅ CI backend verte ; web E2E corrigé.

## Phase 1 — Production readiness (deadline : 27/12/2026)

**Livrables**
- US-118 : migration vers S3 managé (docker-compose.prod.yml, env).
- US-119 : migrations 0020–0033 rejouées sur base jetable.
- US-61 : snapshots Drizzle régénérés.
- Revue de code : sécurité des endpoints modifiés + migrations.
- **Gate** : `npm run migrate` sur dump anonymisé → exit 0 ; CI smoke vert.

## Phase 2 — Love & Friend-Maps (deadline : 10/01/2027)

**Livrables**
- US-53 : extraction LLM (Zod + fallback déterministe).
- US-48 : parcours Friend E2E (Playwright, API réelle).
- Revue de code : sécurité Love (blocage, quota, âge) + privacy position.
- **Gate** : tests Love verts ; E2E Friend passe en CI.

## Phase 3 — Lancement beta (deadline : 07/02/2027)

**Livrables (par ordre)**
1. US-11 : boucle MVP complète (onboarding → chat).
2. US-26 : beta launch gate (checklist go/no-go).
3. US-13 : analytics & funnel.
4. US-7 : langues & profil interculturel.
5. US-8 : Culture Cards & découverte.
6. US-14 : traduction & assistance.
7. US-19 : accessibilité & UX (audit WCAG 2.1 AA).
8. US-17 : stratégie de lancement & cold-start.
9. US-15 : voix/vidéo (après stabilisation).
10. US-16 : monétisation (étude + plan).

**Revue de code** : hebdomadaire par PR ; revue sécurité avant chaque déploiement ; revue performance avant M4.
**Gate beta** : tous les items de US-26 cochés ; CI verte ; migrations sûres ; monitoring actif ; backups/restores validés ; rate limits actifs ; WebSocket stable.

## Règles de travail

- Une PR par issue (ou par sous-lot cohérent).
- Tests obligatoires pour tout nouveau code (unitaires + intégration si DB).
- Typecheck + lint verts avant merge.
- Pas de merge sans revue (au moins 1 approbation).
- Issues fermées avec commentaire justificatif.
- Mise à jour de `docs/INDEX.md` pour tout nouveau document.

## Suivi

- Milestones GitHub : M0 (0), M1 (3), M2 (2), M3 (0), M4 (10 + 9 US).
- Backlog détaillé : `docs/BACKLOG_USER_STORIES.md`.
- Index documentation : `docs/INDEX.md`.
