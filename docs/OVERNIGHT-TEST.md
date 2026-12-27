# Overnight Playback & Background Test Guide (Sprint 2 — Gate 1)

> **Gate 1 rule (`sprint-2-chay-ca-dem.md`):** Do not proceed to Sprint 3 until Owlofi passes **two consecutive nights (>= 7 hours each)** on a **real Android phone** without stopping unexpectedly. Emulator checks are useful for smoke testing `adb` / services, not a substitute for real-phone overnight verification.

## 1. Device Battery & Background Settings

### Stock Android / Pixel / Android Emulator (API 37.0 — `Medium_Phone_API_37.0`)
1. Open **Settings -> Apps -> Owlofi -> App battery usage**.
2. Toggle **Allow background usage** ON, then tap it and select **Unrestricted** (for overnight reliability testing; also test default **Optimized** mode to see if the foreground `mediaPlayback` service survives Doze on its own).
3. Open **Settings -> Apps -> Owlofi -> Notifications** and confirm notifications are **Allowed** (to verify the media playback notification; also test **Denied** once to verify audio still plays).

### Common Real-Phone OEM Settings (when moving from emulator to physical phone)
- **Samsung (One UI):** Settings -> Apps -> Owlofi -> Battery -> **Unrestricted**; Settings -> Battery -> Background usage limits -> add Owlofi to **Never auto sleeping apps**.
- **Xiaomi / Redmi / Poco (MIUI / HyperOS):** Settings -> Apps -> Manage apps -> Owlofi -> Battery saver -> **No restrictions**; lock Owlofi in Recents.
- **Oppo / Realme / OnePlus (ColorOS / OxygenOS):** Settings -> Apps -> Owlofi -> Battery usage -> enable **Allow foreground activity** and **Allow background activity**.

## 2. Pre-Overnight Functional Checks (Real Phone)

1. **First-play notification permission:**
   - Fresh install -> tap **Play**.
   - Confirm one-sentence explanation appears before the OS permission dialog.
   - Test denying permission once: confirm audio still starts playing.
   - Re-enable notifications for the remaining tests.
2. **Media notification controls & 2-way sync:**
   - Start playback -> pull down notification shade.
   - Confirm title shows scene name (`Rain on the Window`), subtitle shows mode (`Chill`), and **Play/Pause** works in sync with the in-app status.
   - Confirm seek/scrub and skip buttons are disabled.
3. **30-minute lock-screen check (unplugged):**
   - Unplug USB/charger, start playback, lock screen, leave for 30 minutes.
   - Verify audio never stops and `Track switches` in the app increases (tracks rotated while locked).
4. **Incoming call / audio interruption:**
   - Call the phone (or play a YouTube video) while Owlofi is playing.
   - Confirm Owlofi pauses (`interrupted`).
   - Hang up the call -> confirm Owlofi resumes automatically (only when the OS grants `shouldResume: true` and you did not press Stop/Pause during the call).
   - Repeat, but press **Stop** or **Pause** in Owlofi during the interruption -> hang up -> confirm Owlofi stays stopped/paused.
5. **Headphone unplug / Bluetooth disconnect (critical risk check):**
   - Plug in wired headphones or connect Bluetooth earbuds, start playback.
   - Unplug headphones / turn off Bluetooth.
   - **Expected:** audio pauses immediately; phone speaker must NOT make sound.
   - **Known Sprint 2 risk:** `react-native-audio-api`'s `routeChange` on Android may not fire outside `inCommunication` mode. If unplugging headphones on your real phone does NOT pause playback, record `FAIL` in `docs/TEST-LOG.md` and report back so we can add the dedicated Android `ACTION_AUDIO_BECOMING_NOISY` Expo local module (never enable `inCommunication`).
6. **1-hour sleep timer:**
   - Set Sleep timer to **1h**, press **Play**, note `Ends at`.
   - Confirm gentle 60-second fade-out into silence at `Ends at`, notification dismissed, app returns to `idle`, and Overnight log shows reason `timer`.
7. **Swipe away from Recents:**
   - Start playback, swipe Owlofi away from the Recents switcher.
   - Confirm audio stops completely and no lingering foreground service remains.

## 3. Useful `adb` Diagnostic Commands

Replace `adb` with `"$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe"` if `adb` is not in your `PATH`.

```powershell
# 1. Check connected device/emulator
adb devices

# 2. Inspect Owlofi foreground service (verify CentralizedForegroundService is running with mediaPlayback)
adb shell dumpsys activity services com.openidear.owlofi

# 3. Inspect active media session & playback state
adb shell dumpsys media_session | Select-String -Pattern "com.openidear.owlofi|PlaybackState|metadata" -Context 2,4

# 4. Inspect audio focus holders
adb shell dumpsys audio | Select-String -Pattern "com.openidear.owlofi|Audio Focus" -Context 1,5

# 5. Simulate Android Doze (unplug battery status first, then force idle)
adb shell dumpsys battery unplug
adb shell dumpsys deviceidle force-idle
# Check Doze state (should report IDLE)
adb shell dumpsys deviceidle get deep
# Leave playing 10-15 minutes, verify audio continues and track switches happen, then restore:
adb shell dumpsys deviceidle unforce
adb shell dumpsys battery reset

# 6. Capture logs if playback stops overnight
adb logcat -d -v time | Select-String -Pattern "owlofi|audioapi|AudioManager|MediaSession|ActivityManager" > overnight-logcat.txt
```

## 4. Two-Night Gate 1 Protocol

For **two consecutive nights** on a real Android phone:
1. Unplug charger (or note battery level before sleep).
2. Open Owlofi, set Sleep timer to **Off**, start `Rain on the Window`, lock screen, and sleep (>= 7 hours).
3. In the morning:
   - Check whether audio is still playing before unlocking.
   - Open Owlofi and inspect **Recent overnight logs** (startedAt, endedAt, reason, trackSwitches).
   - If it stopped early, note the last heartbeat time (`endedAt` with reason `unknown` means the OS killed the process around that timestamp) and capture `adb logcat` immediately.
   - Record full results in `docs/TEST-LOG.md` and check off `docs/HUMAN-TESTS.md`.
