# Getting Purrventory onto your phones

There are three ways to run it. Each phone keeps its own data, in the app's storage on that phone.

## A. Try it today on both phones: Expo Go (free, needs the laptop)

1. Make a free account at expo.dev. Install **Expo Go** from the Play Store or App Store.
2. On the laptop, in the repo: `npm install`, then `npx expo login`, then `npx expo start`.
3. Put the phones on the **same Wi-Fi** as the laptop.
   - Android: open Expo Go and scan the QR code.
   - iPhone: scan the QR code with the Camera app. The iOS version of Expo Go also asks you to sign in to the same Expo account.

Limits: the laptop has to be running `expo start` every time you use it, so this is for trying it out, not daily use. Also, the **store version of Expo Go only supports one SDK at a time**. Late in 2026 the App Store version was still on SDK 57 while this project is on SDK 58. If Expo Go says the project is incompatible, the project can be moved to the matching SDK.

## B. Real app on Android (free, recommended)

A standalone app with its own icon. No laptop needed afterwards, and it works offline.

```bash
npx eas-cli@latest login
npx eas-cli@latest build -p android --profile preview
```

The build runs in Expo's cloud (free tier) and finishes with a link and QR code. Open it on the Android phone, download the **.apk**, and allow "install unknown apps" for the browser when asked. If Play Protect warns about an unknown app, choose **Install anyway**. You built it, so it's safe.

Later versions install over the top and **keep your data**, because Expo reuses the same signing key.

## C. Real app on iPhone (the awkward one)

Apple doesn't allow installing apps from a link without one of these:

| Route | Cost | Catch |
|---|---|---|
| **Apple Developer Program** + `eas build -p ios --profile preview` (ad hoc) | US$99/year | Register the iPhone first (`npx eas-cli@latest device:create`) and turn on **Developer Mode** (Settings › Privacy & Security). Builds then install from a link like the Android one. |
| **A Mac with Xcode** + a free Apple account: `npx expo run:ios --device` | Free | The app **expires after 7 days** and has to be reinstalled from the Mac. Data survives a reinstall over the top. |
| **Expo Go** (option A) | Free | Needs the laptop running |

## Your data
- It lives inside the app on each phone. **Uninstalling the app deletes it.** Installing a newer version over the top keeps it.
- A backup/export button is on the roadmap.
