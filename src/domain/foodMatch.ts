/**
 * Item name → OpenMoji food icon, by keyword (English + common Hindi/Indian
 * names). Pure so it can be unit-tested; scripts/build-food-icons.ts bundles
 * exactly the icons listed here.
 *
 * Matching: whole words (plural "s"/"es" allowed), longest keyword wins, so
 * "mango pickle" → pickle, "coconut milk" → coconut, "butter chicken" → chicken.
 */
export const FOOD_KEYWORDS: Record<string, string[]> = {
  // dairy
  'glass-of-milk': ['milk', 'doodh', 'dudh', 'buttermilk', 'chaas', 'chhaas', 'lassi', 'cream', 'malai'],
  'cheese-wedge': ['cheese', 'cheddar', 'mozzarella', 'khoya', 'mawa'],
  butter: ['butter', 'makhan', 'makkhan', 'margarine'],
  egg: ['egg', 'anda', 'ande'],
  cooking: ['omelette', 'omelet', 'fried egg', 'bhurji'],
  // bakery & breads
  bread: ['bread', 'pav', 'pao', 'double roti', 'loaf', 'bun', 'toast'],
  'baguette-bread': ['baguette'],
  flatbread: ['roti', 'chapati', 'chapatti', 'phulka', 'paratha', 'parantha', 'naan', 'kulcha', 'tortilla', 'wrap', 'dosa', 'uttapam', 'appam', 'thepla'],
  croissant: ['croissant'],
  bagel: ['bagel'],
  cookie: ['cookie', 'cracker', 'biscuit', 'rusk', 'khari', 'nankhatai'],
  shortcake: ['cake', 'pastry'],
  cupcake: ['cupcake', 'muffin'],
  doughnut: ['doughnut', 'donut'],
  pie: ['pie', 'tart', 'quiche'],
  waffle: ['waffle'],
  pancakes: ['pancake', 'cheela', 'chilla'],
  // grains & staples
  'cooked-rice': ['rice', 'chawal', 'basmati', 'sona masoori', 'poha', 'idli rice'],
  'sheaf-of-rice': ['atta', 'flour', 'maida', 'besan', 'wheat', 'gehun', 'sooji', 'suji', 'rava', 'semolina', 'oats', 'ragi', 'bajra', 'jowar', 'millet', 'dalia', 'cornflour'],
  beans: ['chana', 'chole', 'chickpea', 'rajma', 'kidney bean', 'beans', 'lobia', 'soya chunks'],
  'bowl-with-spoon': ['curd', 'dahi', 'yogurt', 'yoghurt', 'raita', 'shrikhand', 'batter', 'dosa batter', 'idli batter', 'soup', 'khichdi', 'porridge', 'cereal', 'muesli', 'upma', 'halwa', 'kheer', 'custard'],
  // vegetables
  tomato: ['tomato', 'tamatar'],
  onion: ['onion', 'pyaz', 'pyaaz', 'kanda', 'shallot', 'spring onion'],
  garlic: ['garlic', 'lahsun', 'lehsun', 'lasun'],
  'ginger-root': ['ginger', 'adrak', 'adrakh', 'ginger garlic paste'],
  potato: ['potato', 'aloo', 'aaloo', 'batata', 'sweet potato', 'shakarkandi'],
  carrot: ['carrot', 'gajar', 'radish', 'mooli', 'beetroot', 'chukandar'],
  'hot-pepper': ['chilli', 'chili', 'chillies', 'mirch', 'mirchi', 'green chilli', 'red chilli', 'chilli powder', 'jalapeno'],
  'bell-pepper': ['capsicum', 'bell pepper', 'shimla mirch'],
  cucumber: ['cucumber', 'kheera', 'kakdi', 'zucchini', 'lauki', 'gourd', 'tinda', 'karela', 'turai'],
  'leafy-green': ['spinach', 'palak', 'methi', 'fenugreek', 'greens', 'lettuce', 'cabbage', 'patta gobi', 'sarson', 'saag', 'basil', 'tulsi'],
  broccoli: ['broccoli', 'cauliflower', 'gobi', 'phool gobi'],
  'pea-pod': ['peas', 'matar', 'mutter', 'green peas', 'beans green', 'french beans', 'bhindi', 'okra', 'ladyfinger', 'lady finger'],
  'ear-of-corn': ['corn', 'makka', 'makki', 'bhutta', 'sweetcorn', 'sweet corn'],
  'brown-mushroom': ['mushroom'],
  eggplant: ['brinjal', 'baingan', 'eggplant', 'aubergine'],
  // fruit
  lemon: ['lemon', 'lime', 'nimbu', 'nimboo'],
  banana: ['banana', 'kela', 'plantain'],
  mango: ['mango', 'aam', 'alphonso', 'hapus'],
  'red-apple': ['apple', 'seb', 'saib'],
  grapes: ['grapes', 'angoor', 'raisins', 'kishmish'],
  watermelon: ['watermelon', 'tarbooz', 'tarbuj'],
  melon: ['melon', 'kharbooja', 'muskmelon', 'papaya', 'papita'],
  pineapple: ['pineapple', 'ananas'],
  strawberry: ['strawberry', 'strawberries'],
  tangerine: ['orange', 'santra', 'mosambi', 'sweet lime', 'kinnow', 'mandarin', 'tangerine'],
  pear: ['pear', 'nashpati', 'guava', 'amrood', 'peru'],
  peach: ['peach', 'plum', 'apricot', 'chiku', 'chikoo', 'sapota'],
  cherries: ['cherries', 'cherry'],
  'kiwi-fruit': ['kiwi'],
  coconut: ['coconut', 'nariyal', 'coconut milk', 'coconut water', 'tender coconut'],
  avocado: ['avocado'],
  blueberries: ['blueberries', 'berries', 'jamun'],
  pomegranate: ['pomegranate', 'anar', 'anaar'],
  // meat & fish
  'poultry-leg': ['chicken', 'murgh', 'murgi', 'turkey'],
  'cut-of-meat': ['mutton', 'meat', 'lamb', 'goat', 'gosht', 'keema', 'mince', 'pork', 'beef'],
  fish: ['fish', 'machli', 'machhi', 'rohu', 'pomfret', 'surmai', 'salmon', 'tuna', 'bangda'],
  shrimp: ['prawn', 'prawns', 'shrimp', 'jhinga'],
  bacon: ['bacon', 'ham', 'salami'],
  // cooked / prep
  'curry-bowl': ['leftovers', 'leftover', 'sabzi', 'sabji', 'bhaji', 'curry', 'gravy', 'stew', 'sambar', 'rasam', 'kadhi', 'korma', 'chicken curry', 'paneer butter masala', 'chana masala'],
  'shallow-pan-of-food': ['biryani', 'pulao', 'pulav', 'fried rice', 'paella'],
  'curry-rice': ['rajma chawal', 'dal chawal', 'curry rice', 'thali'],
  spaghetti: ['pasta', 'spaghetti', 'macaroni', 'penne'],
  'steaming-bowl': ['noodles', 'maggi', 'ramen', 'hakka', 'chowmein'],
  pizza: ['pizza'],
  sandwich: ['sandwich', 'vada pav', 'burger'],
  dumpling: ['momo', 'momos', 'dumpling', 'modak', 'gujiya'],
  'green-salad': ['salad', 'chopped veg', 'chopped vegetables', 'sprouts', 'kosambari'],
  falafel: ['falafel', 'vada', 'pakora', 'pakoda', 'bonda', 'tikki', 'cutlet', 'kebab', 'kabab'],
  burrito: ['burrito', 'frankie', 'kathi roll', 'roll'],
  // snacks & sweets
  popcorn: ['popcorn'],
  'chocolate-bar': ['chocolate', 'cocoa', 'chocolate chip', 'choco chip'],
  candy: ['candy', 'mints', 'toffee', 'sweets', 'mithai', 'ladoo', 'laddu', 'barfi', 'peda', 'jalebi', 'gulab jamun', 'rasgulla'],
  peanuts: ['peanut', 'peanuts', 'moongphali', 'groundnut', 'peanut butter', 'chikki'],
  chestnut: ['nuts', 'almonds', 'badam', 'cashew', 'kaju', 'walnut', 'akhrot', 'pistachio', 'pista', 'dry fruits', 'makhana', 'trail mix'],
  pretzel: ['pretzel', 'chakli', 'murukku'],
  'ice-cream': ['ice cream', 'icecream', 'kulfi', 'gelato', 'sorbet'],
  // condiments & pantry
  salt: ['salt', 'namak', 'pepper', 'kali mirch'],
  'honey-pot': ['honey', 'shahad', 'jam', 'marmalade', 'syrup'],
  pickle: ['gherkin'],
  jar: ['mustard', 'mayonnaise', 'mayo', 'vinegar', 'paste', 'spread', 'dip', 'hummus', 'nutella'],
  'canned-food': ['tin', 'can', 'canned', 'tinned', 'beans can'],
  paneer: ['paneer', 'cottage cheese', 'tofu'],
  dal: ['dal', 'daal', 'lentil', 'toor', 'arhar', 'moong', 'masoor', 'urad'],
  'jar-with-yellow-content': ['ghee'],
  'sugar-cubes': ['sugar', 'cheeni', 'chini'],
  'spice-bowl': ['dal chini', 'dalchini'],
  jaggery: ['jaggery', 'gur', 'gud'],
  'chips-packet': ['chips', 'namkeen', 'bhujia', 'mixture', 'sev', 'kurkure', 'papad', 'papadum', 'wafers'],
  coriander: ['coriander', 'dhaniya', 'dhania', 'cilantro', 'mint', 'pudina', 'curry leaves', 'kadi patta', 'kari patta', 'herbs'],
  'jar-with-orange-content': ['pickle', 'achaar', 'achar'],
  'jar-with-green-content': ['chutney'],
  'jar-with-red-content': ['sauce', 'ketchup', 'puree'],
  'oil-bottle': ['oil', 'tel'],
  'glass-bottle': ['water', 'mineral water'],
  'french-fries': ['fries', 'french fries'],
  // drinks & frozen
  'hot-beverage': ['tea', 'chai', 'masala chai', 'coffee', 'cocoa powder', 'hot chocolate', 'bournvita', 'horlicks', 'boost'],
  'beverage-box': ['juice', 'frooti', 'maaza', 'tetra pack'],
  'cup-with-straw': ['soda', 'cola', 'coke', 'pepsi', 'cold drink', 'lemonade', 'nimbu pani', 'smoothie', 'shake', 'milkshake', 'jaljeera', 'aam panna', 'rooh afza'],
  'bubble-tea': ['bubble tea', 'boba'],
  'beer-mug': ['beer'],
  'wine-glass': ['wine'],
  ice: ['ice', 'ice cubes', 'frozen peas', 'frozen'],
  'baby-bottle': ['formula', 'baby food'],
};

