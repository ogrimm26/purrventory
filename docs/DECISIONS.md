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
| Art | Original parametric SVG cats (8 coats × 6 moods), Fredoka font, pastel palette | No licensing issues. Easy to add coats |
| Open-life defaults | Rough per-category defaults (dairy 3 d, sauces 30 d, leftovers 3 d…) | Household rules of thumb, not food-safety advice. Editable per item |

## Milestones

- [x] **M1: Local MVP**: add/edit/use/move/finish, places, search, duplicate warning, eat-by logic, household cats.
- [ ] **M2: Two phones**: sync. Plan: Supabase (free tier) with row-level security for a single household. Each phone pushes rows changed since its last sync (by `updated_at`) and pulls the rest. Per-row last-write-wins, events union-merged. The app keeps working offline.
- [ ] **M3: Reminders + polish**: local notifications via expo-notifications (daily digest at 19:00 IST plus same-day alerts), home-screen cat animations, sounds, empty-state jokes.
- [ ] **M4: Nice-to-haves**: barcode scanning (expo-camera, remembering barcodes locally; Open Food Facts as a bonus, since its coverage of Indian products is patchy), shopping list, waste stats and a zero-waste streak, "what can I cook with what's expiring?"

## Open questions
- Should the cats get names of their own (separate from ours)?
- Do we want Hindi names in search (e.g. *dhaniya* ↔ coriander)?
- Store app builds: Expo Go is fine for us two. A standalone install needs EAS builds (free tier), and iOS needs an Apple developer account for anything beyond Expo Go.
