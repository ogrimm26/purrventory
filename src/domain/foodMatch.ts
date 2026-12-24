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
  'pea-pod': ['peas', 'matar', 'mutter', 'green peas', 'beans green', 'french beans', 'cluster beans', 'gavar', 'bhindi', 'okra', 'ladyfinger', 'lady finger'],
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

/** The food a name is about; one in another script or language (दूध, vangi) is found through its other names. */
const foodIn = (name: string) => headMatch(norm(name)) ?? otherNames(name).map((w) => headMatch(norm(w))).find(Boolean);

/** Best icon for an item name, or null (then the category icon is used). */
export function matchFoodIcon(name: string): string | null {
  return foodIn(name)?.icon ?? null;
}

export const FOOD_ICON_NAMES = Object.keys(FOOD_KEYWORDS);

/** Words whose category differs from their icon's (curd shares the bowl with batter, but it's dairy). */
const KEYWORD_CATEGORY: Record<string, string> = { 'coconut milk': 'sauces', 'coconut water': 'drinks', curd: 'dairy', dahi: 'dairy', yogurt: 'dairy', yoghurt: 'dairy', raita: 'dairy', shrikhand: 'dairy', raisins: 'snacks', kishmish: 'snacks' };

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
  'coriander seeds', 'dhaniya seeds', 'dhania seeds', 'sesame', 'til', 'poppy seeds', 'tamarind', 'imli', 'kokum', 'dry ginger', 'dry mango powder',
  'kalonji', 'nutmeg', 'jaiphal', 'star anise', 'peppercorn', 'amchur', 'kesar', 'saffron', 'spice', 'spices',
];
const SPICES = SPICE_WORDS.map((kw) => ({ kw, re: new RegExp(` ${kw}(?:s|es)? `) }));

/**
 * Best guess at an item's category from its name, or null. Spices are checked
 * against the longest food keyword: "dhaniya powder" is a spice, "dhaniya" is veg.
 */
export function matchCategory(name: string): string | null {
  // "leftover rajma" is about the leftovers, whatever the dish
  if (/ (leftovers?|homemade|home made|cooked) /.test(norm(name))) return 'prep';
  if (/ frozen /.test(norm(name))) return 'frozen';
  for (const w of [name, ...otherNames(name)]) {
    const c = categoryOf(norm(w));
    if (c) return c;
  }
  const last = foodsIn(name, true).pop();
  return (last && NO_PICTURE.get(last)) || null;
}

function categoryOf(n: string): string | null {
  const food = headMatch(n);
  const spice = SPICES.filter((e) => e.re.test(n)).sort((a, b) => b.kw.length - a.kw.length)[0];
  // the spice must not only come before the food: "jeera rice" is rice, "imli chutney" is chutney
  if (spice && (!food || (spice.kw.length >= food.kw.length && n.lastIndexOf(spice.kw) + spice.kw.length >= n.lastIndexOf(food.kw) + food.kw.length))) return 'spices';
  return food ? (KEYWORD_CATEGORY[food.kw] ?? ICON_CATEGORY[food.icon] ?? null) : null;
}

/**
 * Names for the same food in English, Hindi and Marathi (Roman and Devanagari), so "doodh", "दूध" and "milk" all find
 * Milk. The first is the plain English one. A word that means two foods ("vatana", "alu", "pepper") is in no group.
 */