const norm = (s: string) => ` ${s.toLowerCase().replace(/[^a-zऀ-ॿ]+/g, ' ').trim()} `;

const INDEX: { kw: string; icon: string; re: RegExp }[] = Object.entries(FOOD_KEYWORDS)
  .flatMap(([icon, kws]) => kws.map((kw) => ({ kw, icon, re: new RegExp(` ${kw.replace(/ /g, ' ')}(?:s|es)? `) })))
  .sort((a, b) => b.kw.length - a.kw.length);

/**
 * The food a name is about: of the keywords it contains, the one that ends
 * last (the head noun: "potato chips" is chips, "garlic bread" is bread,
 * "coconut oil" is oil), the longest on a tie ("dhaniya powder" over "dhaniya").
 */
function headMatch(name: string): (typeof INDEX)[number] | undefined {
  const n = name.replace(/ in (?:\w+ )?(?:water|oil|brine) /, ' '); // tuna in water is tuna
  let best: (typeof INDEX)[number] | undefined;
  let bestEnd = -1;
  for (const e of INDEX) {
    const m = e.re.exec(n);
    if (!m) continue;
    const end = m.index + m[0].length;
    if (end > bestEnd) [best, bestEnd] = [e, end]; // INDEX is longest-first, so ties keep the longer keyword
  }
  return best;
}

