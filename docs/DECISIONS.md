# Decisions & roadmap

## Decisions so far (15 Dec 2026)

| Topic | Decision | Why |
|---|---|---|
| Platforms | One Android phone + one iPhone | Given |
| Stack | Expo SDK 58, React Native, TypeScript, expo-router | One codebase for both phones. Expo Go makes testing on real phones easy, and notifications and camera are better than in a web app |
| Storage | expo-sqlite, on-device | Works offline. Relational data with a "who did what" history |
| Sync-readiness | UUID text keys, `updated_at` on every row, soft deletes, append-only `events` | So M2 sync can merge two phones without collisions |
| Dates | Calendar dates `YYYY-MM-DD`, local time; typed input is **day-first** (DD/MM/YYYY) | Indian convention. UTC-midnight arithmetic means DST never shifts a day |
| Eat-by | `min(printed expiry, opened/made + open-life days)`. "Use soon" = 1–3 days | Opening a pack usually shortens its life |
| Amounts | Fill levels (Full/Half/Low/Almost gone) + optional count | Faster than exact quantities |
| "Used some" | Also marks a sealed item as opened | You can't use what you haven't opened |
| Art (revised 15 Dec) | **Hand-drawn doodle / riso-print style, whole kawaii cats.** Wobbly seeded ink lines, colour printed slightly off-register, big head and small body, dot eyes, hatch-mark blush. A pose per mood: sitting when fresh, loafing and judging when use-soon, fur puffed for today, melted under a rain cloud when expired, curled asleep when empty. 9 coats (stable ids). Head close-ups below 44 px. Picked from three style sketches (pixel / doodle / mochi) | The first set looked generic and machine-made. Doodle chosen by the user |
| Animation (15 Dec) | RN Animated + SVG frame swaps, plus a hand-drawn **line boil** (3 re-seeded wobble frames at ~5 fps on cats ≥ 64 px): an idle motion per mood (hop, shiver, head tilt, droop, breathing), random blinks and ear twitches, tap-to-pet (heart eyes, bounce, floating hearts, light haptic). Off when the phone's reduce-motion setting is on | Runs in Expo Go with no extra native modules |
| Put-back (15 Dec) | "I used some" is two steps: how much is left → where it went back. Nothing is saved until a spot is picked. Logged as a `put_back` event | So the location is always current after every use |
| Data location (15 Dec) | **Local only, no cloud** | The user's preference |
| Feel (15 Dec, eve) | **Every press squishes** (spring scale) with a haptic + sound. Original synthesised SFX (`scripts/make_sfx.py`: tap, tick, pop, chime, sad, purr, mrrp, whoosh) via expo-audio; they respect the iPhone silent switch. Haptics via expo-haptics. Both switchable in settings | Tactile and playful without being noisy |
| Theme (15 Dec, eve) | Day / Night / Auto. Palettes in `ui/theme.ts`; cats and icons swap to cream outlines at night while faces stay dark | Night kitchen raids |
| Icons (15 Dec, eve) | Hand-drawn riso icons (`ui/icons.ts`): 12 food categories with tiny kawaii faces, 4 storage types, cat-eared tab icons, a cat-head add button | Emoji clashed with the art style |
| Controls (15 Dec, eve) | Paw-thumb sliders (amount left, keeps-for, use-soon window 1–7 days), count stepper, quick-pick presets + "again?" chips, long-press quick-action sheet, storage filters on Home, toasts, paw-print confetti on "all gone" | Faster entry, more feedback |
| Reminders (15 Dec) | Local notifications only (expo-notifications, no push, no APNs entitlement). One digest per day at a chosen hour (default 7 pm), and only when something is due today or tomorrow. The next 7 days are pre-planned from current data and re-planned on every change and every app open, plus a "come back" nudge after a week of silence. Planning is pure and unit-tested (`domain/reminders.ts`) | Phones can't run our code on a schedule; pre-planning keeps it quiet and accurate |
| Permissions (15 Dec) | expo-audio's microphone, recording and background-playback permissions explicitly disabled in app.json | It's a food tracker; it should never ask for the mic |
| Open-life defaults | Rough per-category defaults (dairy 3 d, sauces 30 d, leftovers 3 d…) | Household rules of thumb, not food-safety advice. Editable per item |

## Milestones

