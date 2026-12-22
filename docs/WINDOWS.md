# Installer sur Windows 11

1. Ouvre le dossier `installateur` et lance le fichier `Renaissance 2027_1.1.0_x64-setup.exe`.
2. Si Windows affiche « Windows a protégé votre ordinateur », c'est parce que le fichier n'a pas de signature payante. Clique sur **Informations complémentaires**, puis **Exécuter quand même**. Fais-le seulement avec le fichier que tu as fabriqué ici.
3. Ouvre **Renaissance 2027** depuis le menu Démarrer.
4. Choisis **Commencer ma Renaissance**. Écris tes deux codes de secours sur papier.

L'installation ne demande pas de droits administrateur.

## Où sont mes données

- Base et sauvegardes : `%APPDATA%\dz.renaissance.app2027`
- Exports CSV, JSON et PDF : `Téléchargements\Renaissance 2027`

## Désinstaller

Exporte d'abord une sauvegarde. Le désinstallateur propose une case pour supprimer aussi les données : laisse-la vide si tu veux les garder.

## Fabriquer l'installateur

```powershell
npm install
npm run desktop:build
```

Le fichier apparaît dans `src-tauri\target\release\bundle\nsis`.
