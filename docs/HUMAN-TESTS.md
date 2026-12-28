# Human Tests Checklist

Items below require manual testing by a human on a real Android device (and audio listening where specified). AI must NOT check these off.

## Sprint 0: Nền móng

- [ ] Build development build (via `npx expo run:android` or EAS build) and install on a real Android phone (or emulator for initial smoke check, then real phone).
- [ ] Launch app on real Android phone — confirm app opens without crashing and displays "Owlofi" + "Test tone" button.
- [ ] Tap "Test tone" — confirm a gentle 1-second tone is heard cleanly through phone speaker / headphones.
- [ ] (Optional re-check) Inspect merged `AndroidManifest.xml` in build output to confirm `android.permission.RECORD_AUDIO` is absent.

## Sprint 1: Lõi âm thanh 3 lớp

- [ ] On a real Android phone with headphones, start `Rain on the Window` and listen for at least 10 minutes: confirm no audible seam/click at the loop point of the pad (40s) and rain ambience (60s).
- [ ] Confirm automatic track rotation (every ~42-46s with placeholders) and the "Next track" button crossfade smoothly (~6s) with no drop/silence and clearly distinct placeholder tracks.
- [ ] Drag each of the 3 sliders (Music, Pad, Rain ambience) rapidly up and down: confirm smooth volume transitions with no crackling or zipper noise.

## Sprint 2: Chạy cả đêm (Gate 1 — MUST PASS on real Android phone before Sprint 3)

See full step-by-step instructions and `adb` commands in `docs/OVERNIGHT-TEST.md`.

- [ ] First-play notification permission: verify 1-sentence explanation appears before OS prompt; verify denying permission still allows playback; verify media notification shows Play/Pause + scene name + mode name (no seek controls) and stays 2-way synced with app UI.
- [ ] 30 minutes with screen locked and charger unplugged: audio keeps running and `Track switches` increases (automatic track rotation works under lock screen).
- [ ] Incoming phone call / audio interruption: audio pauses (`interrupted`), resumes automatically only when OS allows and user did not press Pause/Stop during interruption.
- [ ] Unplug wired headphones / disconnect Bluetooth earbuds: audio pauses immediately and phone speaker makes NO sound. (**Note:** if `routeChange` does not fire on Android without `inCommunication`, log FAIL in `docs/TEST-LOG.md` so we add an Android `ACTION_AUDIO_BECOMING_NOISY` Expo module.)
- [ ] 1-hour sleep timer: fades smoothly over final 60s, dismisses media notification, returns to `idle`, logs reason `timer`.
- [ ] Swipe Owlofi away from Recents: stops completely with no lingering foreground service.
- [ ] **GATE 1:** Two consecutive nights, each at least 7 hours on a real Android phone, without stopping unexpectedly. Record both nights in `docs/TEST-LOG.md`.

## Sprint 3: Chill, Sleep and Drift

- [ ] Turn on `Fast preview`, press Play, then `I'm going to bed`: over 60 seconds you hear music, then pad, then only rain, in that order.
- [ ] After the music is gone, press `Back to music`: it fades in over about 5 seconds without a click.
- [ ] Turn `Fast preview` off and run a real 30-minute Drift with the screen locked: nothing startles you.
- [ ] Pause during Drift, wait 10 minutes, resume: it continues from the same place with no jump.
- [ ] Listen for at least 30 minutes, then press Pause and Stop: both fade out softly over about 1 second.
- [ ] One full night in Sleep mode: the rain is still playing in the morning.

## Sprint 4: Interface

- [ ] Close the app, open it, tap a window once: sound starts with no other tap.
- [ ] Give the phone to someone who has never seen Owlofi and say "you want to sleep now": they find `I'm going to bed` without help.
- [ ] Turn on TalkBack: pick a window, go to bed, change a level, set the timer, and stop from the dark screen.
- [ ] Set text size to 200%: everything can be read and reached (screen width 360 dp if possible).
- [ ] In a dark room, leave the player in Sleep for 20 seconds: the clock is dark enough. Touch once: it only brightens.
- [ ] Turn on "Remove animations" on the phone: the rain stands still.
- [ ] Repeat the 30-minute locked-screen test from Sprint 2.

## Sprint 5: Four windows

- [ ] Open `Settings`, then `Scene art preview` (development build): all four scenes look right, and nothing important is cut off at the sides.
- [ ] Watch the train and the city for 4 minutes each: they slide smoothly, with no visible seam or jump.
- [ ] Step through Drift 0% to 100% in a dark room: every scene gets calmer and darker, and nothing catches the eye.
- [ ] Turn on "Remove animations" on the phone: all scenes stand still.
- [ ] After adding real music: listen to all 12 tracks, 4 pads and 4 ambiences to the end, and across the loop point.
- [ ] Switch between windows: they feel equally loud.
- [ ] Listen to one full Drift in each of the four windows.
- [ ] On a phone, time from tapping a window to hearing sound (write it down).