export const SYNONYMS: string[][] = [
  // dairy & eggs
  ['milk', 'doodh', 'dudh', 'दूध'],
  ['curd', 'dahi', 'yogurt', 'yoghurt', 'दही'],
  ['buttermilk', 'butter milk', 'chaas', 'chhaas', 'chhachh', 'taak', 'छाछ', 'ताक'],
  ['paneer', 'cottage cheese', 'पनीर'],
  ['butter', 'makhan', 'makkhan', 'loni', 'मक्खन', 'लोणी'],
  ['ghee', 'tup', 'toop', 'घी', 'तूप'],
  ['cream', 'malai', 'मलाई'],
  ['cheese', 'चीज़', 'चीज'],
  ['khoya', 'mawa', 'khava', 'खोया', 'मावा', 'खवा'],
  ['egg', 'eggs', 'anda', 'ande', 'andi', 'अंडा', 'अंडे', 'अंडी'],
  // herbs & greens
  ['coriander', 'dhaniya', 'dhania', 'cilantro', 'kothimbir', 'kothmir', 'kothimbeer', 'coriander leaves', 'dhaniya patta', 'dhania patta', 'hara dhaniya', 'hara dhania', 'धनिया', 'कोथिंबीर'],
  ['mint', 'pudina', 'mint leaves', 'पुदीना', 'पुदिना'],
  ['curry leaves', 'kadi patta', 'kadhi patta', 'kari patta', 'curry patta', 'kadipatta', 'kadhipatta', 'karipatta', 'कड़ी पत्ता', 'करी पत्ता', 'कढीपत्ता'],
  ['spinach', 'palak', 'पालक'],
  ['fenugreek', 'methi', 'methi leaves', 'fenugreek leaves', 'मेथी'],
  ['dill', 'shepu', 'शेपू'],
  ['amaranth', 'chaulai', 'चौलाई'],
  ['spring onion', 'hara pyaz', 'hara pyaaz', 'green onion', 'scallion', 'paticha kanda', 'हरा प्याज', 'पातीचा कांदा'],
  // vegetables
  ['onion', 'pyaz', 'pyaaz', 'kanda', 'kande', 'प्याज', 'प्याज़', 'कांदा', 'कांदे'],
  ['tomato', 'tamatar', 'टमाटर', 'टोमॅटो'],
  ['potato', 'aloo', 'aaloo', 'batata', 'batate', 'आलू', 'बटाटा', 'बटाटे'],
  ['sweet potato', 'shakarkandi', 'shakarkand', 'ratale', 'शकरकंद', 'रताळे'],
  ['garlic', 'lahsun', 'lehsun', 'lasun', 'lasoon', 'लहसुन', 'लसूण'],
  ['ginger', 'adrak', 'adrakh', 'ala', 'aale', 'अदरक', 'आले'],
  ['chilli', 'chili', 'mirch', 'mirchi', 'मिर्च', 'मिर्ची', 'मिरची'],
  ['green chilli', 'green chili', 'hari mirch', 'hirvi mirchi', 'हरी मिर्च', 'हिरवी मिरची'],
  ['capsicum', 'bell pepper', 'shimla mirch', 'simla mirch', 'dhobli mirchi', 'शिमला मिर्च', 'ढोबळी मिरची'],
  ['okra', 'bhindi', 'bhendi', 'lady finger', 'ladyfinger', 'ladies finger', 'भिंडी', 'भेंडी'],
  ['cauliflower', 'gobi', 'gobhi', 'phool gobi', 'phool gobhi', 'गोभी', 'फूल गोभी', 'फूलगोभी', 'फ्लॉवर'],
  ['cabbage', 'patta gobi', 'patta gobhi', 'pattagobi', 'band gobi', 'band gobhi', 'kobi', 'पत्ता गोभी', 'पत्तागोभी', 'बंद गोभी', 'कोबी'],
  ['peas', 'matar', 'mutter', 'mattar', 'green peas', 'hara matar', 'मटर', 'मटार'],
  ['carrot', 'gajar', 'गाजर'],
  ['radish', 'mooli', 'mula', 'मूली', 'मुळा'],
  ['beetroot', 'beet', 'chukandar', 'चुकंदर', 'बीट'],
  ['brinjal', 'baingan', 'baigan', 'eggplant', 'aubergine', 'vangi', 'vange', 'wangi', 'बैंगन', 'वांगी', 'वांगे'],
  ['cucumber', 'kheera', 'khira', 'kakdi', 'kakadi', 'खीरा', 'ककड़ी', 'काकडी'],
  ['bottle gourd', 'lauki', 'dudhi', 'doodhi', 'dudhi bhopla', 'ghiya', 'लौकी', 'दूधी', 'दुधी'],
  ['bitter gourd', 'karela', 'karle', 'करेला', 'कारले'],
  ['ridge gourd', 'turai', 'tori', 'dodka', 'तोरी', 'दोडका'],
  ['ivy gourd', 'tendli', 'tondli', 'tindora', 'kundru', 'तोंडली'],
  ['pumpkin', 'kaddu', 'lal bhopla', 'कद्दू', 'लाल भोपळा'],
  ['drumstick', 'shevga', 'sahjan', 'शेवगा', 'सहजन'],
  ['french beans', 'green beans', 'farasbi', 'farsbi', 'फरसबी'],
  ['cluster beans', 'gavar', 'gawar', 'guar', 'gavar beans', 'गवार'],
  ['corn', 'sweet corn', 'sweetcorn', 'makka', 'makkai', 'maka', 'bhutta', 'मक्का', 'मका', 'भुट्टा'],
  ['mushroom', 'khumb', 'मशरूम'],
  ['arbi', 'arvi', 'taro', 'taro root', 'अरबी'],
  // fruit
  ['lemon', 'nimbu', 'nimboo', 'lime', 'limbu', 'नींबू', 'लिंबू'],
  ['banana', 'kela', 'kele', 'केला', 'केळी', 'केळे'],
  ['raw banana', 'kachcha kela', 'kaccha kela', 'kachha kela', 'plantain', 'कच्चा केला'],
  ['apple', 'seb', 'saib', 'safarchand', 'सेब', 'सफरचंद'],
  ['mango', 'aam', 'amba', 'aamba', 'आम', 'आंबा'],
  ['raw mango', 'kairi', 'kachcha aam', 'kaccha aam', 'kachha aam', 'कैरी', 'कच्चा आम'],
  ['orange', 'santra', 'santre', 'narangi', 'संतरा', 'संत्रे'],
  ['mosambi', 'mausambi', 'musambi', 'sweet lime', 'मौसंबी', 'मोसंबी'],
  ['papaya', 'papita', 'papai', 'पपीता', 'पपई'],
  ['guava', 'amrood', 'peru', 'अमरूद', 'पेरू'],
  ['grapes', 'angoor', 'angur', 'draksha', 'अंगूर', 'द्राक्षे'],
  ['raisins', 'kishmish', 'किशमिश', 'मनुका'],
  ['watermelon', 'tarbooz', 'tarbuz', 'tarbuj', 'kalingad', 'तरबूज', 'कलिंगड'],
  ['muskmelon', 'musk melon', 'kharbooja', 'kharbuja', 'खरबूजा', 'खरबूज'],
  ['pineapple', 'ananas', 'अनानास', 'अननस'],
  ['pomegranate', 'anar', 'anaar', 'dalimb', 'अनार', 'डाळिंब'],
  ['chikoo', 'chiku', 'sapota', 'चीकू', 'चिकू'],
  ['custard apple', 'sitaphal', 'seetaphal', 'sharifa', 'सीताफल', 'सीताफळ'],
  ['jackfruit', 'kathal', 'phanas', 'fanas', 'कटहल', 'फणस'],
  ['pear', 'nashpati', 'naspati', 'नाशपाती'],
  ['fig', 'anjeer', 'anjir', 'अंजीर'],
  ['dates', 'khajur', 'khajoor', 'खजूर'],
  ['coconut', 'nariyal', 'narial', 'naral', 'नारियल', 'नारळ'],
  ['dry coconut', 'dried coconut', 'copra', 'khopra', 'sukha nariyal', 'सूखा नारियल', 'सुके खोबरे'],
  ['coconut water', 'tender coconut', 'nariyal pani', 'shahale', 'नारियल पानी', 'शहाळे'],
  // grains, flours & dals
  ['rice', 'chawal', 'tandul', 'चावल', 'तांदूळ'],
  ['basmati rice', 'basmati', 'बासमती'],
  ['poha', 'pohe', 'flattened rice', 'beaten rice', 'पोहा', 'पोहे'],
  ['puffed rice', 'murmura', 'kurmura', 'मुरमुरा', 'कुरमुरे'],
  ['wheat', 'gehun', 'gahu', 'गेहूं', 'गहू'],
  ['flour', 'पीठ'],
  ['atta', 'wheat flour', 'whole wheat flour', 'gehun ka atta', 'आटा', 'कणिक'],
  ['maida', 'all purpose flour', 'plain flour', 'refined flour', 'मैदा'],
  ['besan', 'gram flour', 'chickpea flour', 'बेसन'],
  ['rice flour', 'chawal ka atta', 'चावल का आटा', 'तांदळाचे पीठ'],
  ['cornflour', 'corn flour', 'corn starch', 'cornstarch'],
  ['sooji', 'suji', 'rava', 'rawa', 'semolina', 'सूजी', 'रवा'],
  ['jowar', 'jwari', 'sorghum', 'ज्वार', 'ज्वारी'],
  ['bajra', 'bajri', 'pearl millet', 'बाजरा', 'बाजरी'],
  ['ragi', 'nachni', 'finger millet', 'रागी', 'नाचणी'],
  ['dalia', 'daliya', 'broken wheat', 'दलिया'],
  ['sabudana', 'sago', 'साबूदाना', 'साबुदाणा'],
  ['vermicelli', 'sevai', 'seviyan', 'shevai', 'semiya', 'सेवई', 'शेवई'],
  ['lentils', 'lentil', 'dal', 'daal', 'दाल', 'डाळ'],
  ['toor dal', 'toor', 'tur dal', 'tur', 'tuvar dal', 'tuvar', 'arhar dal', 'arhar', 'तूर दाल', 'अरहर दाल', 'अरहर', 'तूर डाळ', 'तुरीची डाळ'],
  ['moong', 'mung', 'moog', 'green gram', 'मूंग', 'मूग'],
  ['moong dal', 'mung dal', 'moog dal', 'मूंग दाल', 'मूग डाळ'],
  ['masoor', 'masur', 'मसूर'],
  ['masoor dal', 'masur dal', 'red lentils', 'मसूर दाल', 'मसूर डाळ'],
  ['urad', 'udid', 'black gram', 'उड़द', 'उडीद'],
  ['urad dal', 'udid dal', 'उड़द दाल', 'उडीद डाळ'],
  ['chana dal', 'harbhara dal', 'bengal gram', 'चना दाल', 'हरभरा डाळ'],
  ['chickpeas', 'chana', 'chole', 'chhole', 'kabuli chana', 'चना', 'छोले', 'काबुली चना'],
  ['kala chana', 'black chickpeas', 'brown chickpeas', 'काला चना'],
  ['rajma', 'kidney beans', 'राजमा'],
  ['lobia', 'black eyed peas', 'black eyed beans', 'chawli', 'chavli', 'लोबिया', 'चवळी'],
  ['matki', 'moth beans', 'मटकी'],
  ['soya chunks', 'soy chunks'],
  ['soya', 'soy', 'soybean', 'सोयाबीन'],
  // spices & pantry
  ['cumin', 'jeera', 'jira', 'jire', 'cumin seeds', 'जीरा', 'जिरे'],
  ['cumin powder', 'jeera powder', 'jira powder', 'जीरा पाउडर'],
  ['coriander seeds', 'dhaniya seeds', 'dhania seeds', 'dhane', 'धने'],
  ['coriander powder', 'dhaniya powder', 'dhania powder', 'dhane powder', 'धनिया पाउडर'],
  ['turmeric', 'haldi', 'halad', 'turmeric powder', 'haldi powder', 'हल्दी', 'हळद'],
  ['red chilli', 'red chili', 'lal mirch', 'dry red chilli', 'लाल मिर्च'],
  ['chilli powder', 'chili powder', 'red chilli powder', 'red chili powder', 'lal mirch powder', 'mirchi powder', 'mirch powder', 'lal tikhat', 'लाल मिर्च पाउडर', 'लाल तिखट'],
  ['black pepper', 'kali mirch', 'kali miri', 'peppercorn', 'black peppercorn', 'काली मिर्च', 'काळी मिरी'],
  ['mustard seeds', 'rai', 'mohri', 'राई', 'मोहरी'],
  ['fenugreek seeds', 'methi seeds', 'methi dana', 'मेथी दाना', 'मेथी दाणे'],
  ['kasuri methi', 'kasoori methi', 'कसूरी मेथी'],
  ['asafoetida', 'hing', 'हींग', 'हिंग'],
  ['cardamom', 'elaichi', 'velchi', 'इलायची', 'वेलची'],
  ['cloves', 'laung', 'lavang', 'लौंग', 'लवंग'],
  ['cinnamon', 'dalchini', 'dal chini', 'दालचीनी', 'दालचिनी'],
  ['fennel', 'fennel seeds', 'saunf', 'badishep', 'सौंफ', 'बडीशेप'],
  ['ajwain', 'carom seeds', 'ova', 'अजवाइन', 'ओवा'],
  ['bay leaf', 'tej patta', 'tejpatta', 'tamalpatra', 'तेज पत्ता', 'तमालपत्र'],
  ['kalonji', 'nigella seeds', 'कलौंजी'],
  ['nutmeg', 'jaiphal', 'जायफल'],
  ['saffron', 'kesar', 'keshar', 'केसर'],
  ['amchur', 'aamchur', 'amchoor', 'dry mango powder', 'आमचूर'],
  ['sesame', 'sesame seeds', 'til', 'तिल', 'तीळ'],
  ['poppy seeds', 'khus khus', 'khaskhas', 'खसखस'],
  ['flaxseed', 'flax seeds', 'alsi', 'jawas', 'अलसी', 'जवस'],
  ['tamarind', 'imli', 'chinch', 'इमली', 'चिंच'],
  ['kokum', 'amsul', 'कोकम', 'आमसूल'],
  ['dry ginger', 'saunth', 'sonth', 'sunth', 'सोंठ', 'सुंठ'],
  ['ginger garlic paste', 'adrak lahsun paste', 'अदरक लहसुन पेस्ट'],
  ['sugar', 'cheeni', 'chini', 'sakhar', 'शक्कर', 'चीनी', 'साखर'],
  ['jaggery', 'gur', 'gud', 'gul', 'गुड़', 'गूळ'],
  ['salt', 'namak', 'meeth', 'नमक', 'मीठ'],
  ['black salt', 'kala namak', 'काला नमक'],
  ['rock salt', 'sendha namak', 'सेंधा नमक'],
  ['oil', 'tel', 'तेल'],
  ['honey', 'shahad', 'madh', 'शहद', 'मध'],
  ['vinegar', 'sirka', 'सिरका'],
  ['ketchup', 'tomato ketchup', 'tomato sauce'],
  ['pickle', 'achar', 'achaar', 'lonche', 'अचार', 'लोणचे'],
  ['chutney', 'चटनी', 'चटणी'],
  ['papad', 'papadum', 'पापड़', 'पापड'],
  ['baking soda', 'cooking soda', 'khane ka soda', 'meetha soda', 'खाने का सोडा'],
  ['tea', 'chai', 'chaha', 'tea powder', 'tea leaves', 'chai patti', 'चाय', 'चहा'],
  ['coffee', 'कॉफी'],
  // nuts
  ['peanuts', 'groundnut', 'moongphali', 'mungfali', 'shengdane', 'shengdana', 'मूंगफली', 'शेंगदाणे'],
  ['almond', 'badam', 'बादाम'],
  ['cashew', 'kaju', 'काजू'],
  ['walnut', 'akhrot', 'अखरोट', 'अक्रोड'],
  ['pistachio', 'pista', 'पिस्ता'],
  ['makhana', 'fox nuts', 'foxnuts', 'मखाना'],
  // bread, batter, meat & fish
  ['bread', 'double roti', 'ब्रेड'],
  ['pav', 'pao', 'ladi pav', 'पाव'],
  ['roti', 'chapati', 'chapatti', 'phulka', 'poli', 'रोटी', 'चपाती', 'पोळी'],
  ['dosa batter', 'idli batter', 'idli dosa batter', 'dosa idli batter'],
  ['chicken', 'murgh', 'murgi', 'kombdi', 'चिकन', 'कोंबडी'],
  ['mutton', 'gosht', 'मटन', 'मटण'],
  ['keema', 'kheema', 'mince', 'कीमा'],
  ['fish', 'machli', 'machhi', 'masli', 'मछली', 'मासे'],
  ['prawns', 'shrimp', 'jhinga', 'kolambi', 'kolmi', 'झींगा', 'कोळंबी'],
  ['pomfret', 'paplet', 'पापलेट'],
  ['surmai', 'kingfish', 'सुरमई'],
  ['bangda', 'mackerel', 'बांगडा'],
];

