# Sécurité et vie privée

## Deux protections séparées

| | Mot de passe principal | PIN de Mon Parcours |
|---|---|---|
| Protège | montants, textes, journal, clients, santé | tout Mon Parcours |
| Longueur minimum | 8 caractères | 6 chiffres |
| Si oublié | code de secours | code de secours privé |

- Clé tirée du secret avec Argon2id (64 Mio, 3 passes). Chiffrement AES-256-GCM.
- Après 5 erreurs, l'attente augmente à chaque essai, jusqu'à une heure. Fermer l'application ne remet pas le compteur à zéro.
- Verrouillage après 15 minutes sans activité (réglable). Mon Parcours se ferme dès que tu le quittes, quand l'application passe en arrière-plan, et après 5 minutes.
- Les clés ne sont jamais écrites en clair.

## Ce qui reste lisible sur l'appareil

Pour rester rapide, l'application laisse en clair certaines informations simples : dates, tâches, prières, séances de sport, repas, espagnol, sommeil, catégories et statuts. Une personne qui a accès à ta session Windows pourrait les lire dans le fichier. Protège l'ordinateur et l'iPhone avec un code, et active BitLocker si ton Windows le permet.
**Mon Parcours est entièrement chiffré.**

## Limites à connaître

- **Mot de passe et code de secours perdus = données perdues.** Personne ne peut les récupérer.
- Un PIN à 6 chiffres résiste mal à une attaque longue sur un fichier volé. C'est pourquoi il est aussi enveloppé par la clé du mot de passe principal. Un PIN plus long est plus sûr.
- Un ordinateur infecté peut lire ce que tu tapes. Aucun chiffrement ne protège contre cela.
- Changer le mot de passe ne change pas celui des anciennes sauvegardes.

## Discrétion

Le tableau de bord, les objectifs, les rappels et les messages d'erreur ne montrent rien de Mon Parcours. Les bilans l'incluent seulement si tu le coches et saisis ton PIN. Le journal n'entre dans un bilan que page par page, à ton choix.

## Réseau

Sans synchronisation, l'application n'envoie rien. Aucune publicité, aucune mesure d'audience.
