import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { HOME_FOODS_HEADER, readHomeFoodsSheet } from './homeFoods.ts';
import { FoodListError } from './ifct.ts';

// FitSphere's home-foods sheet (D-59; docs/data/home-foods-sheet.csv). The rows below are synthetic:
// made-up foods and values to check the rules.

const COMMITTED = readFileSync(new URL('../../../../docs/data/home-foods-sheet.csv', import.meta.url), 'utf8');
const HEADER = HOME_FOODS_HEADER.join(',');
// 4 × 8 + 4 × 45 + 9 × 17 = 365: agrees with 365 kcal.
const TOAST = 'home-test-toast,Test toast (Test makhan toast),test bread,approved,100 g,365,8,45,17,2,2 slices,56,test makhan toast; buttered test toast,2026-11-06,"ESTIMATE from general knowledge; recipe: 2 slices, butter 10 g",llm';

function sheet(...rows: string[]) {
  return readHomeFoodsSheet([HEADER, ...rows].join('\n'));
}

function refused(...rows: string[]): string {
  try {
    sheet(...rows);
  } catch (error) {
    expect(error).toBeInstanceOf(FoodListError);
    return (error as Error).message;
  }
  throw new Error('The sheet was accepted');
}

describe('D-59 the committed home-foods sheet', () => {
  it('passes every check: the owner approved 31 bread, 30 roti and 31 naan, kulcha and paratha foods on 2026-11-06, 53 generic foods on 2026-11-12, and 94 essential foods on 2026-12-08, each with its serving', () => {
    const { foods, portions, proposed } = readHomeFoodsSheet(COMMITTED);
    // D-59's 92, D-94's 53 generic foods, D-128's 94 essential foods; D-128 replaced 17 generic estimates in
    // place (same code) and held back one (raw chicken breast: IFCT's is used).
    expect(foods).toHaveLength(238);
    expect(proposed).toBe(1);
    expect(portions).toHaveLength(238);
    const items = new Map<string, number>();
    for (const food of foods) items.set(food.aliases[0]!, (items.get(food.aliases[0]!) ?? 0) + 1);
    expect(Object.fromEntries(items)).toEqual({
      bread: 31,
      roti: 30,
      naan: 14,
      kulcha: 6,
      paratha: 11,
      // D-94: the owner's consolidated food database's generic foods, by its group; D-128's essential foods,
      // by theirs (a replaced generic food takes its new group).
      dairy: 24,
      'cooked staple': 7,
      flour: 8,
      bakery: 5,
      'sugar & sweetener': 4,
      beverage: 5,
      pantry: 7,
      'spice & condiment': 4,
      pulse: 10,
      vegetable: 15,
      cereal: 15,
      fruit: 13,
      'dried fruit': 5,
      'root vegetable': 2,
      'leafy green': 3,
      'nuts & seeds': 4,
      poultry: 4,
      meat: 6,
      'fish & seafood': 4,
      'oil & fat': 1,
    });
    expect(foods.every((food) => food.code.startsWith('home-'))).toBe(true);
    // D-128: values read from IFCT 2017 or USDA, or calculated from a stated standard, carry no flag; the
    // AI tool's estimates (D-59, D-94) and the essential foods' typed reference values carry `llm`.
    expect(foods.filter((food) => food.flag === 'llm')).toHaveLength(141);
    expect(foods.filter((food) => food.flag === undefined)).toHaveLength(97);
  });

  it('D-128 replaces a generic estimate in place, keeping its code and name, the everyday name a search word', () => {
    const { foods } = readHomeFoodsSheet(COMMITTED);
    expect(foods.find((food) => food.code === 'home-greek-yogurt-plain')).toMatchObject({
      name: 'Greek Yogurt (plain)',
      kcal: '94',
      proteinG: '8.8',
      fatG: '4.4',
      aliases: ['dairy', 'Hung curd', 'Greek yogurt', 'chakka'],
    });
    expect(foods.find((food) => food.code === 'home-chicken-breast-raw-skinless')).toBeUndefined();
    expect(foods.find((food) => food.code === 'home-banana')).toMatchObject({ name: 'Banana', kcal: '108', aliases: ['fruit', 'Kela'] });
    expect(foods.find((food) => food.code === 'home-chicken-leg-skinless-raw')).toMatchObject({ kcal: '192' });
  });

  it('finds every form by its item, even those whose name does not say it ("bread" finds Butter toast, "naan" Sheermal)', () => {
    const { foods } = readHomeFoodsSheet(COMMITTED);
    expect(foods.find((food) => food.code === 'home-sheermal')?.aliases[0]).toBe('naan');
    const toast = foods.find((food) => food.code === 'home-bread-butter-toast');
    expect(toast?.name).toBe('Butter toast (Makhan toast)');
    expect(toast?.aliases).toEqual(['bread', 'makhan toast', 'buttered toast', 'butter toast', 'toast butter']);
  });
});

describe('D-59 the sheet’s rules', () => {
  it('imports an approved row as a home-style food, its item and search words as aliases, with its serving', () => {
    expect(sheet(TOAST, TOAST.replace('home-test-toast', 'home-test-toast-2').replace(',approved,', ',proposed,'))).toEqual({
      foods: [
        {
          code: 'home-test-toast',
          name: 'Test toast (Test makhan toast)',
          foodGroup: 'Test bread',
          proteinG: '8',
          fibreG: '2',
          fatG: '17',
          carbsG: '45',
          kcal: '365',
          kcalSource: 'published',
          estimated: false,
          needsReview: false,
          hidden: false,
          note: null,
          aliases: ['test bread', 'test makhan toast', 'buttered test toast'],
          flag: 'llm',
        },
      ],
      portions: [{ code: 'home-test-toast', seq: 1, label: '2 slices', grams: 56 }],
      proposed: 1,
    });
  });

  it('keeps an unknown fibre as unknown, and a "1 slice" serving as "Slice"', () => {
    const { foods, portions } = sheet(TOAST.replace(',17,2,2 slices,56,', ',17,,1 slice,28,'));
    expect(foods[0]?.fibreG).toBeNull();
    expect(portions[0]).toMatchObject({ label: 'Slice', grams: 28 });
  });

  it('refuses a row whose energy does not agree with its protein, carbs and fat', () => {
    expect(refused(TOAST.replace(',365,', ',150,'))).toMatch(/line 2: kcal 150 does not agree/);
  });

  it('checks the code, the status, the basis, the serving, the search words, the flag and the date on every row', () => {
    expect(refused(TOAST.replace('home-test-toast', 'test-toast'))).toMatch(/code must start with home-/);
    expect(refused(TOAST, TOAST)).toMatch(/appears twice/);
    expect(refused(TOAST.replace(',approved,', ',ok,'))).toMatch(/status/);
    expect(refused(TOAST.replace(',100 g,', ',1 cup,'))).toMatch(/basis/);
    expect(refused(TOAST.replace(',2 slices,56,', ',,,'))).toMatch(/serving must be given/);
    expect(refused(TOAST.replace(',2 slices,56,', ',2 slices,0,'))).toMatch(/serving must be given/);
    expect(refused(TOAST.replace('buttered test toast', 'test makhan toast'))).toMatch(/gives a word twice/);
    expect(refused(TOAST.replace(',llm', ',other'))).toMatch(/flag must be empty or scrap or llm/);
    expect(refused(TOAST.replace('2026-11-06', '2026-02-30'))).toMatch(/read_on/);
  });

  it('refuses a sheet with another header', () => {
    expect(() => readHomeFoodsSheet(['code,name', TOAST].join('\n'))).toThrow(/header must be/);
  });
});