/** Kinds of a wider food: "daal" finds Arhar, "bread" finds Pav, but not the other way round. */
const IS_A: Record<string, string[]> = {
  'toor dal': ['lentils'], 'moong dal': ['lentils', 'moong'], 'masoor dal': ['lentils', 'masoor'], 'urad dal': ['lentils', 'urad'], 'chana dal': ['lentils'], moong: ['lentils'], masoor: ['lentils'], urad: ['lentils'],
  atta: ['flour'], maida: ['flour'], besan: ['flour'], 'rice flour': ['flour'], cornflour: ['flour'], 'kala chana': ['chickpeas'],
  'basmati rice': ['rice'], 'green chilli': ['chilli'], 'red chilli': ['chilli'], 'raw mango': ['mango'], pav: ['bread'],
  pomfret: ['fish'], surmai: ['fish'], bangda: ['fish'],
};
/** Of those, the ones that are just the plain food with an adjective. */
const PLAINLY = new Set(['basmati rice', 'green chilli']);
/** Names with another food's word in them that aren't that food: "chilli" doesn't find Shimla mirch. */
const NOT_INSIDE = new Set(['capsicum', 'black pepper', 'cinnamon', 'cabbage', 'sweet potato', 'mosambi', 'custard apple', 'buttermilk', 'paneer', 'bread', 'drumstick', 'lobia']);

