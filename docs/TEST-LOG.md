# Real-Device & Emulator Test Log

Record results of manual tests performed on real devices (and clearly labeled emulator tests).
AI must never mark real-device tests as passed unless actually run on a real device.

## Template

| Date | Sprint | Device / OS | Test case | Result | Notes |
|---|---|---|---|---|---|
| YYYY-MM-DD | Sprint N | Model / Android X | ... | PASS / FAIL / PENDING | ... |

## Entries

| Date | Sprint | Device / OS | Test case | Result | Notes |
|---|---|---|---|---|---|
| 2026-12-27 | Sprint 2 (`fix background timers`) | **Android Emulator** (`Medium_Phone_API_37.0:5554`, `x86_64`, API 37) — **NOT a real phone** | Development build (`assembleDebug`), merged manifest check, first-play notification prompt, and **10-minute locked-screen playback** (`AudioContextClock`) | PASS (emulator only; Gate 1 real-phone tests still PENDING) | 13 automatic track switches + 10 heartbeats (60.0s interval) while `mWakefulness=Asleep`; 14 switches shown in UI on wake. Merged manifest confirmed zero `RECORD_AUDIO`. |

### 2026-12-27 — Emulator 10-Minute Lock-Screen Evidence (`emulator-5554`)

- **Build:** `android/app/build/outputs/apk/debug/app-debug.apk` (`assembleDebug -PreactNativeArchitectures=x86_64`, `BUILD SUCCESSFUL`).
- **Merged manifest check (`android/app/build/intermediates/merged_manifests/debug/processDebugManifest/AndroidManifest.xml`):**
  - Present: `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_MEDIA_PLAYBACK`, `POST_NOTIFICATIONS`, `com.swmansion.audioapi.system.CentralizedForegroundService`.
  - Absent: `android.permission.RECORD_AUDIO` (0 matches).
- **Lock-screen window:** Started playback at `19:52:40`, locked screen (`KEYCODE_SLEEP`, `mWakefulness=Dozing` -> `mWakefulness=Asleep`), inspected after ~10m 30s **before** unlocking.
- **Counts while locked (`mWakefulness=Asleep`):**
  - Automatic track switches: **13** (`#1`..`#13`, zero consecutive repeats; `14` on UI immediately upon unlock).
  - Session heartbeats: **10** (every ~60.00s: `19:53:40` through `20:02:40`).

#### Captured `adb` Output (Before Unlocking)

