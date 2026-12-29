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

## 2026-12-27 — Sprint 2: Background & Overnight Playback

- **Dedicated `timerGain` node:** Wired `masterGain -> timerGain -> destination` so the 60-second sleep timer fade scheduled on `AudioContext` clock never conflicts with start/pause/resume fades on `masterGain`. On pause/interruption, `timerGain` automation is cancelled while keeping `sleepTimerEndAtMs`; on resume/interruption-end, remaining time is recalculated from `Date.now()` vs `sleepTimerEndAtMs` (stopping immediately without resuming if already expired).
- **Pre-scheduled AudioContext-clock crossfades:** `TrackRotator` pre-decodes and schedules `newSource.start(fadeStart)`, equal-power `setValueCurveAtTime` curves, and `oldSource.stop(fadeEnd)` 20 seconds ahead on the `AudioContext` clock so track switches stay smooth even when Android Doze throttles JS timers. If paused before `fadeStart`, the pending scheduled source is cancelled and the active slot is re-armed cleanly from its already-decoded buffer at the current loop phase offset.
- **Immediate mute + suspend on headphone unplug:** On `routeChange` with `reason === 'OldDeviceUnavailable'`, `AudioEngine` immediately sets `masterGain` to `0` and suspends `AudioContext` without a 1-second fade, preventing audio from leaking to the speaker at night. Per user agreement, we use `routeChange` first without enabling `inCommunication`, and will add a small Android `ACTION_AUDIO_BECOMING_NOISY` Expo module only if real-device testing shows `routeChange` does not fire.
- **On-device overnight session log:** Stored in `expo-sqlite/kv-store` (`owlofi.overnight_sessions.v1`, capped at 30 entries) with 60-second heartbeats and automatic startup recovery closing unclosed sessions as `reason: 'unknown'` at `lastHeartbeatAt`.

## 2026-12-27 — Sprint 2 Fix: Background Timers (`AudioContextClock`)

- **Root cause verified in `JavaTimerManager.kt` (React Native 0.88):** `JavaTimerManager` drives JS `setTimeout`/`setInterval` via `ReactChoreographer` (`TimerFrameCallback`). On Android Activity pause (screen lock or background), `onHostPause()` sets `isPaused = true` and calls `clearFrameCallback()`, removing `TimerFrameCallback` whenever no HeadlessJS task is active. Consequently, JS timers freeze completely while the screen is locked.
- **Native `onended` background dispatch verified in `react-native-audio-api` 1.0.3:** `AudioAPIModule.kt` captures `context.jsCallInvokerHolder` and performs no pause work in `onHostPause()`. When an `AudioScheduledSourceNode` (`ConstantSourceNode` / `AudioBufferSourceNode`) reaches `stopTime_` during `BaseAudioContext::processGraph()`, it invokes `AudioScheduledSourceNode::disable()` -> `AudioEventHandlerRegistry::dispatchEventFromAudioThread()` -> dedicated C++ worker thread -> `callInvoker_->invokeAsync(...)` directly onto the JS thread (`mqt_js`), bypassing `Choreographer` and `JavaTimerManager` completely.
- **`src/audio/audioClock.ts` (`AudioContextClock`):** Replaces all background-sensitive JS timers (`preloadTimer`, `fallbackCompleteTimer`, `fadeMasterAndWait`, `sleepTimeout`, and `SessionLogger` 60s heartbeat) with silent `ConstantSourceNode`s (`offset = 0`) routed into a `0`-gain sink connected to `context.destination`, stopped at exact `AudioContext` clock timestamps with `onended`. All handles cancel/disconnect cleanly on `pause()`, `stop()`, interruption, and scene switch, and `waitFor()` resolves immediately whenever `context.state !== 'running'` so suspended contexts never deadlock.

## 2026-12-28 — Sprint 2: Sleep timer end

