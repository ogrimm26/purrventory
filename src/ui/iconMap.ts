/**
 * Which OpenMoji icon stands for each of our category, storage and action
 * icons. Those with no emoji, and those whose emoji was grey, tiny or a tangle
 * of lines at 24 px (the bin, the pin, the spoon…), are drawn here in OpenMoji's
 * style (72×72, flat fills, 2 px black outline); the cat-themed tab icons
 * stay hand-drawn (see icons.ts). Pure data: the build script imports it.
 */
export const OPENMOJI_FOR = {
  dairy: 'glass-of-milk',
  produce: 'leafy-green',
  grains: 'sheaf-of-rice',
  spices: 'spice-bowl',
  sauces: 'jar-with-red-content',
  snacks: 'cookie',
  bakery: 'bread',
  meat: 'cut-of-meat',
  frozen: 'ice',
  drinks: 'beverage-box',
  prep: 'curry-bowl',
  other: 'package',
  paw: 'paw-prints',
  gear: 'gear',
  pin: 'round-pushpin',
  clock: 'alarm-clock',
  sparkle: 'sparkles',
  trash: 'wastebasket',
  move: 'outbox-tray',
  edit: 'pencil',
  open: 'bottle-with-popping-cork',
  cart: 'shopping-cart',
  // one meaning per icon (visual review)
  calendar: 'spiral-calendar',
  hourglass: 'hourglass-not-done',
  bell: 'bell',
  moon: 'crescent-moon',
  sun: 'sun',
  speaker: 'speaker-high-volume',
  history: 'spiral-notepad',
  archive: 'file-cabinet',
  // the paw stays the brand's own mark (slider thumb, toggle knob, paw-print trail, loading, "Let's go", Quick paws);
  // these used to borrow it too (round 7 visual review: one meaning per icon)
  amount: 'battery', // how much is left
  haptics: 'vibration-mode',
  info: 'information', // About
  used: 'spoon', // I used some
  more: 'plus', // more details
  done: 'check-mark', // Add it / Save changes
  everywhere: 'house', // the all-places filter
} as const;

const S = 'fill="none" stroke="#000" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"';