- [x] **M1: Local MVP**: add/edit/use/move/finish, places, search, duplicate warning, eat-by logic, household cats.
- [x] **M1.6: Polish**: icons, sounds, haptics, dark mode, sliders, quick picks, long-press actions, confetti.
- [x] **M1.5: Cuteness + put-back**: varied, animated cats; put-back step after every use; install guide (`docs/INSTALL.md`).
- [ ] **M2: Shared data without the cloud** (to decide). With one Android and one iPhone and no cloud, each phone has its own list. Options:
  1. **One shared kitchen device** (old phone or tablet), with a quick "who's using it" switch. Simplest.
  2. **Backup/export file + merge**: share a file between the phones now and then (manual, but no servers).
  3. **Direct sync over home Wi-Fi**: automatic, but needs a development build with a networking native module, so not Expo Go. The most work.

  The schema is already merge-ready (UUIDs, `updated_at`, event log) for options 2 and 3.
- [ ] **M3: Reminders + polish**: local notifications via expo-notifications (daily digest at 19:00 IST plus same-day alerts), home-screen cat animations, sounds, empty-state jokes.
- [ ] **M4: Nice-to-haves**: barcode scanning (expo-camera, remembering barcodes locally; Open Food Facts as a bonus, since its coverage of Indian products is patchy), shopping list, waste stats and a zero-waste streak, "what can I cook with what's expiring?"

## Open questions
- Should the cats get names of their own (separate from ours)?
- Do we want Hindi names in search (e.g. *dhaniya* ↔ coriander)?
- Store app builds: Expo Go is fine for us two. A standalone install needs EAS builds (free tier), and iOS needs an Apple developer account for anything beyond Expo Go.

## Options under discussion (15 Dec)

**Icons — decided (revised 15 Dec, evening).** One style: category, storage and action icons are OpenMoji too (CC BY-SA 4.0), mapped in `src/ui/iconMap.ts`; fridge and shelf (no emoji exists) are drawn in OpenMoji's style. Only the animated cat tab icons and the cat-head add button stay hand-drawn. Per-item icons: 90 foods matched by English + Hindi keywords. Credit in Cats → About and `CREDITS.md`.

**Animation — decided (revised again 15 Dec, night).** A 2.5D rig instead of flat cut-outs: the face is split by depth (ears behind, head, cheeks, eyes, nose/mouth in front) and a head turn slides each depth by a different amount; the tail is three jointed pieces bending in a travelling wave; the body breathes with volume. All motion is springs that keep their velocity when retargeted (wind-up, slight overshoot, settle; consecutive moves overlap). Blinks, yawns and the tongue are scale/fade changes on their own layers, so nothing re-renders mid-motion. Behaviours: look around, slow blink, groom, knead, yawn, ear flick, tail flick, head tilt, sigh, dream, mlem, plus idle blinks. Petting: purr, lean into the hand, head-bonk, slow blink. No doodles or hearts; "All gone" is a walk of paw prints.

**Cats in the UI (15 Dec).** A household cat naps on the Home stats and on top of the fridge in Places; another peeks over the search box and the item card; now and then a paw reaches in from the screen edge and bats at the first item. All tappable, slow, and switchable (Cats → "Cats around the app").

**Sounds (15 Dec).** Synthesised kitten voice (pitch contour through moving formants): chirp for "added", happy "mew-mew" for "all gone", a long falling meow for "thrown out", a trill, a purr, a soft paw pat for taps.

**Amounts (15 Dec).** Pack size chips (100 g … 5 kg; 200 ml … 2 L for dairy/drinks/sauces; or type "750 g"), plus N/A everywhere it makes sense: fill level ("not tracked", never "running low"), pack size, best-before date. Schema v2 rebuilt the stock table to allow level 'na' and add `size_qty`/`size_unit` (grams or ml).

**Places (15 Dec).** Added Counter › Counter rack (also added once to existing installs).

**Shelf-life data.** USDA FSIS FoodKeeper (CC0, ~400+ items with pantry / fridge / freezer and after-opening times) could seed better defaults; it's US-centric, so Indian staples (paneer, batters, chutneys) stay hand-curated.

