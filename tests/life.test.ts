import { test } from 'node:test';
import assert from 'node:assert/strict';
import { guessLife } from '../src/domain/life.ts';

test('how long food lasts, unopened: by name first', () => {
  const cases: [name: string, category: string, days: number | null][] = [
    ['Spinach', 'produce', 4], ['Palak 1 bunch', 'produce', 4], ['Coriander', 'produce', 4], ['Kothimbir', 'other', 4], ['Methi', 'produce', 4], ['Pudina', 'produce', 4],
    ['Curry leaves', 'produce', 7], ['Tomatoes', 'produce', 6], ['Bhendi', 'produce', 7], ['Carrots', 'produce', 7], ['Capsicum', 'produce', 7], ['Vangi', 'produce', 7], ['Cauliflower', 'produce', 7], ['Kobi', 'produce', 7], ['Green chillies', 'produce', 7],
    ['Onions', 'produce', 30], ['Kanda', 'produce', 30], ['Aloo', 'produce', 21], ['Garlic', 'produce', 30], ['Ginger', 'produce', 14],
    ['Bananas', 'produce', 4], ['Papaya', 'produce', 4], ['Alphonso mango', 'produce', 5], ['Grapes', 'produce', 5], ['Apples', 'produce', 14], ['Lemons', 'produce', 14], ['Santra', 'produce', 14], ['Dragon fruit', 'produce', 6],
    ['Milk', 'dairy', 3], ['Amul Taaza milk', 'dairy', 3], ['दूध', 'dairy', 3], ['Dahi', 'dairy', 5], ['Paneer', 'dairy', 4], ['Amul malai paneer', 'dairy', 4], ['Butter', 'dairy', 90], ['Cheese slices', 'dairy', 30], ['Ghee', 'dairy', null], ['Ricotta', 'dairy', 5],
    ['Eggs', 'meat', 14], ['Chicken breast', 'meat', 2], ['Pomfret', 'meat', 2], ['Prawns', 'meat', 2], ['Mutton', 'meat', 2],
    ['Bread', 'bakery', 4], ['Brown bread', 'bakery', 4], ['Pav', 'bakery', 4], ['Plum cake', 'bakery', 4], ['Khari biscuits', 'bakery', null],
    ['Dosa batter', 'prep', 3], ['Idli batter', 'dairy', 3], ['Leftover rajma', 'prep', null], ['Palak paneer', 'prep', null], ['Rice', 'prep', null],
    ['Frozen peas', 'produce', 90], ['Ice cream', 'dairy', 90], ['Chicken', 'frozen', 90], ['French fries', 'frozen', 90],
    ['Rice', 'grains', null], ['Atta', 'grains', null], ['Toor dal', 'grains', null], ['Poha', 'grains', null], ['Haldi', 'spices', null], ['Dhaniya powder', 'spices', null], ['Ginger powder', 'produce', null], ['Mango pickle', 'sauces', null], ['Tomato ketchup', 'sauces', null], ['Garlic paste', 'produce', null],
    ['Potato chips', 'snacks', null], ['Peanut butter', 'dairy', null], ['Oat milk', 'dairy', null], ['Coconut milk', 'dairy', null], ['Milk powder', 'dairy', null], ['Raisins', 'produce', null], ['Sunflower oil', 'other', null], ['Tuna in water', 'meat', null], ['Tinned sweetcorn', 'other', null], ['Orange juice', 'drinks', null], ['Milk rusk', 'bakery', null],
    ['Washing powder', 'other', null], ['Something odd', 'other', null], ['', 'other', null],
  ];
  for (const [name, category, days] of cases) assert.equal(guessLife(name, category), days, `${name} (${category})`);
});