/** Our own drawings in OpenMoji's style, same 72×72 box. (The storages have pictures of their own: placeArt.ts.) */
export const CUSTOM_BODIES = {
  // the bin was a black grid at this size: a round pink one with a lid, a shade and two folds
  trash:
    `<path d="M17 24h38l-4 37c-.4 3-2 5-5 5H26c-3 0-4.600-2-5-5z" fill="#ff9fb4"/><path d="M45 24h10l-4 37c-.4 3-2 5-5 5h-6c3-1 4-3 4.400-6z" fill="#ea6d8a"/>` +
    `<path d="M14 15h44a4 4 0 0 1 4 4v1a4 4 0 0 1-4 4H14a4 4 0 0 1-4-4v-1a4 4 0 0 1 4-4z" fill="#ffd0da"/><path d="M28 14c0-5 2-7 8-7s8 2 8 7" ${S}/>` +
    `<path d="M14 15h44a4 4 0 0 1 4 4v1a4 4 0 0 1-4 4H14a4 4 0 0 1-4-4v-1a4 4 0 0 1 4-4zM17 24h38l-4 37c-.4 3-2 5-5 5H26c-3 0-4.600-2-5-5zM29 34l1.500 21M43 34l-1.500 21" ${S}/>`,
  // a map pin, twice as big as the round-headed needle it replaces
  pin:
    `<path d="M36 67C22 50 14 40 14 28a22 22 0 0 1 44 0c0 12-8 22-22 39z" fill="#f4566e"/><path d="M41 6.600A22 22 0 0 1 58 28c0 12-8 22-22 39 7-17 13-27 13-40 0-9-3-16-8-20.400z" fill="#d03a55"/>` +
    `<circle cx="36" cy="28" r="9" fill="#fff"/><path d="M20 26c.6-5 3-9 7-11.500" fill="none" stroke="#ffb3c0" stroke-width="4" stroke-linecap="round"/>` +
    `<path d="M36 67C22 50 14 40 14 28a22 22 0 0 1 44 0c0 12-8 22-22 39z" ${S}/><circle cx="36" cy="28" r="9" ${S}/>`,
  paw: [
    [25, 27, -14],
    [47, 49, 16],
  ]
    .map(
      ([x, y, r]) =>
        `<g transform="translate(${x} ${y}) rotate(${r})"><path d="M0 0c5 0 10 5 10 10 0 4-3 6-10 6s-10-2-10-6C-10 5-5 0 0 0z" fill="#ff9fb4"/><path d="M0 0c5 0 10 5 10 10 0 4-3 6-10 6s-10-2-10-6C-10 5-5 0 0 0z" ${S}/>` +
        [[-13, 0], [-5, -9], [5, -9], [13, 0]].map(([a, b]) => `<ellipse cx="${a}" cy="${b}" rx="3.800" ry="4.800" fill="#ff9fb4"/><ellipse cx="${a}" cy="${b}" rx="3.800" ry="4.800" ${S}/>`).join('') +
        `</g>`,
    )
    .join(''),
  gear:
    `<path d="M31 6h10l1.500 7.500 6.500 2.700 6.400-4.200 7 7-4.200 6.400 2.700 6.500L68.500 33v8l-7.600 1.100-2.700 6.500 4.200 6.400-7 7-6.400-4.200-6.500 2.700L41 68H31l-1.500-7.500-6.500-2.700-6.400 4.200-7-7 4.200-6.400-2.700-6.500L3.500 41v-8l7.600-1.100 2.700-6.500L9.600 19l7-7 6.400 4.200 6.500-2.700z" fill="#b79cf5" transform="translate(3.600 3.600) scale(.9)"/>` +
    `<circle cx="36" cy="36.700" r="10" fill="#ffe27a"/><path d="M19 30c2-5 5-8 10-10" fill="none" stroke="#dfd0ff" stroke-width="3.500" stroke-linecap="round"/>` +
    `<path d="M31 6h10l1.500 7.500 6.500 2.700 6.400-4.200 7 7-4.200 6.400 2.700 6.500L68.500 33v8l-7.600 1.100-2.700 6.500 4.200 6.400-7 7-6.400-4.200-6.500 2.700L41 68H31l-1.500-7.500-6.500-2.700-6.400 4.200-7-7 4.200-6.400-2.700-6.500L3.500 41v-8l7.600-1.100 2.700-6.500L9.600 19l7-7 6.400 4.200 6.500-2.700z" transform="translate(3.600 3.600) scale(.9)" ${S}/><circle cx="36" cy="36.700" r="10" ${S}/>`,
  speaker:
    `<path d="M10 28a3 3 0 0 1 3-3h10l15-12v46L23 47H13a3 3 0 0 1-3-3z" fill="#7cc4f8"/><path d="M23 25l15-12v46L23 47z" fill="#b5e0ff"/>` +
    `<path d="M10 28a3 3 0 0 1 3-3h10l15-12v46L23 47H13a3 3 0 0 1-3-3zM23 25v22" ${S}/><path d="M46 28q6 8 0 16M53 21q11 15 0 30" fill="none" stroke="#000" stroke-width="6.500" stroke-linecap="round"/><path d="M46 28q6 8 0 16M53 21q11 15 0 30" fill="none" stroke="#ffb13d" stroke-width="2.800" stroke-linecap="round"/>`,
  haptics:
    `<rect x="23" y="9" width="26" height="54" rx="5" fill="#b79cf5"/><rect x="27" y="16" width="18" height="36" rx="1.500" fill="#e9fbff"/><path d="M27 40l18-14v24.500a1.500 1.500 0 0 1-1.500 1.500h-15a1.500 1.500 0 0 1-1.500-1.500z" fill="#a6e3f7"/>` +
    `<rect x="23" y="9" width="26" height="54" rx="5" ${S}/><rect x="27" y="16" width="18" height="36" rx="1.500" ${S}/><path d="M33 57.500h6" ${S}/>` +
    `<path d="M15 22l-5 7 5 7-5 7 5 7M57 22l5 7-5 7 5 7-5 7" fill="none" stroke="#000" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><path d="M15 22l-5 7 5 7-5 7 5 7M57 22l5 7-5 7 5 7-5 7" fill="none" stroke="#ffb13d" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round"/>`,
  info: `<circle cx="36" cy="36" r="28" fill="#6cc3f5"/><path d="M50 12a28 28 0 0 1-9 52c11-8 17-32 9-52z" fill="#3f9fdc"/><path d="M15 30c2-6 6-11 12-13" fill="none" stroke="#c7eaff" stroke-width="4" stroke-linecap="round"/><path d="M36 34v17" stroke="#fff" stroke-width="7.500" stroke-linecap="round"/><circle cx="36" cy="22" r="4.500" fill="#fff"/><circle cx="36" cy="36" r="28" ${S}/>`,
  // the spoon fills the box now, with something on it
  used:
    `<path d="M38 41L14 65a4.500 4.500 0 0 1-6.500-6.500L31.500 34.500z" fill="#c9d4e8"/><path d="M29 43c-6-7-4-18 5-27s20-11 26-5 4 18-5 27-20 11-26 5z" fill="#e6edf8"/>` +
    `<path d="M33 38c-3-5-1-12 5-18s14-8 18-4 2 12-4 18-15 8-19 4z" fill="#ffb13d"/><path d="M40 23c3-3 6-4 9-4" fill="none" stroke="#ffe08f" stroke-width="3.500" stroke-linecap="round"/>` +
    `<path d="M29 43c-6-7-4-18 5-27s20-11 26-5 4 18-5 27-20 11-26 5zM36 45L14 65a4.500 4.500 0 0 1-6.500-6.500L29 36.500" ${S}/>`,
  more: `<path d="M30 11h12a3 3 0 0 1 3 3v13h13a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3H45v13a3 3 0 0 1-3 3H30a3 3 0 0 1-3-3V45H14a3 3 0 0 1-3-3V30a3 3 0 0 1 3-3h13V14a3 3 0 0 1 3-3z" fill="#5fd3a4"/><path d="M32 17v14H17" fill="none" stroke="#c5f5df" stroke-width="3.500" stroke-linecap="round" stroke-linejoin="round"/><path d="M30 11h12a3 3 0 0 1 3 3v13h13a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3H45v13a3 3 0 0 1-3 3H30a3 3 0 0 1-3-3V45H14a3 3 0 0 1-3-3V30a3 3 0 0 1 3-3h13V14a3 3 0 0 1 3-3z" ${S}/>`,
  done: `<path d="M9 38l8-8 11 11 27-27 8 8-35 35z" fill="#55d197"/><path d="M28 49l31-31 4 4-35 35-19-19 4-4z" fill="#2fae78"/><path d="M9 38l8-8 11 11 27-27 8 8-35 35z" ${S}/>`,
  cart:
    `<path d="M16 20h47l-6 25a4 4 0 0 1-4 3H26a4 4 0 0 1-4-3z" fill="#ffb13d"/><path d="M52 20h11l-6 25a4 4 0 0 1-4 3h-7c3-6 5-17 6-28z" fill="#f28a2a"/><path d="M27.500 27l2 14M39.500 27v14M51.500 27l-2 14" fill="none" stroke="#fff1cf" stroke-width="3.500" stroke-linecap="round"/>` +
    `<path d="M5 11h6a4 4 0 0 1 4 3l7 31a4 4 0 0 0 4 3h27a4 4 0 0 0 4-3l6-25H16.500M24 48l-1 7h33" ${S}/><circle cx="28" cy="61" r="4.500" fill="#7cc4f8"/><circle cx="51" cy="61" r="4.500" fill="#7cc4f8"/><circle cx="28" cy="61" r="4.500" ${S}/><circle cx="51" cy="61" r="4.500" ${S}/>`,
  move:
    `<path d="M10 42h13l4 7h18l4-7h13v16a5 5 0 0 1-5 5H15a5 5 0 0 1-5-5z" fill="#b79cf5"/><path d="M10 42h13l4 7h18l4-7h13v16a5 5 0 0 1-5 5H15a5 5 0 0 1-5-5z" ${S}/>` +
    `<path d="M36 7l15 15h-9v17H30V22h-9z" fill="#5fd3a4"/><path d="M36 7l15 15h-9v17h-5c2-8 2-22-1-32z" fill="#2fae78"/><path d="M36 7l15 15h-9v17H30V22h-9z" ${S}/>`,
  clock:
    `<path d="M20 60l-5 6M52 60l5 6" ${S}/><path d="M8 24a10 10 0 0 1 17-11zM64 24a10 10 0 0 0-17-11z" fill="#ffb13d"/><path d="M8 24a10 10 0 0 1 17-11M64 24a10 10 0 0 0-17-11" ${S}/><circle cx="36" cy="39" r="25" fill="#ff9fb4"/><circle cx="36" cy="39" r="18" fill="#fff"/><circle cx="36" cy="39" r="25" ${S}/><circle cx="36" cy="39" r="18" ${S}/><path d="M36 28v11l8 5" ${S}/>`,
  history:
    `<rect x="12" y="13" width="48" height="52" rx="5" fill="#fffaf0"/><path d="M17 13h38a5 5 0 0 1 5 5v8H12v-8a5 5 0 0 1 5-5z" fill="#ff9fb4"/><rect x="12" y="13" width="48" height="52" rx="5" ${S}/><path d="M12 26h48M24 7v11M36 7v11M48 7v11" ${S}/>` +
    `<path d="M21 36h30" stroke="#5fb6ea" stroke-width="4" stroke-linecap="round"/><path d="M21 45h30" stroke="#5fd3a4" stroke-width="4" stroke-linecap="round"/><path d="M21 54h18" stroke="#ffb13d" stroke-width="4" stroke-linecap="round"/>`,
  archive:
    `<rect x="13" y="8" width="46" height="54" rx="4" fill="#5cc0b0"/><path d="M49 8h6a4 4 0 0 1 4 4v46a4 4 0 0 1-4 4h-6z" fill="#3a9c90"/><rect x="19" y="14" width="34" height="19" rx="2.500" fill="#d6f5ec"/><rect x="19" y="37" width="34" height="19" rx="2.500" fill="#d6f5ec"/>` +
    `<path d="M30 22h12M30 45h12" stroke="#000" stroke-width="5" stroke-linecap="round"/><rect x="13" y="8" width="46" height="54" rx="4" ${S}/><rect x="19" y="14" width="34" height="19" rx="2.500" ${S}/><rect x="19" y="37" width="34" height="19" rx="2.500" ${S}/><path d="M19 62v4M53 62v4" ${S}/>`,
  everywhere:
    `<path d="M15 33h42v26a4 4 0 0 1-4 4H19a4 4 0 0 1-4-4z" fill="#fff3dc"/><path d="M48 33h9v26a4 4 0 0 1-4 4h-9c3-8 4-18 4-30z" fill="#f3d9b0"/><path d="M9 35L14 11l12 8.500a30 30 0 0 1 20 0L58 11l5 24z" fill="#f4566e"/><path d="M17 27l2-7 6 4.500" fill="none" stroke="#ffb3c0" stroke-width="3.500" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M29 63V51a7 7 0 0 1 14 0v12z" fill="#b5703a"/><path d="M15 35v24a4 4 0 0 0 4 4h34a4 4 0 0 0 4-4V35M9 35L14 11l12 8.500a30 30 0 0 1 20 0L58 11l5 24zM29 63V51a7 7 0 0 1 14 0v12" ${S}/>`,
  amount:
    `<rect x="7" y="20" width="52" height="32" rx="6" fill="#fff"/><path d="M59 29h3a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3h-3z" fill="#ffe27a"/><path d="M15 25.500h22v21H15a2.500 2.500 0 0 1-2.500-2.500V28a2.500 2.500 0 0 1 2.500-2.500z" fill="#55d197"/><path d="M17 31h14" stroke="#c5f5df" stroke-width="3.500" stroke-linecap="round"/>` +
    `<rect x="7" y="20" width="52" height="32" rx="6" ${S}/><path d="M59 29h3a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3h-3" ${S}/>`,
};

