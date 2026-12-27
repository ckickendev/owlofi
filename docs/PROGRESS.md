# Progress

## Sprint 0: Nền móng — DONE (automated checks passed; real-device tests pending)
- Commit: `sprint-0: setup Expo SDK 58 foundation, audio plugin config, and test tone screen`
- Automated checks: `typecheck` PASS, `lint` PASS, `test` PASS (2 suites / 3 tests), Android prebuild manifest verified (no `RECORD_AUDIO`).
- Real-device checks: logged in `docs/HUMAN-TESTS.md`.

## Sprint 1: Lõi âm thanh 3 lớp — DONE (automated checks passed; real-device tests pending)

### Plan & Files Created/Modified
- Audio pipeline scripts: `scripts/audio-utils.mjs`, `scripts/make-placeholders.mjs`, `scripts/prepare-audio.mjs`, `scripts/check-audio.mjs`.
- Generated placeholder assets for `rain-window` (`assets/audio/rain-window/{music-1..3,pad,ambience}.m4a`) and `assets/audio/manifest.json`.
- Pure audio modules + unit tests: `src/audio/types.ts`, `src/audio/levels.ts`, `src/audio/drift.ts`, `src/audio/sleepTimer.ts`.
- Audio core + scene loader: `src/scenes/scenes.ts`, `src/audio/layers.ts`, `src/audio/trackRotation.ts`, `src/audio/AudioEngine.ts`.
- Store & debug UI: `src/state/playerStore.ts`, `src/components/LevelSlider.tsx`, `app/index.tsx`, `src/strings.ts`.
- Unit & UI tests: `levels.test.ts`, `drift.test.ts`, `sleepTimer.test.ts`, `trackRotation.test.ts`, `AudioEngine.test.ts`, `app/__tests__/index.test.tsx`.

### Automated Verification
- `npm run audio:check`: PASS (5/5 files, peak <= 0.584, seamJump <= 0.034, rmsRatio <= 1.08)
- `npm run typecheck`: PASS (`tsc --noEmit`, 0 errors)
- `npm run lint`: PASS (`eslint .`, 0 errors/warnings)
- `npm test -- --watchAll=false`: PASS (6 suites, 22 tests)

### Human Tests Remaining
- Logged in `docs/HUMAN-TESTS.md` (10-minute headphone loop-seam check, crossfade smoothness, fast slider drag check).
