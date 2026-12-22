# 2027 – RENAISSANCE

Une application personnelle pour organiser une année : Deen, corps et rééducation, business, finances, apprentissage, famille.
Elle fonctionne sans internet, en français, sur Windows 11 et sur iPhone.

## Commencer

| Je veux… | Guide |
|---|---|
| Installer sur Windows | [docs/WINDOWS.md](docs/WINDOWS.md) |
| Mettre l'application en ligne pour l'iPhone | [docs/DEPLOIEMENT.md](docs/DEPLOIEMENT.md) |
| Installer sur iPhone | [docs/IPHONE.md](docs/IPHONE.md) |
| Relier le PC et l'iPhone | [docs/SYNCHRONISATION.md](docs/SYNCHRONISATION.md) |
| Sauvegarder et restaurer | [docs/SAUVEGARDES.md](docs/SAUVEGARDES.md) |
| Comprendre la protection des données | [docs/SECURITE.md](docs/SECURITE.md) |
| Installer une nouvelle version | [docs/MISES-A-JOUR.md](docs/MISES-A-JOUR.md) |
| Voir ce qui a été testé | [docs/TESTS.md](docs/TESTS.md) |
| Voir ce qu'il me reste à faire | [docs/A-FAIRE.md](docs/A-FAIRE.md) |

## Travailler sur le code

Il faut Node.js 22.18 ou plus récent. Pour l'application Windows, il faut aussi Rust et les « Outils de génération C++ » de Visual Studio.

```powershell
npm install
npm run dev          # version navigateur : http://localhost:5173
npm run desktop      # application Windows en mode développement
npm test             # tests automatiques
npm run test:e2e     # parcours complets dans Microsoft Edge
npm run build        # version web, dans le dossier dist
npm run desktop:build # installateur Windows
npm run gen          # régénère la migration SQLite après un changement de src/core/schema.ts
```

## Organisation

```
src/core      données, chiffrement, synchronisation, calculs (sans interface)
  schema.ts   description unique des 88 tables
src/data      contenus fournis : exercices, objectifs de départ, adhkar avec leur source
src/ui        composants communs
src/pages     écrans
src/sw.js     fonctionnement hors ligne de la version web
src-tauri     application Windows : SQLite, fichiers, installateur
supabase      migration du serveur de synchronisation
tests         tests automatiques
scripts       génération de la migration et des icônes, parcours dans le navigateur
```

## Choix techniques

- **Une seule interface**, deux supports : SQLite sur Windows, IndexedDB sur iPhone.
- **Local d'abord** : chaque action est écrite sur l'appareil. La synchronisation est facultative.
- **Chiffrement avant l'envoi** : le serveur ne reçoit que des blocs illisibles.
- **Montants en centimes entiers**, dates en jours locaux (fuseau d'Alger par défaut).
- **Stock calculé** à partir des mouvements, jamais saisi deux fois.
- **« Pas de donnée » n'est jamais zéro**, dans les bilans comme dans les graphiques.

## Limites connues

- Les rappels s'affichent dans l'application ouverte. Il n'y a pas de notification quand elle est fermée.
- Le temps d'écran de l'iPhone se recopie à la main : une application web n'y a pas accès.
- Les PDF n'affichent pas l'arabe ni les emojis. Ces caractères sont remplacés par « ? » et l'application le signale.
- L'installateur Windows n'est pas signé. Windows peut afficher un avertissement au premier lancement.
- Les horaires de prière sont calculés. Compare-les à ceux de ta mosquée et corrige-les dans Réglages.