// ---------- words ----------

/** Lowercase words in any script; punctuation and accents gone ("Oat-milk" is two words). */
const wordsOf = (s: string): string[] =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f\u200b-\u200d]/g, '')
    .replace(/[\u0000-\u002f\u003a-\u0040\u005b-\u0060\u007b-\u00bf\u0964\u0965\u2000-\u206f]+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean);

/** One spelling for singular and plural: tomatoes → tomato; berry, berries → berri. Only ever compared with another stem. */
function stem(w: string): string {
  if (w === 'leaves' || w === 'loaves') return `${w.slice(0, 3)}f`;
  let s = w;
  if (s.length > 3) {
    if (/ies$/.test(s) && s.length > 4) s = s.slice(0, -2);
    else if (/(o|x|ss|ch|sh)es$/.test(s)) s = s.slice(0, -2);
    else if (/[^su]s$/.test(s)) s = s.slice(0, -1);
  }
  return s.length > 3 ? s.replace(/(ie|y)$/, 'i').replace(/oe$/, 'o') : s;
}
const stemsOf = (s: string) => wordsOf(s).map(stem);
const phrase = (s: string) => stemsOf(s).join(' ');

/** Phrase → its food's id (the first name in its group). */
const GROUPS = new Map<string, string>();
for (const g of SYNONYMS) for (const w of g) GROUPS.set(phrase(w), phrase(g[0]));
const byId = <T>(entries: [string, T][]) => new Map(entries.map(([k, v]) => [phrase(k), v]));
const PARENTS = byId(Object.entries(IS_A).map(([k, v]) => [k, v.map(phrase)]));
const PLAIN = new Set([...PLAINLY].map(phrase));
const OPAQUE = new Set([...NOT_INSIDE].map(phrase));
const LONGEST = 4;

