# Round 7: visual designer, kit review8

## Previous findings (round 5)
| Finding | Status | Evidence |
|---|---|---|
| Toast covers content | **Regressed** | 08: the "Milk is out. Bye!" toast (y 120–222 px) covers "Hi Omar!" (y 218–250). 04: the toast now sits above the hero, which is fine |
| Throw-out colour should be rose, not orange | Fixed | 04/09/07: #FFD3DA fill, ink border |
| Paw icon used for 10 meanings | Not fixed | 09/15: paw on Amount, Haptics, About, Quick paws, I used some, Add a cat, Last used |
| Store room / History icons | Partly | 18 Store room 📦 fixed; 09 History icon is now a pill or mouse shape |
| Second bell on Reminders | Not fixed | 15 |
| Three outline styles / off-style empty-state art | Partly | Box replaces the Lottie (02), but see A1 and A2 |
| Two cat sizes | Fixed for sleepers | 02: hero 69×60 pt, napper 77×60 pt |

## Verdict
The new drawings match the main sheet's outline (#9B410E, 2–3 px at sheet scale in both idle and turn) and its fill (#FCA226 vs #FDB442), so on their own they belong to the brand. The joins fail: repair artefacts, a midnight recolour that leaked onto the box, and the watercolour sleeping rig beside flat-shaded new art. Type and layout are unchanged since round 5, and the toast bug is back.

## Findings
**Critical**
- **C1 The toast covers the greeting** (08): the toast is 102 px tall and overlaps the hero title by 4 px. Fix: put the toast 8 pt above the tab bar (y ≥ 700 pt), never over the hero.

**Major**
- **A1 The midnight box recolour leaked onto the box** (art_new_midnight, box): the box interior is #2D2D37 with black #101016 rim lines, there is a black stripe on the back flap's right edge, ginger-orange fringe pixels show around the cat, and the scarf is #822C48 against #8F2E37 in every other frame. Fix: mask the recolour to the cat layer only, keep the interior at ginger-box values (#C98A3E shadow, outline #9B410E), set the scarf to #8F2E37, and trim the fringe with a 1 px matte choke. Other coats' boxes: not visible in kit.
- **A2 The repairs left artefacts** (art_repairs_before_after): in curl rows 5–6, three grey whisker stubs float outside the silhouette and a darker smear sits where the second muzzle was removed. In the leap row, the head has a hard vertical cut on its left with no outline, and the nose dot sits outside the head line. The firmed flower outline and the iris patches are aliased into stair-steps, with a 1 px light halo. Fix: delete the stubs, paint the cheek back to #FCA226, rebuild the leap head outline at 2.5 px #9B410E, and redraw the flower as a vector (petal #FFFBF2, outline 2 px #E07318, centre a filled #F6C23E dot as on the main sheet).
- **A3 Two styles on one screen** (02, anim_napper_returns 5978→6595 ms): the hero and napper rigs are watercolour, with a yellow-dot flower, no scarf and a 1 px white sticker halo (#FEF5EB on peach; #E8E3DB on dark #1D1820 in 18). The box and curl art is flat cel, with an orange-ring flower and a scarf. The napper's scarf disappears and its texture changes at the handoff. Fix: re-export the sleeping rigs in cel style with the scarf, use one flower centre everywhere, and remove the halo (alpha-erode 1 px).
- **A4 The box cat's head outline is the wrong colour** (02, sampled y 770): the head and ear outline is #F25C11 while the body is #9A3F0C. Fix: set the whole outline to #9B410E.
- **L1 The stat label is clipped** (05, 07, 16): "eat soon · 1 gone off" starts at the card's border (0 pt padding) and wraps onto 2 lines. Fix: 12 pt inner padding and label 13/500, or the copy "4 soon · 1 off".

**Minor**
- **E1 The empty Home is top-heavy** (02): box 206×119 pt, 38 pt below the stats, 13.5 pt to the title, then 216 pt of empty space. Fix: scale the box to 240 pt wide, centre the box and copy group in the remaining space, and set the gap to the title at 16 pt. The dark version is not visible in the kit; the box's pale #FBC56A will glare on #1D1820, so tone it to #D9A352 at 90 %.
- **E2 Midnight eyes** (art_new_midnight turn 1): the far eye is a grey ring and the near eye a thin crescent. Fix: a full #F6C23E iris with a 1.5 px ring.

## Style sheet
- **Type:** 28/700 title, 22/700 section, 18/600 greeting, 16/500 body, 14/500 meta, 12/600 badge.
- **Spacing:** 4/8/12/16/24/32.
- **Radii:** 20 cards, 999 chips.
- **Borders:** 1 pt card line, 2 pt ink for interactive elements.
- **Cat art:** outline #9B410E (ginger) or the coat's ink, 2.5 px at 1×; flower #FFFBF2 with #E07318 edge and #F6C23E centre; no halos.
- **Palette** (light / dark):
  - bg #FFF8EE / #1D1820
  - hero #FFD8C2 / #4A2F3A
  - expired #FFD3DA / #4E2834
  - soon #FFF0B3 / #4A4220

## Scorecard
- **Core jobs 4:** the swipe-to-toss and amount sheet are clear (07, 10).
- **Clarity 3:** paw overload and the clipped stat label (05, 09).
- **Layout 3:** the toast over the title (08) and 216 pt of dead space (02).
- **Cat motion 3:** the napper's style switches mid-return (anim_napper_returns 6295 ms).
- **Cat art 3:** good new line work, but artefacts and the midnight box leak (A1, A2).
- **Delight vs noise 4:** the box empty state is charming (02).
