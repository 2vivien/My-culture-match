# Langues & profil interculturel (issue 7)

> Statut : fondation implémentée (champ `languages: string[]` dans `users`) ; enrichissement à faire.

## Implémenté

- Champ `languages` (jsonb string[]) dans `users`.
- Utilisé dans le matching (cultureResonance, userCulture).
- Affiché dans le profil.

## À implémenter

- Niveau par langue (A1–C2 ou natif).
- Langue maternelle distincte.
- Langues apprises / à pratiquer / préférées pour le chat.
- Matching basé sur les objectifs linguistiques.
- Préférences de traduction.
- Disponibilité dans onboarding, profil, recherche, matching, chat.

## Schéma proposé

```ts
languages: jsonb('languages').$type<Array<{ code: string; level: 'native'|'A1'|'A2'|'B1'|'B2'|'C1'|'C2'; goal?: 'practice'|'teach'|'chat' }>>()
```

## Références

- `backend/src/infrastructure/database/schema.ts:50`
- `backend/src/modules/culture-engine/scoring.ts` (cultureResonance)
- `myculturematch-web/src/components/onboarding/Steps/LanguagesStep.tsx`