interface Unit {
  id: string;
  /** a food we know, not just a word */
  known: boolean;
  from: number;
  to: number;
}

/** A name cut into foods and other words, taking the longest known phrase each time. */
function unitsOf(st: string[], phrases: Map<string, string>): Unit[] {
  const out: Unit[] = [];
  for (let i = 0; i < st.length; ) {
    let n = Math.min(LONGEST, st.length - i);
    while (n > 0 && !phrases.has(st.slice(i, i + n).join(' '))) n--;
    const to = i + Math.max(1, n);
    out.push(n ? { id: phrases.get(st.slice(i, to).join(' '))!, known: true, from: i, to } : { id: st[i], known: false, from: i, to });
    i = to;
  }
  return out;
}

/** English (and other) names of the last food in a name, for one we have no picture or category for as written: "Vangi 500 g". */
function otherNames(name: string): string[] {
  const last = unitsOf(stemsOf(name), GROUPS).filter((u) => u.known).pop();
  return last ? (SYNONYMS.find((g) => phrase(g[0]) === last.id) ?? []) : [];
}

// ---------- search ----------

interface Indexed {
  words: string[];
  stems: Set<string>;
  foods: Set<string>;
  joined: string;
}

function index(text: string): Indexed {
  const words = wordsOf(text);
  const st = words.map(stem);
  const foods = new Set<string>();
  const add = (id: string) => {
    foods.add(id);
    PARENTS.get(id)?.forEach(add);
  };
  for (const u of unitsOf(st, GROUPS)) {
    if (!u.known) continue;
    add(u.id);
    if (u.to - u.from > 1 && !OPAQUE.has(u.id)) for (let i = u.from; i < u.to; i++) if (GROUPS.has(st[i])) add(GROUPS.get(st[i])!); // "adrak" finds Ginger garlic paste
  }
  return { words, stems: new Set(st), foods, joined: words.join('') };
}

