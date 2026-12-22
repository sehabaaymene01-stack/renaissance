# Sauvegarder et restaurer

## Automatique

Une sauvegarde chiffrée se fait chaque jour à l'ouverture. Elle est relue et déchiffrée pour vérifier qu'elle fonctionne.
**Elle reste sur le même appareil** : elle ne protège pas contre le vol ou la panne.

## Une fois par mois

1. **Réglages, Sauvegardes, Sauvegarder maintenant**.
2. **Exporter**, puis copie le fichier `.renaissance` sur une clé USB ou un espace personnel.

Le fichier s'ouvre seulement avec le mot de passe principal utilisé au moment de la sauvegarde, ou avec le code de secours de ce moment-là.

## Restaurer

- **Même coffre** : Réglages, Sauvegardes, **Restaurer**. Une sauvegarde de l'état actuel est faite avant.
- **Appareil neuf** : écran d'accueil, **Restaurer une sauvegarde**.

Si tu as effacé Mon Parcours après un PIN oublié, puis créé un nouveau PIN, une ancienne sauvegarde ne remplace pas ton nouveau parcours : l'application garde le nouveau et te le dit.

## Exports lisibles

CSV et JSON servent à lire tes données ailleurs. Ils **ne sont pas chiffrés** : supprime-les après usage. Mon Parcours n'y figure que si tu le demandes et saisis ton PIN.
