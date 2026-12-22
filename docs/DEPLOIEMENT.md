# Mettre l'application en ligne (GitHub Pages)

GitHub Pages héberge seulement les fichiers de l'application. Tes données n'y sont jamais.
Avec un compte gratuit, le dépôt doit être public : le code est visible, tes données non.

1. Crée un dépôt vide sur <https://github.com/new>, par exemple `renaissance`. N'ajoute aucun fichier.
2. Dans ce dossier, lance ces commandes. Remplace `TON-COMPTE` :

```powershell
git init -b main
git add .
git status
```

Vérifie dans la liste qu'il n'y a ni `.env`, ni fichier `.renaissance`, ni fichier `.db`. Ensuite :

```powershell
git commit -m "Première version"
git remote add origin https://github.com/TON-COMPTE/renaissance.git
```

3. Sur GitHub, va dans **Settings, Pages** et choisis **Source : GitHub Actions**.
4. Envoie le code :

```powershell
git push -u origin main
```

5. Onglet **Actions** : attends que « Tester et publier » soit vert. L'adresse est `https://TON-COMPTE.github.io/renaissance/`.

Git enregistre ton nom et ton e-mail dans chaque version publiée. Pour cacher ton adresse, active « Keep my email addresses private » dans GitHub, **Settings, Emails**, et utilise l'adresse `noreply` proposée :

```powershell
git config user.email "ADRESSE-NOREPLY-DE-GITHUB"
```

## Préremplir la synchronisation (facultatif)

Dans **Settings, Secrets and variables, Actions, Variables**, tu peux ajouter `VITE_SUPABASE_URL` et `VITE_SUPABASE_KEY` (clé publique seulement). Sinon, tu les saisis dans l'application.