- **The timer gain is never raised while stopping:** Cancelling the sleep timer used to reset `timerGain` to `1.0`, so sound could return just as the 60-second fade reached silence. Cancelling now holds the current gain. Only (re)scheduling a timer or turning it off ramps the gain back up.
- **The audio clock decides when the timer ends:** When the scheduled stop time arrives, playback always stops, even if the wall clock is slightly behind the audio clock. `endAt` in wall-clock time is still used to reschedule after a pause or interruption. Covered by `src/audio/__tests__/sleepTimerFade.test.ts`.

## 2026-12-28 — Sprint 3: Chill, Sleep and Drift

- **Started before Gate 1 passed:** The owner asked to continue with Sprint 3. Gate 1 (two nights on a real phone) is still open and is not replaced by any result below.
- **Drift is 64 short linear ramps per layer, not a value curve:** In `react-native-audio-api` 1.0.3 a cancelled curve that already started stays in the JS-side queue and blocks new events until its original end, which would break "Back to music". The native queue also silently drops events past 256 per param, so 64 segments leaves a wide margin.
- **Ramps are anchored at `now`:** `linearRampToValueAtTime` starts from the end of the previous event, even if that was hours ago, so a 1-second fade after a long session was almost an instant cut. This also affected Sprint 1-2 (pause, stop, sliders). `rampParamSmoothly` now places a `setTargetAtTime` with a huge time constant at `now`; it does not move the value but gives the ramp the live value as its origin.
- **Progress is the source of truth (`src/audio/driftController.ts`):** The controller stores progress 0..1 and the clock time it was measured at. Pause, interruption and headphone unplug freeze it. Changing the duration keeps the progress and changes only the speed of the rest. Every (re)schedule glides from the current level onto the curve over 5 seconds.
- **Pad stays loaded but silent in Chill**, so "I'm going to bed" needs no loading. Music is released at 0.7 T and pad at T, each plus one segment so the ramp has really reached zero.
- **Mode chosen while paused** is applied on resume, and Drift then starts from the beginning.
- **If music cannot be reloaded**, ambience keeps playing, an error is shown, and "Back to music" can be pressed again.

## 2026-12-28 — Sprint 4: Interface

- **Started while Gate 1 is still open**, at the owner's request.
- **Sound first, notification question second:** The first tap now starts playback at once. The one-sentence explanation appears on the player, with `Continue` and `Not now`. Before, the question stood between the tap and the music, which broke the "one tap" goal.
- **Windows without sound files cannot be played:** `last-train`, `campfire` and `city-2am` show placeholder art and "Music on its way" until Sprint 5 adds their files.
- **Saved settings live in `settingsStore` with a version number:** Damaged fields go back to their default one by one, and unreadable data gives all defaults. The first screen waits for this load and for session-log recovery, so an early tap cannot be logged as a crashed session.
- **Two-step dim screen:** After 20 seconds untouched in Sleep, only the clock and Stop remain. The first touch, even on Stop, only brightens them; the next one acts. With a screen reader on, Stop works immediately. If the sleep timer ends the night, the screen stays dark.
- **Rain moves one native view:** The drops are drawn once and the sheet slides by exactly one tile, so nothing is redrawn. Motion stops when paused, dimmed, off screen, in the background, or when the phone asks for reduced motion.
- **The sound sheet uses React Native's `Modal` and `PanResponder`:** Pull up or tap to open. No new dependency.
- **Tests moved from `app/__tests__` to `src/__tests__`:** Expo Router was treating the test file as a route.
- **Debug player moved to `/debug`:** Linked from Settings in development builds; release builds redirect to the first screen.

## 2026-12-28 — Sprint 5: Art for the other three windows

- **Drawn before the music arrives**, at the owner's request. The windows still cannot be played: their cards keep "Music on its way" and stay still until the audio files are added.
- **Moving parts are small native views over still SVG layers** (`SceneLayer.tsx`), as with the rain. The train landscape and the city clouds slide by exactly one tile. The flames only change size, and the embers are plain views.
- **`useLoop` drives all scene motion:** It continues from where it stopped, so pausing never makes a scene jump.
- **Each scene shows Drift in its own way:** Farm lights and city windows go out one by one, and the fire burns down but never quite out.
- **Scene art preview is for development only** (`/scene-preview`, linked from Settings); release builds redirect to the first screen.