/** The same few thousand names come round at every keystroke. */
const remember = <T>(make: (text: string) => T) => {
  const seen = new Map<string, T>();
  return (text: string): T => {
    let v = seen.get(text);
    if (v === undefined) {
      if (seen.size > 8000) seen.clear();
      seen.set(text, (v = make(text)));
    }
    return v;
  };
};
const indexed = remember(index);

/** Other words for a category, besides its id and label. */
const CATEGORY_WORDS: Record<string, string[]> = { produce: ['fruit', 'veg', 'vegetables'], prep: ['leftovers'] };

/**
 * A search ready to run over many items. Every word typed must start a word of the name or note, in any order, or be
 * another name of a food in it.
 */
export function foodMatcher(query: string): (item: { name: string; note?: string | null; category?: string }) => boolean {
  const words = wordsOf(query);
  if (!words.length) return () => false;
  const st = words.map(stem);
  const parts = unitsOf(st, GROUPS).map((u) => ({ food: u.known ? u.id : null, words: words.slice(u.from, u.to), stems: st.slice(u.from, u.to) }));
  const typed = words.join(' ');
  const joined = words.join('');
  const categories = new Set(
    typed.length < 3 ? [] : Array.from(new Set([...Object.values(ICON_CATEGORY), 'spices', 'other', ...Object.keys(CATEGORY_WORDS)])).filter((c) => [c, ...(CATEGORY_WORDS[c] ?? [])].some((w) => w.startsWith(typed))),
  );
  return ({ name, note, category }) => {
    if (category && categories.has(category)) return true;
    const x = indexed(note ? `${name} \n${note}` : name);
    if (joined.length > 4 && x.joined.startsWith(joined)) return true; // "cornflour" and "corn flour"
    return parts.every(
      (p) => (p.food != null && x.foods.has(p.food)) || p.words.every((w, i) => x.stems.has(p.stems[i]) || x.words.some((y) => y.startsWith(w))),
    );
  };
}

