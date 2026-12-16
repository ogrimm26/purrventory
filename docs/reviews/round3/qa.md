# Round 3 — hands-on QA (live build), scripts in /tmp/qa3

Previous: hidden gone-off rows Fixed; gone-off rows open Fixed; double tap Partly (0 ms guarded; 60 ms apart → duplicate; ~350 ms apart → the second tap lands on "Threw it out" on the new item page = bug A; chip double tap → "Bought another" = bug C); impossible dates Fixed (29/02/2028 ok, >15 y blocked, past warned); quick-pick ISO Fixed; Hindi search Fixed but bug B; used-some under tab bar Fixed; neutral alert Fixed; "Pack date" vs "Best before" Not fixed (guessed dates shown as pack dates); toast over the title Not fixed.

New bugs:
A Critical — second tap on "Add it" (~350 ms) throws the new item out (item page's "Threw it out" sits under the finger); at 60 ms a duplicate is created.
B Critical — search synonyms match inside words: gur→yogurt, tea→steak, ande→coriander → wrong "we already have one".
C Major — taps fall through the used-some sheet onto "Bought another".
D Major — used some on counted items (eggs ×12): "~75% left · 12 left"; "How much Eggs is left?".
E Major — invalid date: "No eat-by date yet. That's fine for staples." above the red error; inline error small and grey.
F Minor — fast taps on "All gone" log it 3×.
G Minor — "Moved it?" without an amount logs a fake "used some (now full)"; chips have no selected state; plain "Fridge" can't be picked.
H Minor — back with the sheet open leaves the page.
I Minor — Aloo, Pyaaz, Tamatar guessed as Fridge (counter/basket in Mumbai).
J Minor — 01/01/1999 accepted with a soft warning.
K Minor — "gram flour" doesn't find Besan; "corriander" finds nothing.

Timing: add 4 taps; quick pick 3; count 12 = 16 taps; search 1–3; eat first 0; used some 3; swipe 1; undo 1; throw out by button 2; finished 2.
Fine: swipe then tap next row; leaving mid-animation; double Undo restores once; cat spam.
Scorecard: core jobs 3, clarity 3, layout 4, cat motion 3, cat art 4, delight vs noise 4.
Fix first: A (ignore taps ~400 ms after Add navigates; no destructive button under it), B (whole-word / word-start matching), then C and D.
