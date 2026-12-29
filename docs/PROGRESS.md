# Progress

## Sprint 0: Nền móng — DONE (automated checks passed; real-device tests pending)
- Commit: `sprint-0: setup Expo SDK 58 foundation, audio plugin config, and test tone screen`
- Automated checks: `typecheck` PASS, `lint` PASS, `test` PASS (2 suites / 3 tests), Android prebuild manifest verified (no `RECORD_AUDIO`).
- Real-device checks: logged in `docs/HUMAN-TESTS.md`.

## Sprint 1: Lõi âm thanh 3 lớp — DONE (automated checks passed; real-device tests pending)
- Commit: `sprint-1: implement 3-layer audio engine, placeholder assets, and debug player`
- Automated checks: `audio:check` PASS (5/5 files), `typecheck` PASS, `lint` PASS, `test` PASS (6 suites / 22 tests).
- Real-device checks: logged in `docs/HUMAN-TESTS.md`.

## Sprint 2: Chạy cả đêm — DONE (automated checks passed; Gate 1 real-device tests pending)

### Plan & Files Created/Modified
- Background session & media notification controller: `src/audio/backgroundSession.ts` (iOS `playback` category, `observeAudioInterruptions('gain')`, `routeChange`, `PlaybackNotificationManager` Play/Pause with seek/skip disabled, notification permission check/request).
- Overnight session logger: `src/audio/sessionLog.ts` (`expo-sqlite/kv-store`, 60s heartbeat, crash recovery to `unknown` at `lastHeartbeatAt`).
- Lock-screen resilient track rotation: `src/audio/trackRotation.ts` (pre-schedules next track start, equal-power crossfade curves, and old track stop on `AudioContext` clock 20s ahead).
- Engine & store updates: `src/audio/AudioEngine.ts` (interruption state machine, immediate headphone-unplug pause, `timerGain` sleep timer with wall-clock `endAt` recalculation after interruption), `src/state/playerStore.ts` (first-play notification explanation + denied-still-plays flow, sleep timer & session log integration), `app/index.tsx`, `src/strings.ts`.
- Docs: `docs/OVERNIGHT-TEST.md` (protocol, `adb` commands, battery settings for Stock Android / Pixel / Emulator API 37.0 + OEM guide), `docs/DECISIONS.md`, `docs/HUMAN-TESTS.md`.
- Tests: `src/audio/__tests__/sessionLog.test.ts`, `src/audio/__tests__/backgroundOvernight.test.ts`, updated `trackRotation.test.ts`, `AudioEngine.test.ts`, `app/__tests__/index.test.tsx`.

### Automated Verification
- `npm run audio:check`: PASS (5/5 files)
- `npm run typecheck`: PASS (`tsc --noEmit`, 0 errors)
- `npm run lint`: PASS (`eslint .`, 0 errors/warnings)
- `npm test -- --watchAll=false`: PASS (9 suites, 36 tests — including `backgroundFrozenTimers.test.ts` with `setTimeout`/`setInterval` completely frozen)
- **Emulator 10-min lock-screen verification (`emulator-5554`, NOT a real phone):** PASS — built debug APK, confirmed merged manifest has no `RECORD_AUDIO`, ran 10m locked (`mWakefulness=Asleep`) with `CentralizedForegroundService` (`mediaPlayback`) + `PLAYING(3)`, logged **13** automatic track switches and **10** 60s heartbeats (full logs in `docs/TEST-LOG.md`).

### Human Tests Remaining (Gate 1)
- Logged in `docs/HUMAN-TESTS.md` and `docs/OVERNIGHT-TEST.md`. Do NOT proceed to Sprint 3 until Gate 1 passes on a real Android phone.

## Sprint 3: Chill, Sleep and Drift — CODE DONE (Gate 1 and real-device tests pending)
- Started at the owner's request while Gate 1 is still open.
- New: `src/audio/driftController.ts`, `src/audio/__tests__/driftEngine.test.ts` (15 tests).
- Updated: `AudioEngine.ts` (`goToSleep`, `backToMusic`, `setDriftMinutes`, preview, release and reload of music and pad), `layers.ts` (ramps start at the current value), `trackRotation.ts`, `playerStore.ts` (`driftProgress`), debug screen, and a mock that renders `AudioParam` over time.
- Automated checks: `typecheck` PASS, `lint` PASS, `audio:check` PASS, `test` PASS (11 suites / 56 tests).
- Emulator: 60-second Drift, screen lock, pause/resume and back to music PASS (see `docs/TEST-LOG.md`).
- Remaining: `docs/HUMAN-TESTS.md`, Sprint 2 (Gate 1) and Sprint 3 sections.