/** Whether typing `query` should find this item. For a long list, make one foodMatcher and use it for all. */
export const matchesFood = (query: string, item: { name: string; note?: string | null; category?: string }): boolean => foodMatcher(query)(item);

// ---------- the same food ----------

/** Foods and words that, in front of or after a food, make it another one: oat milk, milk powder, frozen peas. */
const OTHER_FOODS = [
  'olive', 'hazelnut', 'vanilla', 'sausage', 'idli', 'milk powder', 'condensed milk', 'milk chocolate', 'chocolate milk', 'soy sauce', 'soya sauce', 'sour cream', 'cream cheese', 'mozzarella cheese', 'cheddar cheese', 'cocoa butter', 'green tea', 'baby corn', 'brown sugar', 'icing sugar',
  'cadbury', 'cold coffee', 'chicken drumstick', 'raw papaya',
  'powder', 'powdered', 'dried', 'dry', 'tinned', 'canned', 'tin', 'frozen', 'cooked', 'leftover', 'leftovers', 'boiled', 'fried', 'roasted', 'baked', 'smoked', 'evaporated', 'flavoured', 'seeds', 'leaves', 'mix', 'masala', 'vegan', 'plant', 'cat', 'dog', 'hair', 'face', 'body',
];
const FOODS = new Map<string, string>();
for (const w of [...OTHER_FOODS, ...Object.values(FOOD_KEYWORDS).flat(), ...SPICE_WORDS]) FOODS.set(phrase(w), phrase(w));
for (const [w, id] of GROUPS) FOODS.set(w, id);
FOODS.set(phrase('mozzarella cheese'), phrase('mozzarella')).set(phrase('cheddar cheese'), phrase('cheddar'));