```text
=== POWER ===
  mWakefulness=Asleep
mWakefulness=0

=== SERVICES ===
  * ServiceRecord{e5141fe u0 com.openidear.owlofi/com.swmansion.audioapi.system.CentralizedForegroundService c:com.openidear.owlofi}
    intent={act=START_FOREGROUND cmp=com.openidear.owlofi/com.swmansion.audioapi.system.CentralizedForegroundService}
    isForeground=true foregroundId=100 types=0x00000002 foregroundNoti=Notification(channel=audio_playback shortcut=null contentView=null vibrate=null sound=null defaults=0 flags=ONGOING_EVENT|NO_CLEAR|FOREGROUND_SERVICE|NO_DISMISS color=0x00000000 category=transport actions=1 vis=PUBLIC)
    createTime=-10m59s479ms startingBgTimeout=--
    lastActivity=-10m59s477ms restartTime=-10m59s477ms createdFromFg=true

=== MEDIA SESSION ===
  Media button session is com.openidear.owlofi/PlaybackNotification/2 (userId=0)
  Sessions Stack - have 1 sessions:
    PlaybackNotification com.openidear.owlofi/PlaybackNotification/2 (userId=0)
      ownerPid=11293, ownerUid=10235, userId=0
      package=com.openidear.owlofi
      state=PlaybackState {state=PLAYING(3), position=0, buffered position=0, speed=1.0, updated=7115943, actions=0, custom actions=[], active item id=-1, error=null}
      metadata: size=4, description=Rain on the Window, Chill, null
  uid=10235 packages=com.openidear.owlofi

=== REACT NATIVE JS LOGS ===
12-27 19:52:40.227 I/ReactNativeJS(11293): [Owlofi] trackStart: rain-window-music-1 (Window Piano (Placeholder 1))
12-27 19:53:28.232 I/ReactNativeJS(11293): [Owlofi] trackSwitch #1: rain-window-music-3 (Midnight Pluck (Placeholder 3))
12-27 19:53:40.890 I/ReactNativeJS(11293): [Owlofi] heartbeat: switches=1 at=2026-12-27T12:53:40.881Z
12-27 19:54:14.242 I/ReactNativeJS(11293): [Owlofi] trackSwitch #2: rain-window-music-1 (Window Piano (Placeholder 1))
12-27 19:54:40.892 I/ReactNativeJS(11293): [Owlofi] heartbeat: switches=2 at=2026-12-27T12:54:40.885Z
12-27 19:55:02.264 I/ReactNativeJS(11293): [Owlofi] trackSwitch #3: rain-window-music-3 (Midnight Pluck (Placeholder 3))
12-27 19:55:40.894 I/ReactNativeJS(11293): [Owlofi] heartbeat: switches=3 at=2026-12-27T12:55:40.886Z
12-27 19:55:48.265 I/ReactNativeJS(11293): [Owlofi] trackSwitch #4: rain-window-music-1 (Window Piano (Placeholder 1))
12-27 19:56:36.283 I/ReactNativeJS(11293): [Owlofi] trackSwitch #5: rain-window-music-2 (Late Rhodes (Placeholder 2))
12-27 19:56:40.908 I/ReactNativeJS(11293): [Owlofi] heartbeat: switches=5 at=2026-12-27T12:56:40.899Z
12-27 19:57:28.294 I/ReactNativeJS(11293): [Owlofi] trackSwitch #6: rain-window-music-1 (Window Piano (Placeholder 1))
12-27 19:57:40.955 I/ReactNativeJS(11293): [Owlofi] heartbeat: switches=6 at=2026-12-27T12:57:40.907Z
12-27 19:58:16.302 I/ReactNativeJS(11293): [Owlofi] trackSwitch #7: rain-window-music-2 (Late Rhodes (Placeholder 2))
12-27 19:58:40.930 I/ReactNativeJS(11293): [Owlofi] heartbeat: switches=7 at=2026-12-27T12:58:40.919Z
12-27 19:59:08.321 I/ReactNativeJS(11293): [Owlofi] trackSwitch #8: rain-window-music-3 (Midnight Pluck (Placeholder 3))
12-27 19:59:40.978 I/ReactNativeJS(11293): [Owlofi] heartbeat: switches=8 at=2026-12-27T12:59:40.927Z
12-27 19:59:54.323 I/ReactNativeJS(11293): [Owlofi] trackSwitch #9: rain-window-music-1 (Window Piano (Placeholder 1))
12-27 20:00:40.936 I/ReactNativeJS(11293): [Owlofi] heartbeat: switches=9 at=2026-12-27T13:00:40.928Z
12-27 20:00:42.324 I/ReactNativeJS(11293): [Owlofi] trackSwitch #10: rain-window-music-3 (Midnight Pluck (Placeholder 3))
12-27 20:01:28.343 I/ReactNativeJS(11293): [Owlofi] trackSwitch #11: rain-window-music-2 (Late Rhodes (Placeholder 2))
12-27 20:01:40.944 I/ReactNativeJS(11293): [Owlofi] heartbeat: switches=11 at=2026-12-27T13:01:40.938Z
12-27 20:02:20.352 I/ReactNativeJS(11293): [Owlofi] trackSwitch #12: rain-window-music-1 (Window Piano (Placeholder 1))
12-27 20:02:40.954 I/ReactNativeJS(11293): [Owlofi] heartbeat: switches=12 at=2026-12-27T13:02:40.946Z
12-27 20:03:08.364 I/ReactNativeJS(11293): [Owlofi] trackSwitch #13: rain-window-music-2 (Late Rhodes (Placeholder 2))
```

### 2026-12-28 — Sprint 3 Drift on emulator (`emulator-5554`, NOT a real phone, nobody listened)

Sprint 3 code on the existing debug build, `Fast preview` on (30-minute Drift in 60 s). Gain values were read back from the native `AudioParam` with a temporary log, since removed.

