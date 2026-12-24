import { foodId, foodParts, matchCategory } from './foodMatch.ts';

export interface StockLike {
  id: string;
  name: string;
  category: string;
  days_left: number | null;
  freshness: string;
}

export interface Idea {
  id: string;
  title: string;
  /** The food at home it is made from, soonest due first. */
  uses: { id: string; name: string; days_left: number | null }[];
  /** At most two things to buy, in plain words ("onions"). */
  missing: string[];
  note?: string;
}

/**
 * needs: one of each is wanted ("rice|sona masoori": either will do, the first is the one to buy).
 * hero: due soon, any of these is a reason to cook it. nice: goes in too when it is due.
 * '~rice' is rice already cooked. Salt, sugar, oil, water and everyday spices are taken as read, so no idea names them as needed.
 */
interface Meal {
  title: string;
  needs: string[];
  hero: string[];
  nice?: string[];
  note: string;
}

const RICE = 'rice|sona masoori';
const DAL = 'dal|toor dal|moong dal|masoor dal|masoor|moong';
const FISH = 'fish|pomfret|surmai|bangda|rohu|salmon';
const VEG = 'carrots|peas|french beans|capsicum|cauliflower|cabbage|corn|chopped veg';
const FRUIT = 'apples|bananas|papaya|pomegranate|grapes|mangoes|strawberries|chikoo|pineapple|muskmelon|pears|oranges';
const SAMBAR_VEG = 'drumstick|brinjal|pumpkin|okra|bottle gourd|radish|carrots';

