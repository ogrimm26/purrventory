/// <reference types="node" />
// Run: npm test   (node --test, native TS type stripping)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { foodId, matchCategory, matchesFood, matchStorage, sameFood, SYNONYMS } from '../src/domain/foodMatch.ts';
import { CATEGORIES } from '../src/domain/categories.ts';

test('category from a typed name: dairy goes to the fridge, spices beat their veg namesakes', () => {
  const cases: [string, string | null][] = [
    ['Milk', 'dairy'],
    ['Amul butter 500 g', 'dairy'],
    ['Paneer', 'dairy'],
    ['dahi', 'dairy'],
    ['Curd', 'dairy'],
    ['Eggs', 'meat'],
    ['Spinach', 'produce'],
    ['dhaniya', 'produce'],
    ['Dhaniya powder', 'spices'],
    ['Jeera', 'spices'],
    ['Garam masala', 'spices'],
    ['Basmati rice', 'grains'],
    ['Toor dal', 'grains'],
    ['Tomato ketchup', 'sauces'],
    ['Mango pickle', 'sauces'],
    ['Leftover rajma', 'prep'],
    ['Idli batter', 'prep'],
    ['Pav', 'bakery'],
    ['Kulfi', 'frozen'],
    ['Chai', 'drinks'],
    ['Namkeen', 'snacks'],
    ['दूध', 'dairy'],
    ['palak', 'produce'],
    ['Potato chips', 'snacks'],
    ['Banana chips', 'snacks'],
    ['Garlic bread', 'bakery'],
    ['Aloo paratha', 'bakery'],
    ['Washing powder', null],
    ['', null],
  ];
  for (const [name, want] of cases) assert.equal(matchCategory(name), want, name);
  // every guess is a real category
  const ids = new Set(CATEGORIES.map((c) => c.id));
  for (const [name] of cases) {
    const c = matchCategory(name);
    if (c) assert.ok(ids.has(c), `${name} → ${c}`);
  }
});

test('search finds other names of the same food', () => {
  for (const [q, name] of [['doodh', 'Milk'], ['दूध', 'Milk'], ['Coriander', 'Dhaniya'], ['eggs', 'Anda'], ['gram flour', 'Besan'], ['nariyal', 'Coconut']]) assert.ok(matchesFood(q, { name }), q);
  for (const [q, name] of [['olive oil', 'Sunflower oil'], ['  ', 'Milk']]) assert.ok(!matchesFood(q, { name }), q);
});

test('produce that lives on the counter', () => {
  for (const n of ['Aloo', 'Pyaaz', 'onions', 'Garlic', 'Bananas']) assert.equal(matchStorage(n), 'counter', n);
  for (const n of ['Spinach', 'Milk', 'Tomato', 'Potato chips', 'Garlic bread', 'Aloo paratha', 'Coconut milk']) assert.equal(matchStorage(n), null, n);
});