/** Best icon for an item name, or null (then the category icon is used). */
export function matchFoodIcon(name: string): string | null {
  const n = norm(name);
  if (n.trim() === '') return null;
  return (headMatch(n) ?? searchTerms(name).map((w) => headMatch(norm(w))).find(Boolean))?.icon ?? null;
}

export const FOOD_ICON_NAMES = Object.keys(FOOD_KEYWORDS);

/** Words whose category differs from their icon's (curd shares the bowl with batter, but it's dairy). */
const KEYWORD_CATEGORY: Record<string, string> = { 'coconut milk': 'sauces', 'coconut water': 'drinks', curd: 'dairy', dahi: 'dairy', yogurt: 'dairy', yoghurt: 'dairy', raita: 'dairy', shrikhand: 'dairy' };

/** Category of each food icon (ids from domain/categories). */
const ICON_CATEGORY: Record<string, string> = {
  'glass-of-milk': 'dairy', 'cheese-wedge': 'dairy', butter: 'dairy',
  egg: 'meat', 'poultry-leg': 'meat', 'cut-of-meat': 'meat', fish: 'meat', shrimp: 'meat', bacon: 'meat',
  bread: 'bakery', 'baguette-bread': 'bakery', flatbread: 'bakery', croissant: 'bakery', bagel: 'bakery', shortcake: 'bakery', cupcake: 'bakery', doughnut: 'bakery', pie: 'bakery', waffle: 'bakery', pancakes: 'bakery',
  'cooked-rice': 'grains', 'sheaf-of-rice': 'grains', beans: 'grains', spaghetti: 'grains', 'steaming-bowl': 'grains',
  cooking: 'prep', 'bowl-with-spoon': 'prep', 'curry-bowl': 'prep', 'shallow-pan-of-food': 'prep', 'curry-rice': 'prep', pizza: 'prep', sandwich: 'prep', dumpling: 'prep', 'green-salad': 'prep', falafel: 'prep', burrito: 'prep',
  cookie: 'snacks', popcorn: 'snacks', 'chocolate-bar': 'snacks', candy: 'snacks', peanuts: 'snacks', chestnut: 'snacks', pretzel: 'snacks',
  paneer: 'dairy', dal: 'grains', 'jar-with-yellow-content': 'dairy', 'sugar-cubes': 'spices', jaggery: 'spices', 'spice-bowl': 'spices', 'chips-packet': 'snacks', 'jar-with-orange-content': 'sauces', 'jar-with-green-content': 'sauces', 'jar-with-red-content': 'sauces', 'oil-bottle': 'other', 'glass-bottle': 'drinks', 'french-fries': 'frozen',
  salt: 'spices', 'honey-pot': 'sauces', pickle: 'sauces', jar: 'sauces', 'canned-food': 'other',
  'hot-beverage': 'drinks', 'beverage-box': 'drinks', 'cup-with-straw': 'drinks', 'bubble-tea': 'drinks', 'beer-mug': 'drinks', 'wine-glass': 'drinks',
  ice: 'frozen', 'ice-cream': 'frozen', 'baby-bottle': 'other',
};
const PRODUCE_ICONS = ['tomato', 'onion', 'garlic', 'ginger-root', 'potato', 'carrot', 'hot-pepper', 'bell-pepper', 'cucumber', 'leafy-green', 'broccoli', 'pea-pod', 'ear-of-corn', 'brown-mushroom', 'coriander', 'eggplant', 'lemon', 'banana', 'mango', 'red-apple', 'grapes', 'watermelon', 'melon', 'pineapple', 'strawberry', 'tangerine', 'pear', 'peach', 'cherries', 'kiwi-fruit', 'coconut', 'avocado', 'blueberries', 'pomegranate'];
for (const i of PRODUCE_ICONS) ICON_CATEGORY[i] = 'produce';