## Sprint 4: Interface — CODE DONE (Gate 1 and real-device tests pending)
- Started at the owner's request while Gate 1 is still open.
- Screens: `app/index.tsx` (pick a window), `app/player.tsx`, `app/settings.tsx`, `app/debug.tsx` (development only).
- New: `src/components/scenes/` (rain window, owl, placeholder art), `SoundSheet`, `DimClock`, `Button`, `src/hooks/`, `src/state/settingsStore.ts`, `savedSettings.ts`, `playerView.ts`, `src/scenes/sceneInfo.ts`.
- Automated checks: `typecheck` PASS, `lint` PASS, `audio:check` PASS, `test` PASS (13 suites / 77 tests).
- Emulator: see `docs/TEST-LOG.md`.
- Remaining: `docs/HUMAN-TESTS.md`, Sprint 2 (Gate 1), Sprint 3 and Sprint 4 sections.

## Sprint 5: Four windows — CODE DONE WITH PLACEHOLDER SOUND (real music pending)
- Art: `TrainWindow.tsx`, `CampfireWindow.tsx`, `CityWindow.tsx`, with shared `SceneLayer.tsx` and `useLoop.ts`. Development screen `app/scene-preview.tsx`.
- Sound: all four windows play generated placeholders (20 files, 17 MB). Real WAV files replace them through `audio-source/` (see `docs/BUILD-GUIDE.md`, section "Adding real recordings").
- Automated checks: `typecheck` PASS, `lint` PASS, `audio:check` PASS (20/20 files, all placeholders), `test` PASS (15 suites / 90 tests).
- Emulator: 20 window switches without memory growth, and Drift to the end in every window (see `docs/TEST-LOG.md`).
- Open: starting a window took about 6 s on the emulator (debug build). Measure on a phone before deciding whether to change loading.
- Remaining: 12 tracks, 4 pads and 4 ambiences with source and licence, listening to all of them, a measured release size, and the Sprint 5 section of `docs/HUMAN-TESTS.md`.

## Sprint 6: Hardening — CODE DONE (Gate 1, Gate 2 and real-device tests pending)
- Started at the owner's request while Gate 1 is still open and real music is missing.
- Review against `PROJECT.md`: serious playback faults found, reproduced by tests and fixed (list in `docs/DECISIONS.md`). No known serious fault is left in what could be tested.
- New: `src/audio/decodeAsset.ts`, `src/audio/appClosed.ts`, `modules/app-closed/` (native), `src/diagnostics.ts`, `src/phoneInfo.ts`, `scripts/make-icons.mjs`, owl icon and splash, `docs/BETA-GUIDE.md`.
- Automated checks: `typecheck` PASS, `lint` PASS, `audio:check` PASS, `test` PASS (18 suites / 121 tests).
- Release build tested on an emulator (see `docs/TEST-LOG.md`). Debug screens are closed there.
- Open: starting a window takes about 5.5 s on the emulator.
- Remaining before testers get it: real music with licences, the Sprint 6 section of `docs/HUMAN-TESTS.md`, Gate 1 on a real phone.

## Sprint 7: Payments — CODE DONE (real store not tested)
- Started at the owner's request before Gate 2.
- New: `src/purchases/`, `app/pro.tsx`, `app/legal.tsx`, `app/demo-store.tsx` (development only), `modules/local-reminder/`, `plugins/`, `app.config.js`, `scripts/check-release.mjs`, `docs/PAYMENTS-SETUP.md`. New dependency: `react-native-purchases` 12.5.2, named by the sprint file.
- Automated checks: `typecheck`, `lint`, `audio:check` and `test` PASS (24 suites / 188 tests).
- Emulator: all flows with the pretend shop, and the release build without a key (see `docs/TEST-LOG.md`).
- NOT done, needs the owner's accounts: any purchase through RevenueCat's Test Store or Google Play. The adapter `revenueCatStore.ts` has only run against a mock.
- Remaining: `docs/PAYMENTS-SETUP.md` and the Sprint 7 section of `docs/HUMAN-TESTS.md`.

## Sprint 8: Google Play — PREPARED (nothing uploaded)
- New: `docs/PLAY-CONSOLE.md` (steps and prepared answers), `store/` (texts, pictures, privacy policy draft), `plugins/withStoreBuild.js`, `scripts/make-upload-key.mjs`, `scripts/check-store.mjs`, `src/contact.ts`.
- Automated checks: `typecheck`, `lint`, `audio:check` and `test` PASS (24 suites / 190 tests).
- A test bundle was built, signed with a throwaway key, checked and deleted. The real one needs the owner's upload key and RevenueCat key.
- `npm run store:check` lists what is left: real sounds, a contact address, the blanks in the privacy policy.
- Remaining, only the owner can do it: account, trademark search, key backup, products, closed test with 12 testers for 14 days.
