# 🐾 Purrventory

A cute, cat-themed food inventory for our home. It tracks what we have, where it is, when it expires (including after opening), and who used it last.

Built with **Expo (SDK 58) + React Native + expo-router + expo-sqlite**, so it runs on both Android and iPhone from one codebase. All data stays on the phone.

## What it does (v0.1, milestone M1)

- **Home ("The Cat's Report")**: your cat's mood shows the worst freshness in the house (😺 fresh → 😼 use soon → 🙀 today → 😿 expired). Lists *Eat me first*, *Opened* and *Running low*.
- **Add**: you bought it or made it (prep/leftovers), with category, location, amount, bought/made date, printed expiry, opened, and how many days it's good for once open. Names autocomplete from past items, and you get a warning if you **already have one**.
- **Eat-by date** = earliest of the printed date and *(opened or made date + days good once open)*.
- **Item page**: one-tap *used some / how much is left*, *opened today*, *move*, *all gone*, *threw it out*, *bought another*. Every action records **who** and **when** (shown with their cat).
- **Search ("Do we have…?")**: the shop-aisle screen. No match → "safe to buy!"
- **Places**: nested hiding spots (Fridge › Door, Kitchen shelves › Spice rack…). You can add, rename and remove them.
- **Cats**: two household members, each with a cat coat, and a "this phone is me" setting. Cats are animated: they blink, twitch their ears, move according to their mood, and you can tap them to pet them.
- **Put it back**: "I used some" asks how much is left, then where you put it back. The location and who/when are saved together.

## Web preview

A web build runs as a private page on claude.ai (see `scripts/prepare_preview.py`, `npm run build:preview`). Data stays in that browser. It's for trying things out; the phone app is the real thing.

## Install on your phones

See **[docs/INSTALL.md](docs/INSTALL.md)**. Android can be a real installable app for free. iPhone needs Expo Go, a Mac, or the paid Apple Developer Program.

## Run it (development)

```bash
npm install
npx expo start          # scan the QR code with Expo Go (Android) or the Camera app (iPhone)
npm run web             # or try it in a browser
```

Checks:

```bash
npm test                # date/expiry unit tests (node --test)
npm run typecheck
```

## Cat artwork

The cats are original and generated from code in `src/cats/catSvg.ts`: 9 coats × 7 faces, plus blink and ear-twitch frames. The app renders the SVGs directly. To regenerate the app icon, splash, favicon and `art/cats-preview.png`:

```bash
pip install cairosvg pillow
npm run art
```

To add a coat, add an entry to `COATS`.

## Layout

```
src/app/          screens (expo-router): (tabs)/index, search, places, cats; add, item/[id], place/[id], onboarding
src/db/           schema + migrations (sync-ready UUIDs, updated_at, soft deletes, event log), queries, change bus
src/domain/       pure logic: dates, eat-by, freshness, categories (unit-tested)
src/cats/         cat SVG generator
src/ui/           theme + shared components
scripts/          art export / rendering
tests/            node --test unit tests
```

## Roadmap

See `docs/DECISIONS.md` for decisions and next milestones. Next up: deciding how to share data between the phones without a cloud (see M2).

## Credits

Food, category and action icons by [OpenMoji](https://openmoji.org), the open-source emoji and icon project. License: [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). See [CREDITS.md](CREDITS.md).
