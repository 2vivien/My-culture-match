# Hygiène locale — artefacts non versionnés

Ce dépôt ignore les artefacts de tooling local :

- \.claude/\ — sessions Claude (worktrees temporaires, 9+ copies signalées dans DOCUMENTATION_AUDIT.md)
- \.antigravitycli/\ — état local d'agent (98443918-...json) — retiré du suivi via \git rm --cached\
- \.tmp/\ — fichiers temporaires
- \dump.rdb\ — dump Redis local (serveur lancé depuis la racine)
- \*.local\ — overrides locaux

## Vérification

\\\ash
git check-ignore -v dump.rdb .claude .antigravitycli
git ls-files | grep -E "dump\\.rdb|\\.claude|antigravity"
# doit être vide
\\\

## Commits

1. \chore(gitignore): ignore local tooling dirs, dump.rdb and *.local\ — 7 lignes .gitignore
2. \chore: untrack local .antigravitycli session state\ — rm --cached
3. Ce fichier — documentation
