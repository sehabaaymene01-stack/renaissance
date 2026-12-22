# Relier le PC et l'iPhone

La synchronisation est facultative. Elle utilise un projet Supabase gratuit qui t'appartient.
Tout est chiffré sur l'appareil avant l'envoi.

## 1. Préparer le serveur

1. Crée un compte et un projet sur <https://supabase.com>. Garde le mot de passe de la base dans un gestionnaire de mots de passe : l'application n'en a pas besoin.
2. Ouvre **SQL Editor**, colle tout le contenu de [`supabase/migrations/0001_sync.sql`](../supabase/migrations/0001_sync.sql) et clique sur **Run**.
3. Dans les réglages du projet, section **API Keys**, copie l'**adresse du projet** et la **clé publishable** (ou `anon`).

N'utilise jamais la clé `secret` ou `service_role` : elle contourne les protections.

## 2. Relier le premier appareil

1. **Réglages, Synchronisation** : colle l'adresse et la clé publique.
2. Choisis un e-mail et un **mot de passe de synchronisation différent** de ton mot de passe principal.
3. Clique sur **Créer le compte**. Si Supabase envoie un e-mail, confirme-le, puis clique sur **Se connecter**.
4. Dans Supabase, section **Authentication**, désactive ensuite les nouvelles inscriptions : tu es la seule personne à utiliser ce projet.

## 3. Relier l'autre appareil

Sur l'écran d'accueil, choisis **Rejoindre mon autre appareil**. Saisis les mêmes informations, puis ton mot de passe principal.

## Comment ça se passe ensuite

- L'envoi se fait quelques secondes après une modification, à l'ouverture et toutes les cinq minutes. Sans internet, les changements attendent dans une file.
- Si la même fiche change sur les deux appareils avant la synchronisation, l'application garde **les deux versions** et te laisse choisir dans **Réglages, Synchronisation**.
- Un projet Supabase gratuit peut être mis en pause après une période sans activité. Tes données locales restent disponibles. Relance le projet depuis le site de Supabase.

## Ce que voit le serveur

Des identifiants aléatoires, des numéros de version, la taille des blocs, l'heure d'envoi et ton e-mail. Il ne voit ni les tables, ni les dates, ni les contenus.
