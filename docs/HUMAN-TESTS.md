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
