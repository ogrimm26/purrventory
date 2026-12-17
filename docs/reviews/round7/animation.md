# Round 7: animation director, kit review8
Scale: mascot 2.29 pt/px, napper 1.61 pt/px, screens 2 px/pt. Measured by subtracting an empty frame and tracking the flower.

## Verdict
The new strips are the best art in the app: one outline weight, the flower on its own ear, matched eyes, a leap with weight. Each switch to an old painted rig (the sleeping loaf, the sleepy hero, the peeker) is now the biggest pop left.

## Previous findings
| Round 5 | Status | Evidence |
|---|---|---|
| Leap away too long | Partly | Gone 1034, back 1168 (≤250 ms). Still exits while rising (top 92→73 pt at 804). |
| Turn pops | Fixed (head) / Partly (body) | Height 73 pt at both 102 and 263. Body jumps to the crouch at 263→386 (w 64→80). |
| Mirrored ¾ | Fixed | Flower stays on one ear in all 6 turn frames. |
| Drawn sit → living cat | Partly | Leap 1856→1976: h 76→80, flower −5 pt. Hop: 64→78 pt over 490 ms, uniform. |
| Hop falls on the rising drawing | Not fixed | Apex 335 is the rising drawing; 507 is the squash. |
| Napper curl size | Fixed | Rig 68×55 vs drawn 68×53 pt. |
| Return flip, eyes hidden | Partly | Flip gone; ear tips only from 3413 to 4250 ms. |
| Peeker ears, left outline | Not fixed | Ears up at 101; left side of head unoutlined. |
| Off-style empty cat; two outline styles | Partly | Box cat is in. Hero loaf, rig and living cat keep the white rim (02, 16, 18). |

## Mascot leap
- **Beats:** front 102 → ¾ left 263 → crouch 386–649 (sinks 7 pt, flower ±4 pt: a good ~350 ms butt-wiggle) → stretch at the edge 804 → tail 917 → gone 1034 → head 1168 → reach 1296 → paws down 1434 → squash 1567 → profile sit 1686 → front 1856 → living cat 1976.
- **Works:** reach → paws → squash → sit, ~120 ms each, has weight.
- **Fixes:**
  - Add an 80 ms sit_l in-between from ¾ to crouch.
  - Put the stretch apex on screen 12–15 pt above the crouch; cross the edge on the fall.
  - Scale the drawn front ×1.07, feet pinned at y 145.

## Hop
- **Beats:** crouch 72 → apex 335 (feet +23 pt) → squash, eyes shut 507 (good) → sit grows +22% over 490 ms (64→78 pt, width 62→73), reads as inflating → slow blink 1615 (good).
- **Fixes:**
  - Add a falling frame at apex +90 ms.
  - Show the sit at full size; un-squash scale-y 0.85→1.0 over 150 ms from the feet.

## Napper poked
- **Beats:** rig 39 → drawn loaf 188 → eyes open 560–944 → head up 1066 → lying 1356 → sinks behind the tile 1619 → gone 1836.
- **Works:** size matched; exits behind the tile with no fade.
- **Fails:**
  - 39→188 is a style swap: mottled coat, yellow flower centre, no scarf → flat stripes, orange centre, blue scarf.
  - 560–944: the near eye is a black dot, the far eye has a yellow iris. Same fault in calico wake frame 3.
  - Half-open eyes and the stretch are not visible.
- **Fixes:**
  - Replace the rig with the last curl frame plus 3% breathing scale-y at 3.2 s.
  - Give the near eye a yellow iris.
  - Hold the half-open frame 200 ms.

## Napper returns
- **Beats:** ear tips 3413–3961 → head and tail over the edge 4250 → lying alert 4580–4973 → curl 5695–6296 → rig 6595 (style pop).
- **Fixes:**
  - Peek ≤300 ms, then rise 8 pt so the eyes clear the edge; hold 300 ms.
  - End on the drawn curl, not the rig.

## Peeker
Unchanged: duck 33→232 ms with ears up; the left side of the head has no outline; still the painted style.
- **Fixes:** ears flat on the first duck frame; ease-in over 160 ms; 1.5 pt brown left contour; redraw flat.

## Art
- **Strips (ginger, calico, midnight):** consistent line, irises and anatomy; midnight reads well. Two faults:
  - Turn frames 4–5 (¾ left) have no near-cheek whiskers in any coat; only ¾ right was repaired.
  - Strip sits are 100–103 px tall vs idle 109 px (7% short). This causes the growth at hand-over.
- **02 empty Home:** three sleepers in three styles.
  - Hero loaf: painted, no ears, white rim, 68 pt.
  - Napper: painted.
  - Box cat: flat, 108 pt wide.
  Hide the napper while the box shows, and use the new curl for the hero.
- **Living cat:** 78 pt (05, 17) vs 57 pt (12). The white rim reads as a sticker on dark backgrounds (16).

## Top 5
1. Replace the painted rig, hero loaf and peeker with flat drawings. This kills the pops at 188 and 6595 and the mixed styles on 02, 16 and 18.
2. Scale the strips ×1.07 to idle height, feet pinned. Fixes the leap +4 pt hand-over and the hop's +22% growth.
3. Fix the near eye in the half-open frame; add near-cheek whiskers to turn frames 4–5.
4. Add the ¾→crouch in-between, an on-screen leap apex, and the hop's falling frame.
5. Napper return: eyes above the edge for 300 ms. Peeker ears flat and contour closed.

## Scorecard
- Core jobs **4**: cats never cover numbers or rows (05, 12).
- Clarity **4**: cat copy reads (02, 12).
- Layout **3.5**: napper overlaps the Opened tile top; hero 78 vs 57 pt.
- Cat motion **3.5**: real anticipation and landing; style pops and hop inflation remain.
- Cat art **3**: strong new strips; legacy rigs clash; eye and whisker faults.
- Delight vs noise **3.5**: three sleepers on empty Home.