**Sync — decided 15 Dec, parked until the app is finished.** Use a free hosted database (Supabase; Firebase as the fallback if the free plan's pause after a week of inactivity becomes a nuisance). Each phone keeps its own SQLite copy and works offline; changed rows go up and come down when online, newest edit per field wins, history merges. Both of us sign in by email link, and access rules keep the data to our household. Rejected: home hub (no extra hardware), direct phone-to-phone over Wi‑Fi (needs custom builds, both apps open, flaky iOS permissions), Ditto (alpha, paid), file push/pull (more taps).

**Ready-made animations (15 Dec).** Lottie for one-off scenes, alongside our own cats: `lottie-react-native` on phones (in Expo Go), `lottie-web`'s light SVG player on web (the package's own web player fetches its engine from a CDN). Files must have no After Effects expressions, because the phone players ignore them: bake them into keyframes first (sample with lottie-web frame by frame) and check the result renders identically in the expression-free player. First scene: a cat playing with yarn on the empty Home. A commissioned Rive cat in our style remains the option for a fully interactive mascot (needs our own app builds).

**Art style — revised 16 Dec: clean flat.** Matched to the Lottie cat we liked: smooth shapes (no hand wobble, no off-register colour), hairline edges in a deeper shade of each coat, tiny dot eyes, soft round pink cheeks, fine whiskers, navy features, and a softer palette (navy, white, soft pink, lavender, warm yellow). Coats recoloured to suit (e.g. calico is now white with yellow and navy patches). Tab icons, the add button and the batting paw follow the same style. The rig and all animations are unchanged.

**Art style — revised again 16 Dec: soft flat, big amber eyes.** Our own cats and poses, drawn in the style of a black-kitten vector set the user liked (style only, not copied): near-solid flat fur with no outline (edges only a few percent off the fur colour, to separate legs and head), big amber eyes with small dark pupils and a highlight, flat-lidded eyes for smug and sad, butter-yellow inner ears, long pale whiskers, almost no mouth, no cheeks, slimmer tails. Midnight is now a black cat and the default for the first person.

**Art style — revised 16 Dec (afternoon): outlined ginger, from the user's own sprite sheet.** Clean, even warm-brown outline (near-black on dark coats, cream at night); soft cel shadow on the body; big outlined amber eyes with a large pupil and two highlights; pink inner ears; small fur tufts at the cheeks; short dark whiskers; a hint of blush; soft tabby marks kept inside the shapes. The ginger cat (default) wears a white flower and a dotted purple scarf with a fringed tail, like the reference character. Vector and rigged, so it stays on-model in every frame.

**Mascot — decided 16 Dec: frame-by-frame sprites from the user's own sheet.** Our procedural cats were built from circles and ovals, so every restyle stayed a round blob. The mascot is now the ginger cat from a sprite sheet the user generated in ChatGPT (theirs to use; kept at `art/source/ginger-sheet.png`), cut by `scripts/cut_sprites.py` into 26 transparent sprites: idle / walk / run loops (8 frames, aligned at nose and feet, head steady to 1–3 px), 15 single poses and 8 faces. `Mascot` shows a pose per mood (idle loop when all is well, grumpy, alert, lying down, asleep), fidgets now and then (looks, waves, stretches), and reacts when tapped (sits happily, plays with yarn, waves, stretches); single poses breathe. It walks across the screen after an item is added and sleeps on the stats and the fridge. Limits: frames are ~120–150 px (a higher-resolution sheet will look sharper); the generated walk and run frames lack the flower; avatars, coat picker and the add button still use the old vector cats until there is art for the other household cats.

**Mascot art — replaced 16 Dec (later): flat ginger poses.** The user's second ChatGPT sheet (flat colours, no outlines; 21 poses following the licensed nadzeyashanchuk set, so it relies on that licence — credited in CREDITS.md) replaces the first. `scripts/cut_poses.py` cuts it and corrects the sheet's problems: two touching poses are split; white petals lost against the white background are redrawn (first pose); white gaps where a tail loops back are cleared; neighbour specks dropped; soft edges without dark halos. Mood poses: sitting and looking (all well), happy, side-eye (use soon), startled (today), curled up (gone off), peeking out of an empty box (nothing in the stash). Fidgets: look up, look back, hello, crouch, bat, box poses. Petting: happy, hello, bat, paw up. The cat trots across after adding an item, and naps curled on the stats and the fridge. This sheet has no frame loops, so poses switch with a short cross-fade and single poses breathe.