export const MEALS: Meal[] = [
  // dairy
  { title: 'Paneer bhurji', needs: ['paneer', 'onions', 'tomatoes'], hero: ['paneer', 'tomatoes'], nice: ['capsicum', 'coriander'], note: 'Crumble the paneer into fried onion and tomato. Ready in 15 minutes.' },
  { title: 'Palak paneer', needs: ['spinach', 'paneer'], hero: ['spinach', 'paneer'], nice: ['onions', 'tomatoes', 'cream'], note: 'Blanch and blend the spinach, then warm the paneer in it.' },
  { title: 'Matar paneer', needs: ['peas', 'paneer', 'tomatoes'], hero: ['peas', 'paneer'], nice: ['onions', 'cream'], note: 'Simmer peas and paneer in a quick tomato gravy.' },
  { title: 'Curd rice', needs: ['curd', `~rice|${RICE}`], hero: ['curd', '~rice'], nice: ['curry leaves', 'cucumber', 'pomegranate', 'coriander'], note: 'Mash soft rice with curd and pour a mustard seed tadka over it.' },
  { title: 'Kadhi', needs: ['curd|buttermilk', 'besan'], hero: ['curd', 'buttermilk'], nice: ['curry leaves', 'onions', 'coriander'], note: 'Sour curd is best here. Whisk it with besan and simmer slowly.' },
  { title: 'Cucumber raita', needs: ['curd', 'cucumber'], hero: ['curd', 'cucumber'], nice: ['mint', 'coriander'], note: 'Grate the cucumber, squeeze it and stir it into the curd.' },
  { title: 'Rice kheer', needs: ['milk', RICE], hero: ['milk'], nice: ['cream'], note: 'Cook a handful of rice slowly in the milk until it thickens.' },
  { title: 'Fresh paneer from the milk', needs: ['milk', 'lemons'], hero: ['milk'], note: 'Boil the milk, add lemon juice, then strain and press it.' },
  // greens & herbs
  { title: 'Palak dal', needs: ['spinach', DAL], hero: ['spinach'], nice: ['tomatoes', 'garlic'], note: 'Stir chopped spinach into the cooked dal and finish with a garlic tadka.' },
  { title: 'Aloo palak', needs: ['spinach', 'potatoes'], hero: ['spinach', 'potatoes'], nice: ['garlic', 'tomatoes'], note: 'Fry the potatoes first, then let the spinach wilt around them.' },
  { title: 'Methi thepla', needs: ['fenugreek', 'atta'], hero: ['fenugreek'], nice: ['curd', 'coriander'], note: 'Knead chopped methi into the atta. They keep for two days.' },
  { title: 'Aloo methi', needs: ['fenugreek', 'potatoes'], hero: ['fenugreek', 'potatoes'], nice: ['garlic'], note: 'Toss small potato cubes with methi leaves until crisp at the edges.' },
  { title: 'Green chutney', needs: ['coriander'], hero: ['coriander', 'mint'], nice: ['mint', 'chilli', 'lemons', 'coconut'], note: 'Blend it with green chilli and lemon. It freezes well in an ice tray.' },
  { title: 'Kothimbir vadi', needs: ['coriander', 'besan'], hero: ['coriander'], note: 'Steam a coriander and besan dough, slice it and fry the slices.' },
  // vegetables
  { title: 'Aloo gobi', needs: ['cauliflower', 'potatoes'], hero: ['cauliflower', 'potatoes'], nice: ['tomatoes', 'ginger', 'coriander'], note: 'Cook it covered on a low flame with haldi and jeera.' },
  { title: 'Tomato rice', needs: ['tomatoes', `~rice|${RICE}`], hero: ['tomatoes', '~rice'], nice: ['onions', 'curry leaves', 'coriander'], note: 'Cook the tomatoes down to a thick masala, then fold in the rice.' },
  { title: 'Tomato soup', needs: ['tomatoes'], hero: ['tomatoes'], nice: ['garlic', 'cream', 'carrots'], note: 'Soft tomatoes are the best ones for it. Roast, blend and season.' },
  { title: 'Baingan bharta', needs: ['brinjal', 'onions', 'tomatoes'], hero: ['brinjal'], nice: ['garlic', 'coriander', 'peas'], note: 'Char the brinjal on the flame, peel it and mash it into the masala.' },
  { title: 'Vangi batata bhaji', needs: ['brinjal', 'potatoes'], hero: ['brinjal', 'potatoes'], nice: ['tomatoes', 'coriander'], note: 'A quick brinjal and potato bhaji. Crushed peanuts make it better.' },
  { title: 'Bhindi fry', needs: ['okra'], hero: ['okra'], nice: ['onions'], note: 'Dry the bhindi well before you cut it, and fry it uncovered.' },
  { title: 'Cabbage bhaji', needs: ['cabbage'], hero: ['cabbage'], nice: ['peas', 'carrots', 'potatoes', 'curry leaves'], note: 'Shred it fine and cook it fast so that it keeps some bite.' },
  { title: 'Capsicum zunka', needs: ['capsicum', 'besan'], hero: ['capsicum'], nice: ['onions', 'coriander'], note: 'Sprinkle dry besan over the frying capsicum and let it steam.' },
  { title: 'Gavar batata bhaji', needs: ['cluster beans', 'potatoes'], hero: ['cluster beans'], nice: ['garlic'], note: 'String the gavar, then cook it soft with potatoes and ajwain.' },
  { title: 'Lauki chana dal', needs: ['bottle gourd', 'chana dal'], hero: ['bottle gourd'], nice: ['tomatoes', 'coriander'], note: 'Both go in the pressure cooker together.' },
  { title: 'Crispy karela', needs: ['bitter gourd'], hero: ['bitter gourd'], nice: ['onions'], note: 'Slice it thin, salt it, squeeze out the bitter juice and fry.' },
  { title: 'Sweet and sour pumpkin', needs: ['pumpkin'], hero: ['pumpkin'], note: 'Cook it with methi seeds and finish with amchur and a little gur.' },
  { title: 'Beetroot with coconut', needs: ['beetroot', 'coconut'], hero: ['beetroot', 'coconut'], nice: ['curry leaves'], note: 'Grate the beetroot, stir-fry it with mustard seeds and add the coconut.' },
  { title: 'Gajar halwa', needs: ['carrots', 'milk'], hero: ['carrots', 'milk'], nice: ['khoya', 'cream'], note: 'Grate the carrots and cook them in milk until it is all soaked up.' },
  { title: 'Mushroom masala', needs: ['mushrooms', 'onions', 'tomatoes'], hero: ['mushrooms'], nice: ['peas', 'capsicum', 'cream'], note: 'Fry the mushrooms on a high flame first so that they brown.' },
  { title: 'Corn chaat', needs: ['corn', 'onions'], hero: ['corn'], nice: ['tomatoes', 'lemons', 'coriander', 'capsicum'], note: 'Boil the corn, then toss it with onion, lemon and chaat masala.' },
  { title: 'Sprouts usal', needs: ['sprouts', 'onions'], hero: ['sprouts'], nice: ['tomatoes', 'coriander', 'coconut'], note: 'Simmer the sprouts in an onion masala. Good with pav.' },
  { title: 'Vegetable sambar', needs: ['toor dal', SAMBAR_VEG], hero: SAMBAR_VEG.split('|'), nice: ['tomatoes', 'curry leaves', 'coriander', ...SAMBAR_VEG.split('|')], note: 'Any firm vegetable works. Cook it in the dal with sambar masala.' },
  // rice, bread & breakfast
  { title: 'Vegetable pulao', needs: [RICE, VEG], hero: VEG.split('|'), nice: ['onions', 'mint', 'paneer', ...VEG.split('|')], note: 'One pot: fry the vegetables with whole spices, then add the rice.' },
  { title: 'Vegetable fried rice', needs: [`~rice|${RICE}`, 'carrots|capsicum|cabbage|spring onions|french beans|peas|corn|chopped veg'], hero: ['~rice', 'spring onions', 'capsicum', 'cabbage', 'carrots'], nice: ['spring onions', 'capsicum', 'cabbage', 'carrots', 'french beans', 'peas'], note: 'Cold rice from yesterday is best. Keep the flame high.' },
  { title: 'Lemon rice', needs: [`~rice|${RICE}`, 'lemons'], hero: ['~rice', 'lemons'], nice: ['curry leaves', 'coriander'], note: 'Tadka of mustard seeds, haldi and peanuts, then rice and lemon juice.' },
  { title: 'Kanda batata poha', needs: ['poha', 'onions', 'potatoes'], hero: ['onions', 'potatoes'], nice: ['peas', 'curry leaves', 'coriander', 'lemons'], note: 'Rinse the poha just before it goes into the pan.' },
  { title: 'Vegetable upma', needs: ['suji', 'onions'], hero: ['carrots', 'peas', 'french beans', 'curry leaves', 'chopped veg'], nice: ['carrots', 'peas', 'french beans', 'curry leaves', 'chopped veg'], note: 'Roast the suji first. Any small bits of vegetable can go in.' },
  { title: 'Bread upma', needs: ['bread|pav', 'onions'], hero: ['bread', 'pav'], nice: ['tomatoes', 'curry leaves', 'capsicum', 'coriander'], note: 'Dry bread is fine. Toss the cubes in an onion and tomato masala.' },
  { title: 'Vegetable sandwich', needs: ['bread', 'tomatoes', 'cucumber'], hero: ['bread', 'cucumber'], nice: ['beetroot', 'potatoes', 'coriander', 'capsicum', 'cheese', 'butter'], note: 'Bombay style: green chutney, thin slices and chaat masala.' },
  { title: 'Chilli cheese toast', needs: ['cheese', 'bread'], hero: ['cheese', 'bread'], nice: ['capsicum', 'chilli', 'butter'], note: 'Grate the cheese, add chilli and toast it on a tawa with a lid.' },
  { title: 'Pav bhaji', needs: ['pav', 'potatoes', 'tomatoes'], hero: ['pav', 'cauliflower', 'peas', 'capsicum', 'tomatoes'], nice: ['cauliflower', 'peas', 'capsicum', 'carrots', 'onions', 'butter'], note: 'Boil and mash whatever vegetables you have into the masala.' },
  { title: 'Onion tomato uttapam', needs: ['dosa batter', 'onions'], hero: ['dosa batter'], nice: ['tomatoes', 'capsicum', 'coriander'], note: 'Older, sour batter makes the best ones. Press the topping in.' },
  { title: 'Masala roti', needs: ['roti', 'onions'], hero: ['roti'], nice: ['tomatoes', 'coriander', 'curry leaves'], note: 'Tear up old rotis and toss them in an onion tadka.' },
  { title: 'Dal paratha', needs: ['~dal|~toor dal|~moong dal|~masoor dal', 'atta'], hero: ['~dal', '~toor dal', '~moong dal', '~masoor dal'], nice: ['coriander', 'onions'], note: 'Knead the leftover dal straight into the atta. No water needed.' },
  // fruit
  { title: 'Banana sheera', needs: ['bananas', 'suji'], hero: ['bananas'], nice: ['milk'], note: 'Spotty bananas are the sweetest. Mash them into roasted suji.' },
  { title: 'Banana milkshake', needs: ['bananas', 'milk'], hero: ['bananas', 'milk'], note: 'Blend it cold with a pinch of elaichi.' },
  { title: 'Mango lassi', needs: ['mangoes', 'curd'], hero: ['mangoes', 'curd'], note: 'Blend it with a little sugar and elaichi.' },
  { title: 'Fruit chaat', needs: [FRUIT, FRUIT], hero: FRUIT.split('|'), nice: ['lemons', ...FRUIT.split('|')], note: 'Cut up what is ripe, then add lemon and chaat masala.' },
  // eggs, chicken & fish: only when they are at home already
  { title: 'Masala omelette', needs: ['eggs', 'onions'], hero: ['eggs'], nice: ['tomatoes', 'coriander', 'capsicum', 'cheese'], note: 'Ten minutes, and good with pav.' },
  { title: 'Egg curry', needs: ['eggs', 'onions', 'tomatoes'], hero: ['eggs', 'tomatoes'], nice: ['coriander', 'curd'], note: 'Boil the eggs while the onion and tomato gravy cooks.' },
  { title: 'French toast', needs: ['bread', 'eggs', 'milk'], hero: ['bread', 'eggs', 'milk'], nice: ['bananas', 'butter'], note: 'Slightly dry bread soaks up more.' },
  { title: 'Chicken curry', needs: ['chicken', 'onions', 'tomatoes'], hero: ['chicken'], nice: ['curd', 'coriander', 'potatoes'], note: 'Brown the onions well before the chicken goes in.' },
  { title: 'Chilli chicken', needs: ['chicken', 'capsicum', 'onions'], hero: ['chicken', 'capsicum'], nice: ['spring onions'], note: 'Fry the chicken first, then toss it all on a high flame.' },
  { title: 'Keema matar', needs: ['keema', 'peas', 'onions'], hero: ['keema'], nice: ['tomatoes', 'mint', 'coriander'], note: 'Let the keema brown before you add the peas.' },
  { title: 'Fish fry', needs: [FISH, 'lemons'], hero: FISH.split('|'), nice: ['coriander'], note: 'Rub it with haldi, chilli and lemon, coat it in suji and shallow fry.' },
  { title: 'Prawn masala', needs: ['prawns', 'onions', 'tomatoes'], hero: ['prawns'], nice: ['coriander', 'curry leaves'], note: 'The prawns go in last: three minutes is enough.' },
];

