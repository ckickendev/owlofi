# Payments setup

What the owner has to do outside the code. The code reads prices and products from the store, so nothing here needs a code change.

## 1. Try purchases without Google (Test Store)

1. Create a project at https://app.revenuecat.com. It comes with a Test Store.
2. Create two products in the Test Store: `pro_yearly` (1 year, 7-day free trial if the form offers one) and `pro_lifetime` (one-time).
3. Create one entitlement with the identifier `pro` and attach both products.
4. Create an offering, make it the current one, and add two packages: **Annual** with `pro_yearly` and **Lifetime** with `pro_lifetime`. The app looks for these package types.
5. Copy `.env.example` to `.env.development.local` and put the Test Store key (`test_...`) in `EXPO_PUBLIC_REVENUECAT_ANDROID_KEY`.
6. Restart Metro with `npx expo start --dev-client --clear` and open the development build.

The Test Store can answer with success, failure or cancel. A one-year plan renews every hour there and stops after five renewals. It has no "waiting for approval", so test that with Google Play.

Without a key the development build uses a pretend shop. `Settings > Demo store` chooses what it answers. It is only for looking at the screens.

## 2. Google Play

Needs the developer account from Sprint 8 and a build uploaded to a test track.

1. In Play Console, create the subscription `pro_yearly` with a yearly base plan and a 7-day free trial for new customers, and the one-time product `pro_lifetime`.
2. In RevenueCat, add a Google Play app with the package `com.openidear.owlofi` and connect it as their guide describes.
3. Add the Google products to the same `pro` entitlement and the same offering.
4. Put the Google key (`goog_...`) in `.env.production.local`.
5. Add your Google account as a licence tester in Play Console, so test purchases cost nothing.

Do not give the yearly plan a paid introductory price or instalments. The app hides an offer whose charge it cannot describe exactly.

## 3. Before sending out a build

| Build | Key | Command |
|---|---|---|
| Beta for friends | none: nothing is sold and every window is open | `npm run release:check -- <file>` |
| Google Play | `goog_...` | `npm run release:check -- <file.aab> --store` (also checks that your upload key signed it) |

Two locks keep a Test Store key out: bundling a release stops with an error, and `release:check` looks inside the finished file. Changing a key makes Gradle bundle again by itself.

## 4. Drafts to read before anyone pays

`strings.legal` in `src/strings.ts` holds the terms and the privacy text shown in the app. They were written by AI and are drafts: read them, have them checked if you can, and add a contact address. Google Play also needs the privacy policy on a public web page (`store/privacy-policy.html`).
