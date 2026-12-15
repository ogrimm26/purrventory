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
  'glass-of-milk': ['milk', 'doodh', 'dudh', 'buttermilk', 'chaas', 'chhaas', 'lassi', 'curd', 'dahi', 'yogurt', 'yoghurt', 'cream', 'malai'],
  'cheese-wedge': ['paneer', 'cheese', 'cheddar', 'mozzarella', 'khoya', 'mawa', 'tofu'],
  butter: ['butter', 'makhan', 'makkhan', 'ghee', 'margarine'],
  egg: ['egg', 'anda', 'ande'],
  cooking: ['omelette', 'omelet', 'fried egg', 'bhurji'],
  // bakery & breads
  bread: ['bread', 'pav', 'pao', 'double roti', 'loaf', 'bun', 'toast'],
  'baguette-bread': ['baguette'],
  flatbread: ['roti', 'chapati', 'chapatti', 'phulka', 'paratha', 'parantha', 'naan', 'kulcha', 'tortilla', 'wrap', 'dosa', 'uttapam', 'appam', 'thepla'],
  croissant: ['croissant'],
  bagel: ['bagel'],
  cookie: ['cookie', 'biscuit', 'rusk', 'khari', 'nankhatai'],
  shortcake: ['cake', 'pastry'],
  cupcake: ['cupcake', 'muffin'],
  doughnut: ['doughnut', 'donut'],
  pie: ['pie', 'tart', 'quiche'],
  waffle: ['waffle'],
  pancakes: ['pancake', 'cheela', 'chilla'],
  // grains & staples
  'cooked-rice': ['rice', 'chawal', 'basmati', 'sona masoori', 'poha', 'idli rice'],
  'sheaf-of-rice': ['atta', 'flour', 'maida', 'besan', 'wheat', 'gehun', 'sooji', 'suji', 'rava', 'semolina', 'oats', 'ragi', 'bajra', 'jowar', 'millet', 'dalia', 'cornflour'],
  beans: ['dal', 'daal', 'lentil', 'toor', 'arhar', 'moong', 'masoor', 'urad', 'chana', 'chole', 'chickpea', 'rajma', 'kidney bean', 'beans', 'lobia', 'soya chunks'],
  'bowl-with-spoon': ['batter', 'dosa batter', 'idli batter', 'soup', 'khichdi', 'porridge', 'cereal', 'muesli', 'upma', 'halwa', 'kheer', 'custard'],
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
  'leafy-green': ['spinach', 'palak', 'methi', 'fenugreek', 'greens', 'lettuce', 'cabbage', 'patta gobi', 'coriander', 'dhaniya', 'dhania', 'cilantro', 'mint', 'pudina', 'curry leaves', 'kadi patta', 'kari patta', 'sarson', 'saag', 'basil', 'tulsi', 'herbs'],
  broccoli: ['broccoli', 'cauliflower', 'gobi', 'phool gobi'],
  'pea-pod': ['peas', 'matar', 'mutter', 'green peas', 'beans green', 'french beans', 'bhindi', 'okra', 'ladyfinger', 'lady finger'],
  'ear-of-corn': ['corn', 'makka', 'makki', 'bhutta', 'sweetcorn', 'sweet corn'],
  mushroom: ['mushroom'],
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
  'pot-of-food': ['leftovers', 'leftover', 'sabzi', 'sabji', 'bhaji', 'curry', 'gravy', 'stew', 'sambar', 'rasam', 'kadhi', 'korma', 'chicken curry', 'paneer butter masala', 'chana masala'],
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
  'chocolate-bar': ['chocolate', 'cocoa'],
  candy: ['candy', 'toffee', 'sweets', 'mithai', 'ladoo', 'laddu', 'barfi', 'peda', 'jalebi', 'gulab jamun', 'rasgulla'],
  peanuts: ['peanut', 'peanuts', 'moongphali', 'groundnut', 'peanut butter', 'chikki'],
  chestnut: ['nuts', 'almonds', 'badam', 'cashew', 'kaju', 'walnut', 'akhrot', 'pistachio', 'pista', 'dry fruits', 'makhana', 'trail mix'],
  pretzel: ['pretzel', 'namkeen', 'chips', 'bhujia', 'mixture', 'chakli', 'murukku', 'sev'],
  'ice-cream': ['ice cream', 'icecream', 'kulfi', 'gelato', 'sorbet'],
  // condiments & pantry
  salt: ['salt', 'namak', 'pepper', 'kali mirch', 'sugar', 'cheeni', 'jaggery', 'gur'],
  'honey-pot': ['honey', 'shahad', 'jam', 'marmalade', 'syrup'],
  pickle: ['pickle', 'achaar', 'achar', 'chutney', 'gherkin'],
  jar: ['sauce', 'ketchup', 'mayonnaise', 'mayo', 'mustard', 'vinegar', 'paste', 'spread', 'dip', 'hummus', 'nutella'],
  'canned-food': ['tin', 'can', 'canned', 'tinned', 'beans can'],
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

/** Best icon for an item name, or null (then the category icon is used). */
export function matchFoodIcon(name: string): string | null {
  const n = norm(name);
  if (n.trim() === '') return null;
  for (const e of INDEX) if (e.re.test(n)) return e.icon;
  return null;
}

export const FOOD_ICON_NAMES = Object.keys(FOOD_KEYWORDS);