/** Spices and masalas have no icon of their own, but they have a category (and a shelf). */
const SPICE_WORDS = [
  'jeera', 'cumin', 'haldi', 'turmeric', 'mirchi powder', 'chilli powder', 'chili powder', 'red chilli', 'lal mirch', 'masala', 'garam masala', 'chaat masala', 'dhaniya powder', 'coriander powder',
  'hing', 'asafoetida', 'elaichi', 'cardamom', 'clove', 'laung', 'cinnamon', 'dalchini', 'rai', 'mustard seeds', 'methi seeds', 'kasuri methi', 'ajwain', 'saunf', 'fennel', 'tej patta', 'bay leaf',
  'kalonji', 'nutmeg', 'jaiphal', 'star anise', 'peppercorn', 'amchur', 'kesar', 'saffron', 'spice', 'spices',
];
const SPICES = SPICE_WORDS.map((kw) => ({ kw, re: new RegExp(` ${kw}(?:s|es)? `) }));

/**
 * Best guess at an item's category from its name, or null. Spices are checked
 * against the longest food keyword: "dhaniya powder" is a spice, "dhaniya" is veg.
 */
export function matchCategory(name: string): string | null {
  const n = norm(name);
  if (n.trim() === '') return null;
  // a name in another script or language (दूध, palak) is matched through its English synonym
  const food = headMatch(n) ?? searchTerms(name).map((w) => headMatch(norm(w))).find(Boolean);
  // "leftover rajma" is about the leftovers, whatever the dish
  if (/ (leftovers?|homemade|home made|cooked) /.test(n)) return 'prep';
  const spice = SPICES.filter((e) => e.re.test(n)).sort((a, b) => b.kw.length - a.kw.length)[0];
  if (spice && (!food || spice.kw.length >= food.kw.length)) return 'spices';
  return food ? (KEYWORD_CATEGORY[food.kw] ?? ICON_CATEGORY[food.icon] ?? null) : null;
}

