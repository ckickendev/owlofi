# Technical Decisions

Log of important technical decisions and their rationale.

## 2026-12-27 — Sprint 0: Foundation

- **Package ID:** `com.openidear.owlofi` (Android `applicationId` and iOS `bundleIdentifier`).
- **Expo SDK 58 + React Native 0.88 + TypeScript strict:** Matches `PROJECT.md` section 2. Development build via `expo-dev-client` (Expo Go is not supported because `react-native-audio-api` requires native code).
- **Audio boundary:** Even for the Sprint 0 temporary "Test tone" screen, `react-native-audio-api` is only imported inside `src/audio/`, keeping UI components decoupled from the audio library.
- **Directory layout:** Uses root `app/` for `expo-router` routes and `src/` for domain/audio/state modules, matching `PROJECT.md` section 3.
- **Android permissions:** Configured via `react-native-audio-api` Expo config plugin (`androidForegroundService: true`, `androidFSTypes: ["mediaPlayback"]`) and Android permissions `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_MEDIA_PLAYBACK`, `POST_NOTIFICATIONS`. Explicitly excludes `RECORD_AUDIO`.
- **Headphone unplug strategy (pre-agreed for Sprint 2):** Start with `react-native-audio-api`'s `routeChange` event first and defer a custom Android `ACTION_AUDIO_BECOMING_NOISY` Expo module until verified on a real device.

## 2026-12-27 — Sprint 1: 3-Layer Audio Core

- **Seamless AAC loop padding:** Implemented the exact `PROJECT.md` section 4 recipe in `scripts/prepare-audio.mjs`: equal-power crossfade tail into head for exact periodic length `L`, peak/RMS normalize well below `1.0`, wrap with `1s end + L + 1s start`, encode 48 kHz stereo 128 kbps AAC `.m4a`, play with `loopStart = 1`, `loopEnd = 1 + L`, starting at offset `1`. `scripts/check-audio.mjs` decodes `.m4a` back to float32 PCM via FFmpeg and verifies peak <= `1.0` and loop seam continuity.
- **Unity `driftGain` in Sprint 1:** All three layers wire `userGain -> driftGain -> masterGain` so slider changes never disturb `driftGain`. Because Sprint 1 explicitly excludes Drift automation in the engine, all three `driftGain` nodes stay at `1.0` during Sprint 1 so all 3 layers (including pad) can be heard and loop seams tested on device; Sprint 3 will connect `src/audio/drift.ts` to those exact `driftGain` params.
- **Zero-dependency `LevelSlider`:** Implemented `src/components/LevelSlider.tsx` with React Native's built-in touch responder rather than adding a third-party slider package, staying strictly within `PROJECT.md` section 2 dependencies.
- **Synchronous `starting` state transition:** `AudioEngine.start()` updates `state = 'starting'` and `sceneId` synchronously before the first `await` and guards async steps with an incrementing `operationId`, ensuring back-to-back `start()` calls never create duplicate sources and `stop()` during `starting` always finishes cleanly in `idle`.