/** Words that say how much, how it's packed or who makes it. */
const PACK = new Set(
  stemsOf(`g gm gram grams kg kilo ml l ltr litre liter pack packet pkt pc pcs piece dozen bunch bag box bottle jar pouch carton loaf slice sliced cube block stick large small big medium half
    fresh organic whole new more extra ka ki ke of the and
    amul gokul nandini britannia nestle tata aashirvaad fortune everest mdh haldiram haldirams gowardhan chitale saffola epigamia modern wibs`),
);
/** Foods that, in front of these, are still only a kind of them: malai paneer, whole wheat bread, full cream milk. */
const JUST_A_KIND = byId([['paneer', ['cream']], ['milk', ['cream']], ['bread', ['wheat', 'atta', 'milk']]]);

/** Foods without a picture still have a category. */
const NO_PICTURE = new Map(
  Object.entries({ produce: ['pumpkin', 'drumstick', 'dill', 'amaranth', 'arbi', 'jackfruit', 'custard apple'], meat: ['sausage'], snacks: ['dates', 'fig'], grains: ['soya', 'moth beans', 'sabudana', 'vermicelli', 'puffed rice'] })
    .flatMap(([category, foods]) => foods.map((f) => [foodId(f), category] as const)),
);

/** The foods in a name, the head (what it is) last; `loose` also drops unknown words after the head ("chicken breast"). */
function foodsIn(name: string, loose: boolean): string[] {
  const plain = name.replace(/\([^)]*\)?|,.*$/g, ' ').replace(/\bin (?:\w+ )?(?:water|oil|brine)\b/i, ' '); // tuna in water is tuna
  const all = unitsOf(stemsOf(plain.trim() ? plain : name), FOODS).filter((u) => !/^\d+[a-z]{0,3}$/.test(u.id));
  let us = all.filter((u) => u.to - u.from > 1 || !PACK.has(u.id));
  if (!us.length) us = all;
  // a brand or an adjective in front: "Amul Taaza milk" is milk
  if (us.some((u) => u.known) && (loose || us[us.length - 1].known)) us = us.filter((u) => u.known);
  let ids = us.map((u) => (PLAIN.has(u.id) ? PARENTS.get(u.id)![0] : u.id));
  const kinds = JUST_A_KIND.get(ids[ids.length - 1])?.map(phrase);
  if (kinds) ids = ids.filter((id) => !kinds.includes(id));
  // "dal toor" says no more than "toor"
  return ids.filter((id, i) => ids.indexOf(id) === i && !ids.some((o) => PARENTS.get(o)?.includes(id)));
}

/** What a name is, whoever makes it and whichever language it is in: two names of the same food have the same key. '' for no name. */
const foodKey = remember((name: string) => foodsIn(name, false).sort().join('+'));

/** Whether two names mean the same food: "Kanda" and "Onions", "toor dal" and "tur dal", "Amul Taaza milk" and "Milk". */
export function sameFood(a: string, b: string): boolean {
  const k = foodKey(a);
  return k !== '' && k === foodKey(b);
}

/** The known foods in a name with the one it is about last: "Coconut milk" → coconut milk, "Oat milk" → oat, milk. */
export const foodParts = remember((name: string) => foodsIn(name, true));
/** The id foodParts gives a food. */
export function foodId(name: string): string {
  return FOODS.get(phrase(name)) ?? phrase(name);
}

/** Produce that lives out of the fridge in an Indian kitchen (basket or counter). */
const COUNTER_ICONS = new Set(['onion', 'potato', 'garlic', 'banana', 'coconut', 'mango', 'pineapple', 'watermelon']);
/** Where something usually lives, when that differs from its category's default; else null. */
export function matchStorage(name: string): 'counter' | null {
  // only the plain vegetable or fruit: "coconut milk" or "aloo paratha" isn't kept in the basket
  const hit = foodIn(name);
  return hit && !hit.kw.includes(' ') && COUNTER_ICONS.has(hit.icon) ? 'counter' : null;
}