## 2026-12-28 — Sprint 5: Sound pipeline, with generated placeholders

- **All four windows can now be played, but with generated placeholder sound.** The owner asked to continue without a phone. Nobody has judged how these sounds sound. This replaces "the windows still cannot be played" above.
- **Real recordings replace placeholders one file at a time:** `prepare-audio` uses `audio-source/<scene>/<slot>.wav` when it exists, and requires its source and licence in `credits.json`. A prepared real file is never overwritten by a placeholder.
- **Loudness is matched by LUFS per role** (music -17, pad -19, ambience -17.5, peak at most 0.8) instead of RMS, so windows stay equally loud. The rain files came out about 2 dB quieter than before.
- **`check-audio` guards the limits:** missing files, loudness more than 1.5 LUFS off, or more than 160 MB of decoded sound in one window fail the check.
- **Known gap:** clipping in mono recordings is not flagged, because conversion to stereo lowers the level first. "VERY LOUD" is still reported.

## 2026-12-28 — Sprint 6: Hardening before the beta

- **Started while Gate 1 is still open and with placeholder sound**, at the owner's request. Gate 2 needs both real music and a real phone.
- **Review against `PROJECT.md`, serious problems (each first reproduced by a test in `badSituations.test.ts`, then fixed):**
  - Changing windows while files were loading: the overtaken start finished late and tore down the new window, which then showed "playing" in silence. A start now only tears down a context it still owns.
  - A call or unplugged headphones while loading: the app ended up "playing" with a suspended context. The request is now remembered and applied when loading ends.
  - Stop just as playback began could bring the notification back and leave the log open. Every step after an `await` now checks whether it is outdated, and so does the notification.
  - Picking a window while another was stopping could switch the audio session off under the new one.
  - A call that arrived during the 1-second Pause fade restarted the sound after the call.
- **Smaller problems fixed:** the log lost the track count of a window that was switched away; failed starts were not logged; two log writes at once could overwrite each other; pausing twice before a track change moved the place in the track; screen readers read each slider twice.
- **At most three files are decoded at once (`decodeAsset.ts`):** A running decode cannot be cancelled and holds a whole file in memory, so quick switching used to pile them up. Abandoned files that are still waiting are skipped.
- **The log keeps 100 entries instead of 30**, because each change of window is one entry and diagnostics cover 7 days.
- **"Copy diagnostics" uses `Clipboard` from React Native itself**, so there is no new dependency. React Native plans to remove it; `expo-clipboard` is the replacement when that happens.
- **Headphones:** In `react-native-audio-api` 1.0.3 `MediaSessionManager.kt` always registers `DeviceChangeListener`, so `OldDeviceUnavailable` does not need `inCommunication`. Removing any other audio device also pauses, which is the safe side. Android may move the sound to the speaker slightly before this event, so listening for a short leak on a real phone is still needed.
- **Icon and splash are drawn by `scripts/make-icons.mjs`** from the same shapes as `Owl.tsx`. Expo's template images are gone.
- **Removed `expo-image`, `expo-web-browser` and `expo-device`:** unused, and not in the `PROJECT.md` table.
- **Not changed:** `AudioEngine.ts` and `trackRotation.ts` are far over the 200-line guideline. Splitting them now would risk new faults right before the beta, for no benefit to testers.
- **Swiping the app away needs a small native module (`modules/app-closed`):** `stopWithTask` does stop the service, but `ForegroundServiceManager` in the audio library starts it again because the notification still exists, so the sound went on with no app to stop it. The module reports a finishing activity to JavaScript, which stops playback normally. Screens that Android destroys to save memory are not finishing, so the music goes on through those. It is local code, not a new dependency.
- **Back on the first screen now sends the app to the background** instead of finishing it, because finishing looks the same as being swiped away and would stop the music.
- **The release build no longer asks for `SYSTEM_ALERT_WINDOW`, `VIBRATE` or storage**, which came from the Expo template, and `allowBackup` is off. Android could otherwise copy the playback log to the owner's cloud backup, against "data stays on this phone". `ACCESS_LOCAL_NETWORK` in the Android 17 permission list is not in our manifest; the system adds it.