/** Foods OpenMoji has no picture of, drawn in its style (72×72); build-food-icons.ts puts them in with the rest. */
export const DRAWN_FOODS: Record<string, string> = {
  "paneer": "<path d=\"M12 31l23-11 25 8v17L36 57 12 48z\" fill=\"#fffaf0\"/><path d=\"M36 40l24-12v17L36 57z\" fill=\"#e6e2da\"/><path d=\"M12 31l23-11 25 8-24 12z\" fill=\"#fff\"/><path d=\"M12 31l23-11 25 8v17L36 57 12 48zM12 31l24 9 24-12M36 40v17M20 34l24-11.300M20 34v17M28 37l24-11.500M28 37v17\" fill=\"none\" stroke=\"#000\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>",
  "dal": "<path d=\"M9 33h54c0 12-8 23-18 25H27C17 56 9 45 9 33z\" fill=\"#d0cfce\"/><path d=\"M52 33h11c0 12-8 23-18 25h-6c8-4 13-14 13-25z\" fill=\"#9b9b9a\"/><ellipse cx=\"36\" cy=\"33\" rx=\"27\" ry=\"10\" fill=\"#f1b31c\"/><path d=\"M15 33c3-4 11-7 21-7 6 0 12 1 16 3-5 5-18 8-37 4z\" fill=\"#fcea2b\"/><path d=\"M28 33q3-4 6-1M42 35q3-3 6-1\" fill=\"none\" stroke=\"#5c9e31\" stroke-width=\"3\" stroke-linecap=\"round\"/><circle cx=\"37\" cy=\"29.500\" r=\"1.800\" fill=\"#d22f27\"/><ellipse cx=\"36\" cy=\"33\" rx=\"27\" ry=\"10\" fill=\"none\" stroke=\"#000\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M9 33c0 12 8 23 18 25h18c10-2 18-13 18-25\" fill=\"none\" stroke=\"#000\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>",
  "curry-bowl": "<path d=\"M9 36h54c0 11-8 20-18 22H27C17 56 9 47 9 36z\" fill=\"#d0cfce\"/><path d=\"M52 36h11c0 11-8 20-18 22h-6c8-4 13-12 13-22z\" fill=\"#9b9b9a\"/><ellipse cx=\"36\" cy=\"36\" rx=\"27\" ry=\"10\" fill=\"#e27022\"/><path d=\"M15 36c3-4 11-7 21-7 6 0 12 1 16 3-5 5-18 8-37 4z\" fill=\"#f4aa41\"/><path d=\"M27 36q3-4 6-1M42 38q3-3 6-1\" fill=\"none\" stroke=\"#5c9e31\" stroke-width=\"3\" stroke-linecap=\"round\"/><ellipse cx=\"36\" cy=\"36\" rx=\"27\" ry=\"10\" fill=\"none\" stroke=\"#000\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M9 36c0 11 8 20 18 22h18c10-2 18-11 18-22M29 21q-4-4 0-7t0-7M43 21q-4-4 0-7t0-7\" fill=\"none\" stroke=\"#000\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>",
  "oil-bottle": "<path d=\"M29 18h14v5c0 4 8 6 8 14v24a4 4 0 0 1-4 4H25a4 4 0 0 1-4-4V37c0-8 8-10 8-14z\" fill=\"#fcea2b\"/><path d=\"M43 18v5c0 4 8 6 8 14v24a4 4 0 0 1-4 4h-6c3 0 4-2 4-4V37c0-8-6-10-6-14v-5z\" fill=\"#f1b31c\"/><rect x=\"28\" y=\"8\" width=\"16\" height=\"10\" rx=\"2\" fill=\"#5c9e31\"/><rect x=\"21\" y=\"39\" width=\"30\" height=\"17\" fill=\"#fff\"/><path d=\"M36 41.500c3 4 4.500 6 4.500 8a4.500 4.500 0 0 1-9 0c0-2 1.500-4 4.500-8z\" fill=\"#f4aa41\"/><rect x=\"28\" y=\"8\" width=\"16\" height=\"10\" rx=\"2\" fill=\"none\" stroke=\"#000\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M29 18v5c0 4-8 6-8 14v24a4 4 0 0 0 4 4h22a4 4 0 0 0 4-4V37c0-8-8-10-8-14v-5M21 39h30M21 56h30\" fill=\"none\" stroke=\"#000\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>",
  "jaggery": "<path d=\"M22 21c8-4 18-4 26 0l9 27c-9 8-33 8-42 0z\" fill=\"#c9772b\"/><path d=\"M48 21l9 27c-4 4-11 6-17 6 5-9 5-22 2-35 2 0 4 1 6 2z\" fill=\"#8f4d1b\"/><ellipse cx=\"35\" cy=\"21\" rx=\"13\" ry=\"4\" fill=\"#f4aa41\"/><path d=\"M22 21c8-4 18-4 26 0l9 27c-9 8-33 8-42 0zM22 21c7 4 19 4 26 0M28 32l4 3M25 42l3-2M36 44l4 2\" fill=\"none\" stroke=\"#000\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M45 52l9-4 8 5-2 9H48z\" fill=\"#f4aa41\"/><path d=\"M45 52l9-4 8 5-2 9H48z\" fill=\"none\" stroke=\"#000\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>",
  "sugar-cubes": "<path d=\"M11 39l12-6 12 6v13l-12 6-12-6z\" fill=\"#fff\"/><path d=\"M23 45l12-6v13l-12 6z\" fill=\"#c5dcea\"/><path d=\"M11 39l12-6 12 6v13l-12 6-12-6zM11 39l12 6 12-6M23 45v13\" fill=\"none\" stroke=\"#000\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M37 39l12-6 12 6v13l-12 6-12-6z\" fill=\"#fff\"/><path d=\"M49 45l12-6v13l-12 6z\" fill=\"#c5dcea\"/><path d=\"M37 39l12-6 12 6v13l-12 6-12-6zM37 39l12 6 12-6M49 45v13\" fill=\"none\" stroke=\"#000\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M24 18l12-6 12 6v13l-12 6-12-6z\" fill=\"#fff\"/><path d=\"M36 24l12-6v13l-12 6z\" fill=\"#c5dcea\"/><path d=\"M24 18l12-6 12 6v13l-12 6-12-6zM24 18l12 6 12-6M36 24v13\" fill=\"none\" stroke=\"#000\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>",
  "spice-bowl": "<path d=\"M16 38c3-9 12-22 20-22s17 13 20 22z\" fill=\"#e27022\"/><path d=\"M36 16c8 0 17 13 20 22H40c2-8 1-16-4-22z\" fill=\"#d22f27\"/><path d=\"M9 38h54c-1 11-8 18-17 21H26c-9-3-16-10-17-21z\" fill=\"#a57939\"/><path d=\"M52 38h11c-1 11-8 18-17 21h-7c8-4 13-11 13-21z\" fill=\"#6a462f\"/><path d=\"M16 38c3-9 12-22 20-22s17 13 20 22M9 38h54c-1 11-8 18-17 21H26c-9-3-16-10-17-21z\" fill=\"none\" stroke=\"#000\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M29 30h.1M36 25h.1M41 32h.1M33 34h.1\" fill=\"none\" stroke=\"#000\" stroke-width=\"2.600\" stroke-linecap=\"round\"/>",
  "chips-packet": "<path d=\"M17 9h38l-3 8c2 12 2 26 0 38l3 8H17l3-8c-2-12-2-26 0-38z\" fill=\"#ea5a47\"/><path d=\"M46 9h9l-3 8c2 12 2 26 0 38l3 8h-9c3-16 3-38 0-54z\" fill=\"#d22f27\"/><ellipse cx=\"35\" cy=\"38\" rx=\"12\" ry=\"9.500\" fill=\"#fcea2b\" transform=\"rotate(-18 35 38)\"/><path d=\"M17 9h38l-3 8c2 12 2 26 0 38l3 8H17l3-8c-2-12-2-26 0-38zM20 17h32M20 55h32\" fill=\"none\" stroke=\"#000\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><ellipse cx=\"35\" cy=\"38\" rx=\"12\" ry=\"9.500\" transform=\"rotate(-18 35 38)\" fill=\"none\" stroke=\"#000\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M31 38l3-1.500M37 41l3-1.500M36 34h.1\" fill=\"none\" stroke=\"#000\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>",
  "coriander": "<path d=\"M37 65c0-12-1-24-1-38M36 48c-4-3-9-5-14-6M37 53c4-4 8-6 13-7\" fill=\"none\" stroke=\"#5c9e31\" stroke-width=\"5\" stroke-linecap=\"round\"/><path d=\"M37 65c0-12-1-24-1-38M36 48c-4-3-9-5-14-6M37 53c4-4 8-6 13-7\" fill=\"none\" stroke=\"#000\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><g transform=\"translate(36 24) scale(1.45) translate(-36 -24)\"><g transform=\"rotate(0 35 24)\"><path d=\"M35 24c-3 1-6 0-7-3-3-1-3-5 0-6 0-3 3-4 4-3 1-3 5-3 6 0 1-1 4 0 4 3 3 1 3 5 0 6-1 3-4 4-7 3z\" fill=\"#b1cc33\"/><path d=\"M35 24c-3 1-6 0-7-3-3-1-3-5 0-6 0-3 3-4 4-3 1-3 5-3 6 0 1-1 4 0 4 3 3 1 3 5 0 6-1 3-4 4-7 3z\" fill=\"none\" stroke=\"#000\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></g></g><g transform=\"translate(18 38) scale(1.25) translate(-18 -38)\"><g transform=\"rotate(-50 18 39)\"><path d=\"M18 39c-3 1-6 0-7-3-3-1-3-5 0-6 0-3 3-4 4-3 1-3 5-3 6 0 1-1 4 0 4 3 3 1 3 5 0 6-1 3-4 4-7 3z\" fill=\"#5c9e31\"/><path d=\"M18 39c-3 1-6 0-7-3-3-1-3-5 0-6 0-3 3-4 4-3 1-3 5-3 6 0 1-1 4 0 4 3 3 1 3 5 0 6-1 3-4 4-7 3z\" fill=\"none\" stroke=\"#000\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></g></g><g transform=\"translate(54 42) scale(1.25) translate(-54 -42)\"><g transform=\"rotate(50 54 43)\"><path d=\"M54 43c-3 1-6 0-7-3-3-1-3-5 0-6 0-3 3-4 4-3 1-3 5-3 6 0 1-1 4 0 4 3 3 1 3 5 0 6-1 3-4 4-7 3z\" fill=\"#5c9e31\"/><path d=\"M54 43c-3 1-6 0-7-3-3-1-3-5 0-6 0-3 3-4 4-3 1-3 5-3 6 0 1-1 4 0 4 3 3 1 3 5 0 6-1 3-4 4-7 3z\" fill=\"none\" stroke=\"#000\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></g></g>"
};
