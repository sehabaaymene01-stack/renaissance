# Résultats des tests

Lancés le 22 décembre 2026 sur Windows 11, version 1.1.0.

| Contrôle | Résultat | Commande |
|---|---|---|
| Types TypeScript | aucune erreur | `npx tsc --noEmit` |
| Tests automatiques | 61 sur 61 | `npm test` |
| Base SQLite et fichiers (Rust) | 7 sur 7 | `cargo test --release` dans `src-tauri` |
| Parcours dans Microsoft Edge | 11 sur 11, aucune erreur de console | `npm run test:e2e` |
| Vraie application Windows | 5 étapes sur 5 | `node scripts/e2e-windows.ts` |
| Couleurs des graphiques | thème sombre et thème clair contrôlés | script externe |

## Ce que couvrent les parcours

- Premier lancement, mauvais mot de passe, code de secours, verrouillage.
- Tâches, dépenses, budget, épargne, puis fermeture et réouverture.
- Activité : achat, vente, stock insuffisant, retour, bénéfice.
- Musculation, course bloquée sans accord médical.
- Mon Parcours : PIN, aide, tabac, absence de trace sur le tableau de bord et dans le bilan.
- Sauvegarde, restauration, restauration sur un appareil neuf.
- Taille iPhone : hors ligne, écriture hors ligne, redémarrage hors ligne.
- Nom de l'activité, ville et genou suivi choisis dans l'application.
- Reprise des données de la version 1 : base Windows, navigateur, sauvegarde et synchronisation.
- Tous les écrans, en taille ordinateur et iPhone.

## Ce qui n'a PAS été testé

- Un vrai iPhone avec Safari. Le test utilise Edge à la taille d'un iPhone.
- Un vrai projet Supabase. La migration et la synchronisation passent dans un PostgreSQL embarqué, avec deux appareils simulés.
- La publication sur GitHub Pages.
- L'assistant d'installation lui-même. Le programme a été testé dans une copie d'essai, avec son propre dossier de données.
- La mise à jour par-dessus une version 1.0.0 installée. La reprise de la base est testée sur des données fictives.

Empreinte SHA-256 de l'installateur :
`157d6af0d4ce0c085bf162b1ff4fdb5cde041723d2e25c9340477329116028ae`