/** The food's id, with a ~ in front when it is already cooked. */
const idOf = (food: string) => (food[0] === '~' ? `~${foodId(food.slice(1))}` : foodId(food));
/** Ready for the cook's hand: chopped onions are onions still. */
const READIED = /\b(chopped|cut|sliced|grated|peeled|boiled)\b/i;
const STATES = new Set(['frozen', 'boiled', 'cooked', 'leftover', 'leftovers', 'homemade'].map(foodId));
/** Prepared food that is still an ingredient. */
const INGREDIENTS = new Set(['dosa batter', 'chopped veg', 'sprouts', 'roti'].map(foodId));

/** What an item can be in a meal; null when it is a dish of its own or a mix we can't place. */
function ingredient(x: StockLike): string | null {
  const parts = foodParts(x.name).filter((p) => !STATES.has(p));
  if (parts.length !== 1) return null;
  const id = parts[0] === foodId('frozen peas') ? foodId('peas') : parts[0];
  const cooked = !READIED.test(x.name) && !INGREDIENTS.has(id) && (x.category === 'prep' || /\b(cooked|leftovers?)\b/i.test(x.name));
  return cooked ? `~${id}` : id;
}

const COMPILED = MEALS.map((m) => ({
  ...m,
  id: m.title.toLowerCase().replace(/ /g, '-'),
  slots: m.needs.map((n) => {
    const alts = n.split('|');
    const buy = alts.find((a) => a[0] !== '~')?.replace('fenugreek', 'methi') ?? '';
    // nobody is told to go and buy meat, fish or eggs, or yesterday's dal
    return { ids: alts.map(idOf), buy: buy && matchCategory(buy) !== 'meat' ? buy : null };
  }),
  heroes: new Set(m.hero.map(idOf)),
  extra: (m.nice ?? []).map(idOf),
}));