## 2026-12-30 — Sprint 7: Payments

- **Started before Gate 2 passed**, at the owner's request. The sprint file says payments come after it. Real music and the listening tests are still open too.
- **Pro is only looked at in `playerStore.start()`.** Nothing about payments can pause or stop sound. A plan that ends at night locks its windows the next time one is started.
- **What is saved decides when there is no connection.** A renewing plan stays open for 7 days past its end date, because a renewal cannot be seen offline. A cancelled plan ends on its date. An older copy from the SDK never replaces newer news.
- **The preview is counted on the audio clock**, so a pause or a call does not use it up. Buying during a preview lets the same sound play on.
- **RevenueCat is contacted only by people who open the Pro screen or have bought.** This keeps "data stays on this phone" true for everybody else. Its device identifiers, ad tracking, diagnostics and pop-up messages are switched off. The privacy text in Settings changes when a shop is present.
- **Offers the app cannot describe exactly are hidden**, such as a paid introductory price, instalments or a plan that is not yearly. "When and how much" has to be true.
- **No key in a release build means nothing is sold and every window is open**, which is what the free beta needs. `release:check --store` refuses such a file for Google Play. In development, no key means a pretend shop.
- **A Test Store key is kept out twice:** `app.config.js` stops the bundling, and `scripts/check-release.mjs` looks inside the finished file.
- **The trial reminder is a small native module (`modules/local-reminder`)** built on Android's `JobScheduler`. `expo-notifications` would have been a new dependency and brings Firebase with it. The reminder survives a restart and never comes between 20:00 and 9:00, so it can be up to 13 hours earlier than two days. Android only: on iOS the app says that it cannot remind.
- **`launchMode` is now `singleTop`** (`plugins/withPurchaseActivity.js`). RevenueCat warns that with `singleTask` a purchase is cancelled when the buyer has to switch to a banking app.
- **`plugins/withShortNativePaths.js` adds the short Windows build path**, so `expo prebuild` no longer loses it.
- **Fixed a fault from Sprint 6:** Back left the app from every screen, not only the first one, because our handler was asked before the router's.
- **The terms and privacy text in `strings.legal` is an AI draft** and has to be read by the owner.

## 2026-12-30 — Sprint 8: Ready for Google Play

- **Prepared before real music, Gate 1 and Gate 2**, at the owner's request. Nothing was sent to Google. `npm run store:check` fails until the placeholders, the contact address and the blanks in the privacy policy are gone.
- **The upload key is made by the owner** with `scripts/make-upload-key.mjs` and lives in the home folder, never in the project or in an AI chat. Release builds use it when it exists and fall back to the debug key for the beta.
- **The version is read from `app.json` while building** (`plugins/withStoreBuild.js`), so raising `versionCode` does not need `expo prebuild` and a half-hour native build.
- **Gradle bundles the JavaScript again when a key changes.** Before, an old bundle could be shipped with a new key.
- **`release:check --store` also wants an `.aab` that is not signed with the debug key.**
- **The Pro screen now says how to cancel** next to the price. Google's subscription policy asks for that before a trial starts.
- **Health declaration: Sleep Management is suggested**, although Owlofi tracks nothing. Reasons are in `docs/PLAY-CONSOLE.md`.
- **The random RevenueCat ID is declared as a device ID.** Neither Google nor RevenueCat says how to declare it, and declaring too much is the safe side.
- **Store pictures are drawn by `scripts/make-icons.mjs`; screenshots are real captures** from the release build, without added text.