test('search finds food whatever it is called', () => {
  const found: [query: string, name: string][] = [
    ['apples', 'Apple'], ['apple', 'Apples'], ['papayas', 'Papaya'], ['bananas', 'Banana'], ['tomatoe', 'Tomato'], ['chillies', 'Green chilli'], ['oat milk', 'Oat-milk'], ['dal toor', 'Toor dal'],
    ['shimla mirch', 'Capsicum'], ['baingan', 'Brinjal'], ['vangi', 'Brinjal'], ['tur dal', 'Toor dal'], ['arhar', 'Toor dal'], ['toor dal', 'Arhar'], ['daal', 'Arhar'], ['kadi patta', 'Curry leaves'], ['tel', 'Sunflower oil'], ['suji', 'Rava'],
    ['patta gobi', 'Cabbage'], ['kobi', 'Cabbage'], ['gajar', 'Carrots'], ['kela', 'Banana'], ['pan', 'Paneer'], ['milk', 'Amul Taaza milk'], ['doodh', 'Amul Taaza milk'], ['amul doodh', 'Amul Taaza milk'], ['doodh', 'Coconut milk'],
    ['kothimbir', 'Dhaniya'], ['कोथिंबीर', 'Coriander'], ['limbu', 'Lemons'], ['tandul', 'Basmati rice'], ['kanda', 'Onions'], ['batata', 'Aloo'], ['gavar', 'Cluster beans'], ['bhendi', 'Okra'], ['tup', 'Ghee'], ['pohe', 'Poha'],
    ['shengdane', 'Peanuts'], ['mirchi', 'Green chillies'], ['lasun', 'Garlic'], ['aale', 'Ginger'], ['adrak', 'Ginger garlic paste'], ['कांदा', 'Onion'], ['matar', 'Frozen peas'], ['cornflour', 'Corn flour'], ['water melon', 'Watermelon'], ['jalapeno', 'Jalapeño'],
  ];
  for (const [q, name] of found) assert.ok(matchesFood(q, { name }), `${q} finds ${name}`);
  const not: [query: string, name: string][] = [
    ['tea', 'Steak'], ['gur', 'Yogurt'], ['apple', 'Pineapple'], ['chilli', 'Shimla mirch'], ['cauliflower', 'Patta gobi'], ['potato', 'Shakarkandi'], ['doodh', 'Chaas'], ['oat milk', 'Milk'], ['milk bread', 'Milk'], ['!!', 'Milk'], ['', 'Milk'],
  ];
  for (const [q, name] of not) assert.ok(!matchesFood(q, { name }), `${q} doesn't find ${name}`);
  assert.ok(matchesFood('diwali box', { name: 'Kaju katli', note: 'From the Diwali gift box' }));
  assert.ok(matchesFood('dairy', { name: 'Ricotta', category: 'dairy' }));
  assert.ok(matchesFood('vegetables', { name: 'Kohlrabi', category: 'produce' }));
  assert.ok(!matchesFood('m', { name: 'Eggs', category: 'meat' }));
});

test('the same food under two names', () => {
  const same: [string, string][] = [
    ['Tomato', 'Tomatoes'], ['Kanda', 'Onions'], ['Toor dal', 'tur dal'], ['Dal toor', 'Arhar'], ['Amul Taaza milk', 'Milk'], ['Milk (Amul), 500 ml', 'दूध'], ['Milk 500ml', 'Milk'], ['Full cream milk', 'Milk'], ['Amul malai paneer', 'Paneer'],
    ['Whole wheat bread', 'Bread'], ['Red onions', 'Onion'], ['Cheese slices', 'Cheese'], ['Kadhi patta', 'Curry leaves'], ['Basmati rice', 'Rice'], ['Eggs', 'Anda'], ['Amul milk powder', 'Milk powder'], ['Kimchi', 'kimchi'],
  ];
  for (const [a, b] of same) assert.ok(sameFood(a, b) && sameFood(b, a), `${a} = ${b}`);
  const other: [string, string][] = [
    ['Coconut milk', 'Milk'], ['Oat milk', 'Milk'], ['Milk', 'Milk powder'], ['Amul butter', 'Peanut butter'], ['Buttermilk', 'Milk'], ['Frozen peas', 'Peas'], ['Sweet potato', 'Potato'], ['Coriander powder', 'Coriander'], ['Red chilli', 'Green chilli'],
    ['Garlic bread', 'Bread'], ['Toor dal', 'Moong dal'], ['Toor dal', 'Dal'], ['Paneer tikka', 'Paneer'], ['Leftover rice', 'Rice'], ['Cat food', 'Food'], ['Washing powder', 'Milk powder'], ['Pav', 'Bread'], ['', ''], ['  ', 'Milk'],
  ];
  for (const [a, b] of other) assert.ok(!sameFood(a, b) && !sameFood(b, a), `${a} is not ${b}`);
});

test('no name is in two groups', () => {
  for (const g of SYNONYMS) for (const w of g) assert.equal(foodId(w), foodId(g[0]), `${w} is claimed by ${g[0]} and another`);
});

test('category through another name, and by what the food is', () => {
  for (const [name, want] of [['Vangi', 'produce'], ['Kothimbir 1 juda', 'produce'], ['Mohri', 'spices'], ['Taak', 'dairy'], ['Paplet', 'meat'], ['Pumpkin', 'produce'], ['Raisins', 'snacks'], ['Jeera rice', 'grains'], ['Red chilli sauce', 'sauces'], ['Red chilli', 'spices']] as const)
    assert.equal(matchCategory(name), want, name);
});
