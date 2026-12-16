# Round 3 — visual designer, kit review5

Previous: hero border Partly (Home warm accent; item-page hero still #3D2C2E ink); badges Fixed; placeholder Partly (light 4.02, dark #7E7085 3.33 unchanged); disabled Not fixed ("Add spot" 2.51:1 on #F9C89C); light inactive tab icons Not fixed (2.62:1); outline systems / white rim, cat sizes (74–102 pt), empty-state vector cat, icon reuse, dead space (74 pt arrow→hero, 65 pt title→search label): Not fixed. REGRESSION: `line` #E2CDB6 doubles as the segmented-track fill → inactive segment text 4.2 → 3.47:1 (03, 14, 15).

Verdict: contrast pass worked where aimed, one regression; brand still three art styles at six sizes; icons overloaded; ~10 type sizes, screen title = hero greeting size.

Major: M1 track token #F0E2D2 (dark #342C38), inactive segment text #6B5759; M2 focus ring off-palette (white halo + #101010 ring; white glare in dark) → 2 pt #F6A55B focused border, no outline; M3 toast covers title → anchor 12 pt above the tab bar; M4 one meaning per icon (clock = history, calendar = dates, hourglass = keeps-for, bell = reminders, moon/sun = night/day, speaker = sounds, box = store room); M5 two cat sizes (88 hero/feature, 64 in-card, by head size); M6 empty-state vector cat and grey-hairline paw off-style (#3B2A2C 2.5 pt line, cel shading, no rim).
Minor: inkSoft #6B5759 (hero body 4.03 → 5.06); light inactive tab icons #7A6669 1.5 pt; dark OpenMoji white fills glare (#CFC3C8 or outline); links #B4561A (dark #FFB27F); dark placeholder #9A8CA0; dark eat-soon label in ink; ear/flower smudge above the item hero while the sheet is open; scrim rgba(61,44,46,0.35); search empty cat looks side-eyed; napper blank frame 717 ms.
Style sheet deltas: type 28/22/18/16/14/12; spacing 4/8/12/16/24/32 (card and stat gaps 10 → 12, title → first block 24, hero → stats 32); item hero border → heroLine; cats 88/64 pt, one line colour, no rim.
Scorecard: core jobs 4, clarity 3, layout 3, cat motion 3, cat art 3, delight vs noise 4.
