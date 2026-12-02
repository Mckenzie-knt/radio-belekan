# Lecture en arrière-plan et contrôles dans le rideau Android

## Analyse des 3 problèmes

1. **Les réglages batterie s'ouvrent à chaque lecture**
   À chaque appui sur Play, l'app demande à Android de l'exclure des économies de batterie. Cette demande ouvre l'écran des réglages à chaque fois. Ce n'est pas nécessaire pour une radio, et Google Play peut même refuser l'app pour ça.

2. **La lecture s'arrête en arrière-plan**
   Le module actuel garde seulement la « page » de l'app éveillée. Il ne déclare pas une vraie lecture audio auprès d'Android. Sur Android 14 et plus, sans service de lecture multimédia déclaré, le système coupe le son quelques secondes ou minutes après la mise en veille.

3. **Pas de contrôles dans le rideau ni sur l'écran verrouillé**
   La notification actuelle est une simple notification texte. Les boutons Play/Pause du rideau (et de l'écran verrouillé, d'un casque Bluetooth ou d'une voiture) n'apparaissent que si l'app ouvre une vraie « session multimédia ». L'app n'en ouvre aucune pour l'instant.

## Correctifs

- Supprimer la demande d'exclusion batterie et le module d'arrière-plan actuel (avec ses messages « Service arrière-plan actif » et « Plugin absent »).
- Le remplacer par un module de session multimédia pour Capacitor (`@jofr/capacitor-media-session`). Il démarre un vrai service de lecture Android et affiche une notification avec :
  - titre (« En direct » ou le nom de l'émission), nom de la radio, logo
  - boutons Play/Pause, et en plus ±10 s ou une barre de progression pour les replays
  - les mêmes contrôles sur l'écran verrouillé et avec un casque Bluetooth
- Relier ces boutons au lecteur existant, pour que le lecteur dans l'app et la notification restent toujours d'accord sur l'état (lecture ou pause).
- Dans le navigateur, utiliser la même fonction standard du navigateur : l'app web profite aussi des contrôles sur l'écran verrouillé.
- Mettre à jour la configuration de compilation GitHub : déclarer le service de lecture multimédia et les autorisations nécessaires (notification, service de lecture), puis retirer les lignes de l'ancien module.

## Détails techniques

- `src/contexts/AudioContext.tsx` : retirer `@anuradev/capacitor-background-mode` et ajouter un petit fichier `src/lib/mediaSession.ts` avec `setMetadata`, `setPlaybackState` et `setActionHandler` (play, pause, seekbackward, seekforward, seekto, stop). Côté web, on se rabat sur `navigator.mediaSession`. On met à jour la position pendant la lecture d'un replay.
- `package.json` : retirer `@anuradev/capacitor-background-mode` et ajouter `@jofr/capacitor-media-session`.
- `.github/workflows/android-release.yml` : vérifier `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_MEDIA_PLAYBACK` et `POST_NOTIFICATIONS` (le module déclare son service avec `foregroundServiceType="mediaPlayback"`) et retirer les étapes propres à l'ancien module.
- Ensuite, de votre côté : `git pull`, `npm install`, `npx cap sync android`, générer un nouvel AAB (ou laisser l'action GitHub le faire), puis le publier en test interne.

## Limites

Je ne peux pas tester sur un vrai téléphone depuis ici. Il faudra vérifier dans votre version de test interne sur Google Play : lecture écran éteint pendant plus de 10 minutes, puis Pause/Reprise depuis le rideau.