const isDue = (x: StockLike) => x.freshness === 'soon' || x.freshness === 'today';
/** A guessed day that has passed is no more pressing than today. */
const daysOf = (x: StockLike) => Math.max(0, x.days_left ?? Number.POSITIVE_INFINITY);
const soonest = (a: StockLike, b: StockLike) => daysOf(a) - daysOf(b);
const lower = (name: string) => (/[A-Z]/.test(name.slice(1)) ? name : name[0].toLowerCase() + name.slice(1));

/** What to cook with the food that is due soon, best first. Food that has gone off is never in it. */
export function ideas(items: StockLike[], max = 3): Idea[] {
  const home = items.filter((x) => x.freshness !== 'expired' && x.name.trim()).sort(soonest);
  if (!home.some(isDue)) return [];
  const byFood = new Map<string, StockLike[]>();
  for (const x of home) {
    const id = ingredient(x);
    if (id) byFood.set(id, [...(byFood.get(id) ?? []), x]);
  }

  const found: { idea: Idea; days: number; due: number }[] = [];
  const add = (idea: Omit<Idea, 'uses'>, used: StockLike[], days: number) =>
    found.push({ idea: { ...idea, uses: [...used].sort(soonest).map((x) => ({ id: x.id, name: x.name, days_left: x.days_left })) }, days, due: used.filter(isDue).length });

  for (const m of COMPILED) {
    const used = new Map<string, StockLike>(); // by food: two packs of milk are one ingredient
    const missing: string[] = [];
    let possible = true;
    for (const s of m.slots) {
      const at = s.ids.filter((id) => !used.has(id) && byFood.has(id)).map((id) => [id, byFood.get(id)![0]] as const).sort((a, b) => soonest(a[1], b[1]))[0];
      if (at) used.set(...at);
      else if (s.buy) missing.push(s.buy);
      else possible = false;
    }
    if (!possible || missing.length > 2) continue;
    for (const id of m.extra) {
      const x = byFood.get(id)?.[0];
      if (x && isDue(x) && !used.has(id)) used.set(id, x);
    }
    const heroes = [...used].filter(([id, x]) => m.heroes.has(id) && isDue(x)).map(([, x]) => daysOf(x));
    if (heroes.length) add({ id: m.id, title: m.title, missing, note: m.note }, [...used.values()], Math.min(...heroes));
  }

  // cooked food nothing above uses up
  const taken = new Set(found.flatMap((f) => f.idea.uses.map((u) => u.id)));
  const titles = new Set<string>();
  for (const x of home) {
    const title = `Finish the ${lower(x.name.trim())}`;
    if (x.category !== 'prep' || !isDue(x) || taken.has(x.id) || titles.has(title)) continue;
    titles.add(title);
    add({ id: `finish-${x.id}`, title, missing: [], note: 'It is ready to eat: have it before you cook anything new.' }, [x], daysOf(x));
  }

  return found
    .sort((a, b) => a.days - b.days || b.due - a.due || a.idea.missing.length - b.idea.missing.length)
    .slice(0, max)
    .map((f) => f.idea);
}
