# Build & Environment Guide (Windows)

This project requires a **development build** (`expo-dev-client`). Do **not** use Expo Go because `react-native-audio-api` contains native C++ / Android / iOS code.

## 1. Windows Environment Setup

Required tools:
- **Node.js** (LTS / v20+) and **Git**
- **FFmpeg** (used by `scripts/prepare-audio.mjs` and `scripts/check-audio.mjs`):
  ```powershell
  winget install -e --id Gyan.FFmpeg
  ```
- **Android Studio + Android SDK** (for local Android builds and `adb`):
  - Ensure `ANDROID_HOME` points to `%LOCALAPPDATA%\Android\Sdk`
  - Add `%LOCALAPPDATA%\Android\Sdk\platform-tools` to your User `PATH` so `adb devices` works from any terminal
  - In Android Studio -> SDK Manager -> SDK Tools, install **NDK (Side by side)** and **CMake** (needed by `react-native-audio-api` native C++ build)
- **JDK 17** (recommended for React Native / Gradle on Windows):
  ```powershell
  winget install -e --id EclipseAdoptium.Temurin.17.JDK
  ```
  Set `JAVA_HOME` to the installed JDK 17 directory and ensure `%JAVA_HOME%\bin` is in `PATH`.

Verify in a fresh PowerShell window:
```powershell
node -v
git --version
java -version
adb devices
ffmpeg -version
```

## 2. Option A: Local Build (`npx expo run:android`)

Best when you have Android SDK + JDK + NDK installed locally and a phone (USB debugging on) or Android Emulator attached.

1. Connect your Android phone with **USB Debugging** enabled (or start your Android Emulator), then verify:
   ```powershell
   adb devices
   ```
2. Build and install the development build:
   ```powershell
   npx expo run:android
   ```
   On subsequent runs when native code has not changed, just start Metro:
   ```powershell
   npx expo start --dev-client
   ```

> **Windows `MAX_PATH` (260-character) tip for CMake / Ninja:** If the project path is long (for example under `OneDrive\Documents\workspace\owlofi`), Ninja may fail with `Filename longer than 260 characters` during C++ builds (`react-native-audio-api`, `react-native-reanimated`, `react-native-worklets`). Either keep the repo in a short path (e.g. `C:\owlofi`), enable Windows Long Paths, or set a short `buildStagingDirectory` (e.g. `%USERPROFILE%\.c`) with `-DCMAKE_OBJECT_PATH_MAX=240` (220 is too short for `arm64-v8a` release builds) in `android/build.gradle` before running Gradle.

## 3. Option B: Cloud Build (EAS Build)

Best if you do not want to compile native C++/Gradle locally on Windows (or when building for iOS without a Mac).

1. Install EAS CLI and log in (requires your own Expo account):
   ```powershell
   npm install -g eas-cli
   eas login
   ```
2. Configure EAS once (creates `eas.json`):
   ```powershell
   eas build:configure
   ```
3. Build an Android development APK in the cloud:
   ```powershell
   eas build --profile development --platform android
   ```
4. Download the resulting `.apk` on your Android phone (or install via `adb install <file>.apk`), then run Metro locally:
   ```powershell
   npx expo start --dev-client
   ```

## Adding real recordings

1. Put WAV files in `audio-source/<scene>/`, named `music-1.wav`, `music-2.wav`, `music-3.wav`, `pad.wav` and `ambience.wav`. Scenes: `rain-window`, `last-train`, `campfire`, `city-2am`. The folder is ignored by git and never goes into the app. Missing files keep their placeholder.
2. In the same scene folder, add `credits.json` with one entry per file:
   ```json
   {
     "music-1": { "name": "Track name", "source": "Tool, date and prompt, or a link", "license": "Licence name" }
   }
   ```
3. Run `node scripts/prepare-audio.mjs`. It reports files that were cut, very quiet, very loud, clipped or have sudden peaks.
4. Run `npm run audio:check`, then listen to every file.

## Release build for testers

1. After changing `app.json`, icons or native packages, run `npx expo prebuild --platform android`. **It deletes `android/` and makes it again**, so the next build takes about half an hour. The short Windows build path is added by `plugins/withShortNativePaths.js`.
2. Build for phones and the emulator:
   ```powershell
   cd android
   .\gradlew.bat assembleRelease -PreactNativeArchitectures="arm64-v8a,x86_64"
   ```
   The file is `android/app/build/outputs/apk/release/app-release.apk`. Leaving out `x86_64` makes it smaller for real phones.
3. Until you have an upload key, this APK is signed with the debug key. That is fine for sending to testers directly. Google Play needs the upload key and a bundle: `docs/PLAY-CONSOLE.md`. Testers then have to uninstall the beta first.

4. Run `npm run release:check -- android/app/build/outputs/apk/release/app-release.apk` before sending it. Keys and store builds: `docs/PAYMENTS-SETUP.md`.

To redraw the icon, the splash image and the store pictures, run `node scripts/make-icons.mjs`.
