# Corriger la fermeture de l'app au lancement de la radio

## Ce que j'ai trouvé

Le problème est apparu avec la version qui a ajouté les contrôles dans le rideau. Avant, la radio se lançait. Le module ajouté (`@jofr/capacitor-media-session` 4.0.0) a été écrit pour Capacitor 6, alors que l'app utilise Capacitor 8. En lisant son code Android, j'ai trouvé 3 causes probables de fermeture quand on appuie sur Play :

1. **Logo téléchargé au mauvais endroit.** À chaque lecture, l'app envoie au module l'adresse du logo, construite à partir de l'adresse de la page. Dans l'app Android, cette adresse est `https://localhost/...`. Le module essaie alors de télécharger l'image sur Internet à cette adresse, ce qui échoue. Son code ne prévoit pas cet échec et le renvoie au téléphone, ce qui peut fermer l'app.
2. **Service de lecture démarré sans les bonnes conditions.** Au premier Play, le module démarre son service de lecture. Sur Android 12 à 14, ce démarrage plante l'app si une autorisation manque ou si le service n'apparaît pas assez vite. C'est l'erreur Android `ForegroundServiceStartNotAllowedException` / `MissingForegroundServiceTypeException`.
3. **Version du module non prévue pour Capacitor 8.** Ce décalage a été masqué par le `.npmrc` (`legacy-peer-deps`). Le module compile, mais rien ne garantit qu'il fonctionne avec Capacitor 8.

Je ne peux pas lire le journal de plantage de votre téléphone depuis ici, donc la cause exacte n'est pas confirmée.

## Correctifs

1. **Remplacer le module par un petit service de lecture écrit dans l'app.** Il serait compatible avec Capacitor 8 et contrôlé par nous. Il afficherait la notification Play/Pause dans le rideau et sur l'écran verrouillé, et garderait le son actif écran éteint. Le logo serait celui de l'app, embarqué dans l'app : plus aucun téléchargement.
2. **Ne jamais laisser une erreur de notification couper la radio.** Le son démarre d'abord. La notification vient ensuite, et si elle échoue, la radio continue sans elle.
3. **Demander l'autorisation des notifications une seule fois**, au premier Play, comme l'exige Android 13 et plus.
4. **Retirer `.npmrc` et l'ancien module.** L'installation GitHub redevient propre.
5. **Ajouter une étape de diagnostic à l'action GitHub** pour vérifier dans le manifeste final la présence du service et des autorisations.

## Détails techniques

- Nouveau plugin Capacitor local, `android-plugin/` : un `MediaPlaybackService` (Media3 `MediaSessionService`, ou `MediaSessionCompat` + `startForeground` avec `FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK`, appelé dans `onStartCommand` sous `try/catch`), avec les méthodes `start/update/stop` exposées en JS. L'action GitHub le copie dans `android/` après `npx cap add android` et l'enregistre dans `MainActivity`.
- `src/lib/mediaSession.ts` : `Capacitor.isNativePlatform()` décide entre le plugin natif et `navigator.mediaSession` (web). Le logo devient une image du dossier des ressources Android. Chaque appel est protégé et ne bloque jamais `audio.play()`.
- `AudioContext.tsx` : appeler la notification après `audio.play()` résolu, pas avant.
- Workflow : injection du `<service ... android:foregroundServiceType="mediaPlayback">`, les permissions `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_MEDIA_PLAYBACK`, `POST_NOTIFICATIONS` et `WAKE_LOCK`, et la dépendance `androidx.media`.

## Ce qu'il faudra faire de votre côté

- Relancer l'action GitHub, installer le nouvel AAB en test interne, puis tester : Play, écran éteint 10 min, Pause et Reprise depuis le rideau.
- Si l'app plante encore : branchez le téléphone, lancez `adb logcat -b crash`, et envoyez-moi les lignes. Elles donneront la cause exacte.
