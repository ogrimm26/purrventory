/**
 * The peeking cat's measures (companions.tsx), pt. The window hides only what is below the edge it peeks over; on the
 * other sides it keeps SPARE clear of the head, because the cat tilts, leans and flicks its ear
 * (tests/peek.test.ts runs the real cat and checks that nothing reaches those sides).
 */
/** The whole cat's height, most of it below the edge. */
export const TALL = 88;
/** What shows when it's fully up: ears, eyes and nose. */
export const WIN = TALL * 0.5;
/** The head with its whiskers: where a tap reaches it. */
export const WIDE = TALL * 0.84;
/** Clear space left, right and above. */
export const SPARE = 14;
/** The drawing's top below the top of what shows. */
export const TOP = 2;
/** How far it sinks to be out of sight. */
export const SINK = WIN + 8;
