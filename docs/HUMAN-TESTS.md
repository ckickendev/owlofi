# Human Tests Checklist

Items below require manual testing by a human on a real Android device (and audio listening where specified). AI must NOT check these off.

## Sprint 0: Nền móng

- [ ] Build development build (via `npx expo run:android` or EAS build) and install on a real Android phone (or emulator for initial smoke check, then real phone).
- [ ] Launch app on real Android phone — confirm app opens without crashing and displays "Owlofi" + "Test tone" button.
- [ ] Tap "Test tone" — confirm a gentle 1-second tone is heard cleanly through phone speaker / headphones.
- [ ] (Optional re-check) Inspect merged `AndroidManifest.xml` in build output to confirm `android.permission.RECORD_AUDIO` is absent.