| Check | Result |
|---|---|
| Gains against the `PROJECT.md` table | At 0.396 T: music 0.700, pad 0.600, ambience 1.000. At 0.701 T: 0.000, 0.999, 0.900. At T: pad 0.000, ambience 0.800. |
| Screen locked mid-Drift (`mWakefulness=Asleep`) | Drift finished, music released at 0.72 T, pad released after T, media session still `PLAYING` |
| `Back to music` after music was released | Track restarted, then a second Drift ran normally |
| Pause for 25 s at 0.30 T, then resume | Continued at 0.31 T with no jump in gain |

Not tested: a real 30-minute Drift, a full night, a real phone, and how it sounds.

### 2026-12-28 — Sprint 4 interface on emulator (`emulator-5554`, NOT a real phone)

| Check | Result |
|---|---|
| One tap on a window starts playback and opens the player | PASS (notification permission was already granted, so the question itself was not seen) |
| Swipe up opens the sound sheet; dragging Warmth changes it to 27% | PASS |
| Level and last window are kept after restarting the app | PASS |
| Sleep dims after 20 s; first tap on Stop keeps playing and brightens | PASS |
| 360 dp wide with 200% text: home, player and sheet | PASS (sheet scrolls to reach Done) |
| End of a 60-second Drift: lamp off, eyes closed, "Only the rain now" | PASS |
| Frames drawn in 5 s: playing / paused / in background | 308 / 0 / 0 (media session still `PLAYING` in background) |

Not tested: TalkBack, reduced motion, the 30-minute locked run, a real phone.

### 2026-12-28 — Sprint 5 scene art on emulator (`emulator-5554`, NOT a real phone)

| Check | Result |
|---|---|
| Last Train, Campfire and City at 2 AM at Drift 0% and 100% | PASS (nothing important cut off at 1080x2400) |
| City clouds through one full 4-minute lap | PASS (no seam or jump in screenshots before and after) |
| Farm light without a house in Last Train | FOUND and fixed |
| Frames in 10 s, rain / train / fire / city | 176 / 178 / 168 / 166: all slow, and the Sprint 4 rain was just as slow in the same session (107-131) |

Smoothness could not be judged: the emulator was slow for every scene. Not tested: reduced motion, a real phone.

### 2026-12-28 — Sprint 5 four playable windows (clean emulator, debug build, no audio output, NOT a real phone)

Placeholder sounds only. Nobody listened.

| Check | Result |
|---|---|
| 20 window switches | 20/20 reached the right window, one track start each, no crash |
| Memory over those switches (native heap) | No steady growth. City: 514, 492, 492, 494, 498 MB. Campfire: 435, 438, 499, 442, 444 MB. 413 MB 20 s after the last one (385 MB after the first play). |
| Tap to `PLAYING` | 5.9-6.8 s per switch, 8.3 s for the first play. Slow; must be measured on a phone with a release build. |
| Fast Drift to the end in all four windows | PASS: lights out, eyes closed, "Only the city / rain / rails / fire now" |
| Frames in 10 s while playing rain | 625 (median 27 ms) |

The memory figures are for the whole debug app. Decoded sound is calculated by `audio:check`: at most 81 MB per window.

An earlier run on `emulator-5554` was thrown away: that emulator was overloaded and most windows never started. A first run on the clean emulator was also thrown away because the test script tapped beside the card.

App size: the last release APK (x86_64 + arm64) was 78 MB. The new files add about 12.7 MB, so about 91 MB is expected. This is an estimate; no new release build was made.

Not tested: a real phone, how anything sounds, a real 30-minute Drift, a broken file on a device (automated test only).

### 2026-12-28/29 — Sprint 6 release build (clean emulator, Android 17, no audio output, NOT a real phone)

Release APK, placeholder sounds. Nobody listened. Items marked * ran on earlier Sprint 6 release builds; after them only permissions, cloud backup, swiping away and Back changed.

