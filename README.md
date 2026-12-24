# 🐾 Purrventory

A cat-themed list of the food at home: what there is, where it is, when it goes off (also once opened), and who had it last. Made for a home of two, one with an Android phone and one with an iPhone.

**Use it:** <https://ogrimm26.github.io/purrventory/>. Open it on your phone and put it on the home screen. [docs/INSTALL.md](docs/INSTALL.md) shows how, on both phones.

Built with Expo (SDK 58), React Native, expo-router and expo-sqlite. One codebase makes the website, the Android app and the iPhone app.

## What it does

- **Home:** your cat's mood says how the food is doing. What needs eating is at the top, with ideas for using it up. Swipe gone-off food away, or throw it all out in one go. Hold a finger on any food for quick actions.
- **Add:** bought or made, where it went, how much, and the date on the pack. No date? Purrventory guesses one and asks you to check. It says so if you already have some.
- **Eat by:** the date on the pack, or the days it keeps once opened, whichever comes first.
- **Shopping:** the shopping list, and "do we have it?" for standing in the shop. It knows English, Hindi and Marathi names. What you bought is put away in one go.
- **Places:** shelves, drawers and boxes, inside each other.
- **Cats:** the two of you, looks, sounds, vibration (not in iPhone browsers or Firefox), reminders (in the phone apps), sharing and backup.

## Where the list lives

On the phone. It works without signal.

- **One list on both phones:** each phone keeps the full list and passes its changes on through a free database of your own, scrambled so that only your two phones can read it. Set it up once: [docs/SHARING.md](docs/SHARING.md).
- **Backup:** Cats › **Save a copy** makes a file with everything. **Bring back a copy** adds what is missing.

Clearing the browser's data, or removing the app, removes the list on that phone. Save a copy first.

## Work on it

```bash
npm install
npm run web             # in a browser
npx expo start          # on a phone, with Expo Go
```

Before every change goes in:

```bash
npm test
npm run typecheck
npm run lint
```

A push to `main` publishes the website (`.github/workflows/deploy-web.yml`). `npm run build:web` makes the same build in `dist/`, and `npm run build:preview` one that runs from any folder.

**The website without signal:** `scripts/build-sw.mjs` writes `sw.js` after each build. It saves the whole app when a version arrives, and the next opening uses it. An open page is never reloaded for it.

## Where things are

```
src/app/       the screens (expo-router)
src/ui/        theme and shared parts
src/db/        tables, queries, the shopping list, backup; every write goes through write()
src/domain/    plain logic: dates, freshness, food names, meal ideas, merging
src/sync/      one list on both phones
src/cats/      the cats: drawings, moves, moods
scripts/       art, icons, sounds, and the web build's extras
tests/         node --test
docs/          installing, sharing, decisions
```

## Art

The cats are cut from the owner's own sprite sheet and recoloured for nine coats (`scripts/build_cats.py`, `scripts/build_rigs.py`). Food and action icons are from [OpenMoji](https://openmoji.org), [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Everything else is in [CREDITS.md](CREDITS.md).

## Copyright

Copyright (c) 2026 ogrimm26. All rights reserved. The code is here to look at, not to reuse: see [COPYRIGHT.md](COPYRIGHT.md).