**Cats — decided 16 Dec (evening): one sprite sheet for every coat and animation.** The user's third ChatGPT sheet (`art/source/cats-sheet.png`; a near-identical second render is kept as `cats-sheet-b.png`) has 79 sprites: idle, walk, run, jump, land, sit↔stand, lie down and sleep sequences, 15 faces, 12 actions and 12 poses with props. Pipeline: `scripts/cut_sheet.py` cuts and cleans (flower centres protected, petals restored when the outline is broken, marks like zzz/!!/motion lines dropped, the yarn ball and lightbulb kept) → `scripts/upscale_cats.py` (3x, EDSR super-resolution; the sheet draws a cat ~100 px tall) → `scripts/build_cats.py` (aligns each sequence on the scarf with the sheet's own heights, recolours, packs strips, writes `src/cats/sprites.ts`).
Corrections to the sheet: the walk has 9 frames drawn (labelled 8); one is out of step and dropped, and walk and run are reordered so each step changes least (largest frame-to-frame jump: walk 69 → 49, run 66 → 42 on our measure). The jump plays crouch → rise → stretch → squash (the Land frames) → recover → sit. Idle holds, glances and blinks with per-frame timings; sleep breathes back and forth. Two idle frames have a faint flower centre in the source.
Coats: every coat has all 46 animations, recoloured from the ginger by lightness (fur ramp of six tones), with the scarf and purple props in the coat's own colour; eyes, flower and props are kept. Tuxedo = midnight with a white chest and muzzle. **Calico and siamese are approximations** (white with orange stripes; cream with cocoa stripes) because the sheet has no patches or points: they need their own art to be right. ~10 MB of PNGs for 9 coats.
Where they appear: the mascot (my coat) rests in a pose per mood — idle loop (all well), hugging its yarn (happy), looking back (use soon), crouched to pounce (today), hiding in a box (gone off), lies down then sleeps (empty) — fidgets now and then (groom, stretch, yawn, meow, swat…) and reacts to petting (meow, groom, stretch, swat). The other cat sleeps on the stats and yawns and stretches when tapped; my cat walks across after adding; faces are the avatars everywhere, the peeker over the search field and the add button (blinks, winks, tilts its head). The old vector cat and its rig (`AnimatedCat`) are gone; `catSvg` remains only for coat names and the batting paw's colour.

**Smooth cats — decided 16 Dec (late): bendable drawings instead of frame swaps.** The sheet's 4–9 frames per move aren't clean cycles, so playing them faster can't be smooth. Three poses are now rigs (`scripts/build_rigs.py` → `src/cats/rigs.ts`): the drawing is a texture on a triangle mesh with bones, bent at the display's frame rate with React Native Skia (`RigCat`; web loads CanvasKit from `public/canvaskit.wasm`, copied by `setup-skia-web` on install).
- **Sitting** (most moods): breathing, slow drifts, head tilts, ear flicks (the ear turns outward and narrows), a tail that swishes base-to-tip with tip flicks, a flower and scarf end on springs. Blinks close real eyelids: a "closed-eye skin" texture (eyes inpainted from the surrounding fur) shows through the lid shape, with a lash line; slow blinks and half-closed contented eyes by mood.
- **Sleeping** (empty stash, the napper): deep breaths with the odd sigh, tiny head drift, dream twitches of the paw, tail-tip twitches.
- **Walking** (after adding): a four-beat gait (planted legs push back steadily, swinging legs lift), body dips at footfalls, head bobs a beat behind, tail sways. The mesh is cut between touching legs (with an uncut underlay so no gaps open). It crosses the screen at the speed its feet move, so they don't slide.
- Moods: calm, content (more slow blinks, lids rest lower), alert (twitchier ears, no tilts), annoyed (tail lashes), sleepy.
- Drawn poses (groom, stretch, swat…) are now only for moments; changes cross-fade with both visible.
Art pipeline improvements: sprites are re-enlarged from the original sheet with the cat on its background, so edges come from the drawing's own anti-aliasing (smoother silhouettes; whiskers and tail tips no longer cut off; a soft margin around every frame). Recolouring blends across colour borders instead of switching per pixel, which removes orange fringes on other coats.

**Swipe to throw out (16 Dec).** On Home, a gone-off item can be swiped left to throw it out (bin shows underneath; past a third of the width or a flick). A toast offers Undo for a few seconds. "Throw out all N gone-off" appears when there's more than one. The release of a swipe never opens the item.