| Measure | Result |
|---|---|
| APK size (arm64 + x86_64) | 87.3 MB, measured (target under 120 MB) |
| Opening the app after a forced stop * | 0.58-0.66 s in 5 tries (Android's `TotalTime`) |
| Tap to `PLAYING` * | 5.4 s for the first play, 5.1-6.1 s per switch, including the script's own delay. Still slow. |
| Memory over 20 window switches * | 20/20 right window, no steady growth: 257-380 MB for the whole app, 289 MB 20 s after the last one |
| Battery over 8 hours | NOT MEASURED. Needs a real phone. |

| Bad situation | Result |
|---|---|
| 1 hour locked, forced Doze (`IDLE`) and unplugged, real 30-minute Drift | PASS: 26 track changes, music released at 21.5 min and pad at 30.5 min (0.7 T and T plus margin), rain went on, about 338 MB |
| 1-hour timer in the same run, time zone changed to New York after 15 min | PASS: stopped after 1 hour, service and notification gone, app idle |
| Phone call while playing | PASS: paused, then went on by itself |
| Phone call while a window is loading * | PASS: paused, then played after the call |
| 32 window changes 1.4 s apart * | PASS: last window plays, memory fell back to 323 MB |
| Double tap on a window * | PASS: one player screen |
| Airplane mode; `RUNNING_CRITICAL` memory warning * | PASS: keeps playing |
| Phone restarted while playing * | PASS: nothing starts by itself, app opens and plays |
| Swiped away from Recents | FOUND: the sound went on with no app. Fixed, then PASS 4/4, once while loading. |
| Back on the first screen | PASS: keeps playing |
| Android destroys the screen in the background | PASS: keeps playing |
| `owlofi://debug` and `owlofi://scene-preview` * | PASS: both lead to the first screen |
| `Copy diagnostics`, pasted into a message | PASS |
| 360 dp wide with 200% text: home, player, settings * | PASS |

Two attempts at the 1-hour run were cut short: one to look into swiping away, one because the computer shut down after 20 minutes.

Not tested: a real phone, headphones and Bluetooth, TalkBack, battery, a full night, and how anything sounds.

### 2026-12-29/30 — Sprint 7 (clean emulator, Android 17, no audio output, NOT a real phone)

Development build with the **pretend shop**. No RevenueCat key was available, so nothing here tests the real store.

| Check | Result |
|---|---|
| Preview of a Pro window | PASS: stopped by itself about 60 s after it started, then "That was the preview" |
| Failed and cancelled purchase | PASS: a clear message; nothing after a cancel |
| Payment waiting for approval, app restarted, then approved | PASS: opens by itself |
| Buying while a preview plays | PASS: still playing 75 s later |
| Plan ends during Sleep | PASS: goes on playing, "Back to music" still there |
| Next start after the plan ended | PASS: 60-second preview again |
| Offline with a saved purchase | PASS: windows stay open |
| Trial reminder | PASS: set for January 3 at 20:00 for a trial ending January 5, still there after a restart, removed when the plan is cancelled, opens the Pro screen when tapped. Shown by forcing the job, not by waiting. |
| Notifications not allowed | PASS: says it cannot remind, and the button asks Android |
| Back from the Pro screen | FOUND: left the app. Fixed, then PASS. |
| 360 dp wide with 200% text, Pro screen | First part readable; the rest was not looked at |

Release build without a key:

| Check | Result |
|---|---|
| APK size (arm64 + x86_64) | 90.1 MB, measured (was 87.3 MB) |
| First start | 0.49 s (`TotalTime`) |
| Every window plays in full, no Pro labels | PASS |
| `owlofi://pro` and `owlofi://demo-store` | PASS: both lead to the first screen |
| `release:check` | PASS; with `--store` it fails, as it should |
| Bundling with a made-up `test_` key | PASS: stops with an error |
| Swiped away from Recents | PASS 2/2 when the app was really closed; two other swipes missed |

Not tested: RevenueCat, Google Play, a real phone, TalkBack, iOS.

### 2026-12-30 — Sprint 8 (clean emulator, Android 17, no audio output, NOT a real phone)

| Check | Result |
|---|---|
| Android project made again from nothing, then `.aab` built | PASS: 88.6 MB with code maps, version from `app.json`, signed with a throwaway key |
| `release:check --store` on that bundle, and on an `.apk` | PASS, and refused as it should |
| Target API 36, 16 KB pages (58 native libraries in the Sprint 7 APK) | PASS |
| Release build with a **made-up** store key | RevenueCat's SDK starts in the shrunk build, only after the Pro screen is opened. It is refused, the app says the store did not answer, and the preview goes on playing. |
| Real 30-minute Drift in that build | PASS: "Only the rain now" |
| Beta APK without a key, built last | 90.1 MB, debug key, every window plays in full |

The throwaway key and its bundle were deleted. Not tested: a real store key, Google Play, a real phone. The screenshots still show small system icons in the status bar.
