# Google Play, step by step

Everything here is done by the owner in Play Console. The rules were read on Google's own pages on 2026-12-30 (links at the end). Google changes them often, so if a form asks something different, trust the form.

Files to upload are in `store/listing/en-US/`. `npm run store:check` says what is still missing.

## Before you start

- [ ] Real music and sounds with licences. All 20 files are still placeholders. The store texts promise piano, guitar, strings and slow jazz, so listen first and correct the texts if the music is different.
- [ ] Gate 1: two nights on a real phone. Google also asks testers how the app behaves.
- [ ] Look for "Owlofi" in the trademark registers of the countries you will sell in, and in Google Play itself.
- [ ] A contact address you are happy to make public. Put it in `src/contact.ts` and in the privacy policy.
- [ ] Read `store/privacy-policy.html`, fill in the blanks, and put it on a public web page. Read the texts in the app too (`strings.legal`). All of them are AI drafts, not legal advice.

## 1. The upload key

```powershell
node scripts/make-upload-key.mjs
```

It writes `upload-key.jks` and `upload-key.properties` (the password) to `.owlofi` in your home folder. Release builds use them by themselves from then on.

**Back up both files the same day**, in a password manager or on an encrypted USB stick, and check that you can open the copy. Never put them in git or send them by chat.

There are two keys. Google keeps the *app signing key* that phones check. Yours is only the *upload key*, which shows Google that a file comes from you. If you lose it, the account owner can ask for a reset under Play App Signing. No user is affected, but you cannot publish updates until it is done.

Testers who have the beta you sent by hand must uninstall it first, because it is signed with another key.

## 2. Account and app

1. Create the developer account and pay the fee. For a personal account Google checks your identity.
2. **Create app**: name `Owlofi: Night Lofi & Rain`, language English (United States), type App, and Free. An app with purchases inside is still "Free", and a paid app is something else.
3. Fill in the payments profile, tax and bank details. Without them, products cannot be sold.
4. Accept Play App Signing with a key made by Google.

## 3. The first file, for internal testing

Products can only be made after Google has seen a build that can sell.

1. Build the bundle:
   ```powershell
   cd android
   .\gradlew.bat bundleRelease -PreactNativeArchitectures="armeabi-v7a,arm64-v8a,x86_64"
   ```
2. Upload `android/app/build/outputs/bundle/release/app-release.aab` to **Internal testing** and add yourself as a tester. This first one may be built without a store key: nothing is sold yet.
3. Create the products and connect RevenueCat: `docs/PAYMENTS-SETUP.md`, section 2.
4. Raise `versionCode` in `app.json` by 1, build again with the `goog_...` key, and check it:
   ```powershell
   npm run release:check -- android/app/build/outputs/bundle/release/app-release.aab --store
   ```
5. Upload it and install it **from Google Play**. Buy, cancel, restore and let a trial run out with a licence tester account.

Every upload needs a higher `versionCode`. `version` is what people see.

## 4. App content: prepared answers

Compare every answer with the app you upload.

### Privacy policy
The public address of `store/privacy-policy.html`.

### Ads
No, the app has no ads.

### App access
All functionality is available without a login. Add this note for the reviewer:

> No account is needed. "Rain on the Window" is fully open. The other three windows play a 60-second preview and open fully with the subscription or the one-time purchase, which can be tested with a licence tester account.

### Content rating
Category: the general one for apps that are not games or social networks. Violence, sexuality, language, drugs, gambling: none. Users cannot talk to each other or share anything. No location is shared. The app **does** sell digital goods.

### Target audience
18 and over. It is made for adults, and this keeps the rules for children's apps out of the way.

### Health apps
Every app has to answer this, even one with no health features. Suggested answer: **Health and fitness > Sleep Management**.

This is a judgement, not a rule Google states. Its description of that category is about improving and tracking sleep, and it mentions "features for relaxation, such as sounds". Owlofi tracks nothing, but its main feature is sound for falling asleep, so saying "no health features" could look like hiding something. Do not choose Medical Device. The texts promise no effect on health, and they have to stay that way.

### Data safety
For a build **with** Owlofi Pro:

| Question | Answer |
|---|---|
| Does the app collect or share user data? | Yes, it collects. It does not share: RevenueCat works for you as a service provider. |
| Is all of it encrypted in transit? | Yes |
| Can users ask for deletion? | Yes, by email. RevenueCat lets you delete a customer in its dashboard. |
| Can users create an account? | No |

| Data type | Collected | Required | Purpose |
|---|---|---|---|
| Financial info > Purchase history | Yes, not ephemeral | Yes | App functionality, Analytics |
| Location > Approximate location | Yes, the country from the IP address | Yes | App functionality, Analytics |
| Device or other IDs | Yes, the random RevenueCat ID | Yes | App functionality |
| Everything else | No | | |

The first two rows follow RevenueCat's own guide. The third is a careful choice: Google does not say how to declare a random app ID, and declaring it is safer than leaving it out. Volume levels, the last window and the playback log never leave the phone, so they are not declared.

