# Progress

## Sprint 0: Nền móng — DONE (automated checks passed; real-device tests pending)

### Plan & Files Created/Modified
- Initialized Expo SDK 58 (`~58.1.5`, React Native `0.88.2`, TypeScript `strict`, `expo-router`).
- Configured `app.json` (`com.openidear.owlofi`, dark UI, `react-native-audio-api` plugin with `iosBackgroundMode`, `androidForegroundService`, `mediaPlayback`, `stopWithTask`, required permissions, `blockedPermissions: ["android.permission.RECORD_AUDIO"]`).
- Configured `eslint.config.js`, `jest.config.js`, `tsconfig.json`, and scripts `typecheck`, `lint`, `test`.
- Created `src/theme.ts`, `src/strings.ts`, `src/audio/AudioEngine.ts`, `src/state/playerStore.ts`, `app/_layout.tsx`, `app/index.tsx`, unit/UI tests, `docs/DECISIONS.md`, `docs/TEST-LOG.md`, `docs/BUILD-GUIDE.md`, `docs/HUMAN-TESTS.md`, `docs/web-demo.html`.
- Installed FFmpeg 9.1 and Eclipse Temurin JDK 17 via `winget` (with user consent).

### Automated Verification
- `npm run typecheck`: PASS (`tsc --noEmit`, 0 errors)
- `npm run lint`: PASS (`eslint .`, 0 errors/warnings)
- `npm test -- --watchAll=false`: PASS (2 suites, 3 tests)
- `npx expo prebuild --platform android --no-install`: PASS — verified `android/app/src/main/AndroidManifest.xml` has `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_MEDIA_PLAYBACK`, `POST_NOTIFICATIONS`, `CentralizedForegroundService` (`mediaPlayback`, `stopWithTask="true"`), and `RECORD_AUDIO` with `tools:node="remove"`.

### Human Tests Remaining
- Logged in `docs/HUMAN-TESTS.md` (not marked passed; real Android phone testing required).
