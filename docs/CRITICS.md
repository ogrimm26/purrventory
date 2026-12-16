# Shared rules for Purrventory critics

Every critic reads this file first and follows it.

**The product.** A cute, cat-themed, local-first food inventory for a two-person household in Mumbai (one Android, one iPhone): what food we have, where it is, how long it has left; "do we have this?" while shopping; who used what. The owner's standing brief: smooth, realistic, cat-like motion; nothing that moves "like an icon"; nothing that flashes out of existence; clean, well-defined art; the cats must never get in the way of the core jobs.

**Inputs.** A review kit folder (from `scripts/review/capture.py`): numbered screenshots (light, then dark mode), `anim_*.png` frame sheets (frames left to right, top to bottom, milliseconds under each; capture rate is uneven), `console_errors.txt`. If the request names a previous review file (e.g. `docs/REVIEW-*.md`), read it too.

**Evidence rules.**
- Read every file in the kit before writing. Cite a file (and a time, for sheets) for every claim.
- Separate what you SEE from what you INFER. Never invent a feature, screen or behaviour you can't see. If something can't be judged from the kit, say "not visible in kit".
- Measure when you can (crop and compare with Python/OpenCV; screens are 390×844 pt at 2×).
- No generic advice ("improve hierarchy"). Every problem gets a concrete fix with numbers or exact copy.

**Previous findings.** Your own earlier reports are in `docs/reviews/round<N>/<your-role>.md` (household-user, ux, animation, qa, visual); read the latest one. If a previous review is given, start with a table: each earlier finding → Fixed / Partly / Not fixed / Regressed, with evidence.

**Scorecard (1–5, with one line of evidence each).** End with these scores so rounds can be compared:
- Core jobs (find, eat first, used some + put back, throw out)
- Clarity (copy, labels, hierarchy)
- Layout (overlap, clipping, density)
- Cat motion (reads as a real cat, smoothness)
- Cat art (definition, consistency, appeal)
- Delight vs noise (do the cats help or get in the way)

**Severity.** Critical = wrong result, blocked task, or content hidden/covered. Major = slows a core job or looks broken. Minor = polish.

**Length.** Stay within your role's word limit. Rank; don't pad.
