# Getting Purrventory onto your phones

## 1. The website on the home screen (start here)

Free, two minutes, both phones. It opens like any other app and works without signal.

**Android**

1. Open <https://ogrimm26.github.io/purrventory/> in Chrome.
2. On the **Cats** tab, tap **Put it on my home screen**. No button? Chrome's menu (⋮) › **Add to Home screen** › **Install**.

The app and Chrome share one list, so nothing is lost. Only one of them can be open at a time. The other says so and offers **Use it here**.

**iPhone**

1. Open <https://ogrimm26.github.io/purrventory/> in Safari.
2. Tap **Share**, then **Add to Home Screen**. (No Share button? Look behind the three dots.)
3. Open it from the home screen and set it up **there**. The home-screen app keeps its own list, separate from Safari's.

Sharing a list? Make the icon from the invite's page, or from Cats › **Make the icon** if you joined in Safari: it opens with the shared list in it.

Already added food in Safari? Tap Cats › **Save a copy** first, then in the new app Cats › **Bring back a copy**.

**What the website can't do:** remind you when it is closed. The phone apps below can.

**New versions** arrive by themselves. You get one the next time you open the app after it says so.

## 2. A real Android app

Free, with reminders. You need a computer once, and a free account at [expo.dev](https://expo.dev). In this project's folder:

```bash
npm install
npx eas-cli@latest login
npx eas-cli@latest build -p android --profile preview
```

It is built on Expo's computers and ends with a link. Open the link on the phone, download the file and install it. Android asks you to allow apps from the browser, and may warn about an unknown app: it is the one you just built.

Build again for a new version and install it over the old one. Your list stays.

The Android app starts with a list of its own. Bring yours over with **Save a copy** and **Bring back a copy**, or an invite if you share.

## 3. A real iPhone app

Apple wants one of these:

| Way | Cost | Catch |
|---|---|---|
| Apple Developer Program, then `npx eas-cli@latest device:create` and `npx eas-cli@latest build -p ios --profile preview` | US$99 a year | Turn on Developer Mode on the phone (Settings › Privacy & Security) |
| A Mac with Xcode: `npx expo run:ios --device` | Free | Stops working after 7 days, until you install it again |

For most people the website on the home screen is enough.

## One list on both phones

Each phone has its own list until you share: [SHARING.md](SHARING.md).

## Keep it safe

- Removing the app, or clearing the browser's data, removes the list on that phone.
- Cats › **Save a copy** makes a file you can keep anywhere. Do it now and then, and before you change phones.
- Private windows can't keep a list.
