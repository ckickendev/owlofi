# Technical Decisions

Log of important technical decisions and their rationale.

## 2026-12-27 — Sprint 0: Foundation

- **Package ID:** `com.openidear.owlofi` (Android `applicationId` and iOS `bundleIdentifier`).
- **Expo SDK 58 + React Native 0.88 + TypeScript strict:** Matches `PROJECT.md` section 2. Development build via `expo-dev-client` (Expo Go is not supported because `react-native-audio-api` requires native code).
- **Audio boundary:** Even for the Sprint 0 temporary "Test tone" screen, `react-native-audio-api` is only imported inside `src/audio/`, keeping UI components decoupled from the audio library.
- **Directory layout:** Uses root `app/` for `expo-router` routes and `src/` for domain/audio/state modules, matching `PROJECT.md` section 3.
- **Android permissions:** Configured via `react-native-audio-api` Expo config plugin (`androidForegroundService: true`, `androidFSTypes: ["mediaPlayback"]`) and Android permissions `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_MEDIA_PLAYBACK`, `POST_NOTIFICATIONS`. Explicitly excludes `RECORD_AUDIO`.
- **Headphone unplug strategy (pre-agreed for Sprint 2):** Start with `react-native-audio-api`'s `routeChange` event first and defer a custom Android `ACTION_AUDIO_BECOMING_NOISY` Expo module until verified on a real device.