### Foreground service
The form asks because the app uses `FOREGROUND_SERVICE_MEDIA_PLAYBACK`. Choose **Media playback**.

What it is for:

> The user taps a window and Owlofi plays music and nature sounds. People listen while they fall asleep, with the screen off, for up to a whole night. The service keeps this sound playing and shows Play and Pause controls in the notification. It starts only after the user taps Play and ends when the user stops it, when the timer they set runs out, or when they close the app.

If the system delays or interrupts it:

> Starting late would leave the user waiting in silence after tapping Play. Interrupting it stops the sound in the middle of the night, which is likely to wake a sleeping user, and makes the app useless for its main purpose.

Video, about 45 seconds. Record the phone screen, upload it as an unlisted video, and paste the link:

1. Open Owlofi. It is silent. Wait two seconds so that this is clear.
2. Tap **Rain on the Window**. The sound starts.
3. Press Home. The sound goes on. Pull down the notifications and show the Owlofi controls.
4. Turn the screen off for five seconds. The sound goes on.
5. Turn it on, tap Pause and then Play on the lock screen.
6. Go back to the app, open **Sound and timer**, choose 1 hour, close it, and pause.

The sound has to be heard in the video.

### AI-generated content
Google's policy is about apps that let people create content with AI, and it leaves out apps that only contain such content. Owlofi creates nothing, so there should be nothing to declare. If a form asks whether the app contains content made with AI, answer truthfully: the drawings and texts were made with AI help, and so was the music if you use ACE-Step. Name the tool in the sound credits in either case.

### Other questions
Government app: no. Financial features: none. News: no. Advertising ID: not used, and the app does not ask for that permission.

## 5. Store page

| Field | File |
|---|---|
| App name | `title.txt` |
| Short description | `short-description.txt` |
| Full description | `full-description.txt` |
| Icon, 512 x 512 | `icon.png` |
| Feature graphic, 1024 x 500 | `feature-graphic.png` |
| Phone screenshots | `screenshots/` |
| What's new | `release-notes.txt` |

Category: Music & Audio. The six pictures and the idea behind each:

| # | Shows | Caption, if you add one |
|---|---|---|
| 1 | Rain on the Window, playing | Night music, one tap away |
| 2 | Sleep, the music thinning out | Tap "I'm going to bed" |
| 3 | Only the rain is left, eyes closed | It fades into rain |
| 4 | The list of windows | Four windows, four kinds of night |
| 5 | Sound and timer | Your own mix, and a timer |
| 6 | Campfire | A low fire until morning |

Do not write "best", "#1", "free" or "new" on pictures, and do not invent reviews or numbers.

## 6. Closed test, then launch

A personal account made after November 13, 2023 needs at least **12 testers who stay opted in for 14 days in a row** before it can ask to go live. Someone who leaves and comes back starts their 14 days again, so invite 15 to 20 people.

1. Create a **Closed testing** track, add the testers' Google addresses, and send them the link. Each has to accept and install from Google Play.
2. Send them `docs/BETA-GUIDE.md`, with the part about opening a file replaced by the link.
3. Write down what they say and what you change. After 14 days, choose **Apply for production**. Google asks:
   - how you found testers, whether they used every part of the app, and what they told you
   - who the app is for and what makes it useful
   - what you changed after the test, and how you decided it was ready
4. The answer usually comes within 7 days.
5. Start production with a small share of users, for example 20%, and look at **Android vitals** before raising it.

Android also began to require verified developers in some countries in September 2026. Google Play registers almost all of its apps by itself. Look in Play Console whether Owlofi is one of them.

## Checked for this build

| Requirement | State |
|---|---|
| Target API level: 36 for new apps since August 31, 2026 | 36 |
| 16 KB memory pages | All native libraries pass |
| 64-bit | Yes |
| Permissions | Background playback, internet, network state, notifications, start after restart, billing. No microphone, storage, location or advertising ID. |

## Google's pages

- Target API level: https://support.google.com/googleplay/android-developer/answer/11926878
- Testing for new personal accounts: https://support.google.com/googleplay/android-developer/answer/14151465
- Health apps: https://support.google.com/googleplay/android-developer/answer/14738291
- Data safety: https://support.google.com/googleplay/android-developer/answer/10787469 and RevenueCat's guide: https://www.revenuecat.com/docs/platform-resources/google-platform-resources/google-plays-data-safety
- Foreground services: https://support.google.com/googleplay/android-developer/answer/13392821
- AI-generated content: https://support.google.com/googleplay/android-developer/answer/14094294
- Subscriptions: https://support.google.com/googleplay/android-developer/answer/9900533
- Store page texts and pictures: https://support.google.com/googleplay/android-developer/answer/9898842 and https://support.google.com/googleplay/android-developer/answer/9866151
- Signing: https://support.google.com/googleplay/android-developer/answer/9842756
- 16 KB pages: https://developer.android.com/guide/practices/page-sizes
- Developer verification: https://developer.android.com/developer-verification
