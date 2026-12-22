# Mettre à jour

Exporte une sauvegarde avant chaque mise à jour.

**iPhone** : envoie la nouvelle version sur GitHub (`git add .`, `git commit`, `git push`). L'application prévient quand elle est prête, ou va dans **Réglages, À propos, Chercher une mise à jour**.

**Windows** : lance le nouvel installateur par-dessus l'ancien. Les données restent en place. Si la base doit évoluer, une copie `renaissance.avant-v2.db` est d'abord créée à côté d'elle.

## Préparer une nouvelle version

1. Change le numéro dans `package.json`, `src-tauri/tauri.conf.json` et `src-tauri/Cargo.toml`.
2. Si tu modifies `src/core/schema.ts` après avoir commencé à utiliser l'application, augmente aussi la version du schéma et ajoute une migration. N'enlève jamais une colonne utilisée.
3. Lance les contrôles, puis l'installateur :

```powershell
npm test
npm run test:e2e
npm run desktop:build
```

Mets à jour les deux appareils le même jour.