/** English ↔ Hindi (Roman and Devanagari) names for the same food, so "doodh" or "दूध" finds Milk. */
const SYNONYMS: string[][] = [
  ['milk', 'doodh', 'dudh', 'दूध'],
  ['curd', 'dahi', 'yogurt', 'yoghurt', 'दही'],
  ['paneer', 'cottage cheese', 'पनीर'],
  ['butter', 'makhan', 'makkhan', 'मक्खन'],
  ['ghee', 'घी'],
  ['egg', 'eggs', 'anda', 'ande', 'अंडा', 'अंडे'],
  ['coriander', 'dhaniya', 'dhania', 'cilantro', 'धनिया'],
  ['cumin', 'jeera', 'jira', 'जीरा'],
  ['turmeric', 'haldi', 'हल्दी'],
  ['chilli', 'chili', 'mirch', 'mirchi', 'मिर्च'],
  ['onion', 'pyaz', 'pyaaz', 'kanda', 'प्याज'],
  ['tomato', 'tamatar', 'टमाटर'],
  ['potato', 'aloo', 'alu', 'आलू'],
  ['garlic', 'lahsun', 'lehsun', 'लहसुन'],
  ['ginger', 'adrak', 'अदरक'],
  ['spinach', 'palak', 'पालक'],
  ['okra', 'bhindi', 'lady finger', 'भिंडी'],
  ['cauliflower', 'gobi', 'phool gobi', 'गोभी'],
  ['peas', 'matar', 'मटर'],
  ['lemon', 'nimbu', 'lime', 'नींबू'],
  ['mint', 'pudina', 'पुदीना'],
  ['fenugreek', 'methi', 'मेथी'],
  ['rice', 'chawal', 'चावल'],
  ['flour', 'atta', 'आटा'],
  ['lentils', 'lentil', 'dal', 'daal', 'दाल'],
  ['chickpeas', 'chana', 'chole', 'चना'],
  ['sugar', 'cheeni', 'chini', 'शक्कर', 'चीनी'],
  ['salt', 'namak', 'नमक'],
  ['tea', 'chai', 'चाय'],
  ['bread', 'pav', 'double roti', 'ब्रेड'],
  ['jaggery', 'gur', 'gud', 'गुड़'],
  ['besan', 'gram flour', 'chickpea flour', 'बेसन'],
  ['coconut', 'nariyal', 'narial', 'नारियल'],
];

/** The words to search for a query: the query itself, plus its other names if it's a known food. */
export function searchTerms(q: string): string[] {
  const t = q.trim().toLowerCase();
  if (!t) return [];
  const bare = t.replace(/(es|s)$/, '');
  const g = SYNONYMS.find((group) => group.some((w) => w === t || w === bare));
  return g ? Array.from(new Set([t, ...g])) : [t];
}

/** Produce that lives out of the fridge in an Indian kitchen (basket or counter). */
const COUNTER_ICONS = new Set(['onion', 'potato', 'garlic', 'banana', 'coconut', 'mango', 'pineapple', 'watermelon']);
/** Where something usually lives, when that differs from its category's default; else null. */
export function matchStorage(name: string): 'counter' | null {
  // only the plain vegetable or fruit: "coconut milk" or "aloo paratha" isn't kept in the basket
  const n = norm(name);
  const hit = headMatch(n) ?? searchTerms(name).map((w) => headMatch(norm(w))).find(Boolean);
  return hit && !hit.kw.includes(' ') && COUNTER_ICONS.has(hit.icon) ? 'counter' : null;
}
