// npm run foods:import -w @fitsphere/api: loads data/foods/ifct2017-foods.csv and INDB's
// data/foods/indb-foods.csv (with indb-portions.csv) into app.foods and app.food_portions, the
// approved dishes of docs/data/standard-recipe-sheet.csv into app.dishes, and the approved units of
// docs/data/household-measures-sheet.csv into app.food_measures, on DATABASE_URL; and USDA's
// data/foods/usda-fndds-foods.csv (with usda-fndds-portions.csv) into its archive, not the food list;
// Open Food Facts' packaged foods sold in India, data/foods/off-india-products.csv, into
// app.packaged_foods; the approved rows of docs/data/brand-labels-sheet.csv into app.foods and
// app.food_portions as source brand_label; those of docs/data/home-foods-sheet.csv as source home; and
// those of docs/data/dish-estimates-sheet.csv as source dish_estimate, with the packaged products of
// data/foods/off-india-extra.csv added to Open Food Facts' (ADR-0006 rule 1; D-28; D-36; D-39; D-46;
// D-47; D-48; D-49; D-59; D-62; ADR-0009; D-76: each serving that holds several things also gives one of them;
// D-80: the packaged foods named only by their brand renamed or left out as
// docs/data/packaged-name-fixes.csv says; D-89: their brands each written one way, as the approved rows
// of docs/data/brand-names-sheet.csv say; D-92: the everyday words of docs/data/everyday-foods-sheet.csv
// marked among the foods' other names; D-94: the other names of docs/data/food-aliases-sheet.csv added to
// the foods' and packaged foods' own; D-102: the units of docs/data/food-units-sheet.csv after each food's
// own servings, a unit of the same name taking the sheet's grams, and the measure each page opens on;
// D-128: the everyday and Indian names of docs/data/essential-food-names-sheet.csv added to IFCT's foods;
// D-129: INDB's recipes listed in docs/data/indb-hidden-sheet.csv kept, but hidden from the phone's list;
// docs/data/food-list-sources.md). Checks every file whole first and imports nothing if
// any row is wrong. Running it again gives the same tables.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import pg from 'pg';
import { readRecipeSheet } from '../src/foods/dishes.ts';
import { DISH_ESTIMATE_SOURCE, readDishEstimatesSheet } from '../src/foods/dishEstimates.ts';
import { HOME_FOOD_SOURCE, readHomeFoodsSheet } from '../src/foods/homeFoods.ts';
import { BRAND_LABEL_SOURCE, readBrandLabelsSheet } from '../src/foods/brandLabels.ts';
import { readBrandNames, withBrandNames } from '../src/foods/brandNames.ts';
import { readEverydayFoods, withEverydayWords } from '../src/foods/everydayFoods.ts';
import { readFoodAliases, withAliases, withPackagedAliases } from '../src/foods/foodAliases.ts';
import { opensOnOf, readFoodUnitsSheet, unitsOfSource, withPackagedUnits, type FoodUnitSource } from '../src/foods/foodUnits.ts';
import { IFCT_SOURCE, readIfctCsv } from '../src/foods/ifct.ts';
import { INDB_SOURCE, readIndbCsv, readIndbHidden, withIndbHidden } from '../src/foods/indb.ts';
import { importDishes, importFoods, importMeasures, importPackagedFoods, importPortions, importUsdaArchive } from '../src/foods/importFoods.ts';
import { readMeasuresSheet } from '../src/foods/measures.ts';
import { withSingleUnits } from '../src/foods/servingUnits.ts';
import { readPackagedCsv, readPackagedNameFixes, withExtraPackaged, withNameFixes } from '../src/foods/offIndia.ts';
import { readUsdaCsv } from '../src/foods/usda.ts';

const url = process.env.DATABASE_URL;
if (!url) {
  console.error('DATABASE_URL is not set in apps/api/.env (runbook, "Configuration names").');
  process.exit(1);
}

const root = path.resolve(import.meta.dirname, '../../..');
const foods = readIfctCsv(readFileSync(path.join(root, 'data/foods/ifct2017-foods.csv'), 'utf8'));
const sheet = readRecipeSheet(readFileSync(path.join(root, 'docs/data/standard-recipe-sheet.csv'), 'utf8'), foods);
const measures = readMeasuresSheet(readFileSync(path.join(root, 'docs/data/household-measures-sheet.csv'), 'utf8'), foods);
const usda = readUsdaCsv(
  readFileSync(path.join(root, 'data/foods/usda-fndds-foods.csv'), 'utf8'),
  readFileSync(path.join(root, 'data/foods/usda-fndds-portions.csv'), 'utf8'),
);
const labels = readBrandLabelsSheet(readFileSync(path.join(root, 'docs/data/brand-labels-sheet.csv'), 'utf8'));
const home = readHomeFoodsSheet(readFileSync(path.join(root, 'docs/data/home-foods-sheet.csv'), 'utf8'));
const estimates = readDishEstimatesSheet(readFileSync(path.join(root, 'docs/data/dish-estimates-sheet.csv'), 'utf8'));
// D-80: the names reviewed in docs/data/packaged-name-fixes.csv (a name that was only the brand).
const nameFixes = withNameFixes(
  withExtraPackaged(
    readPackagedCsv(readFileSync(path.join(root, 'data/foods/off-india-products.csv'), 'utf8')),
    readPackagedCsv(readFileSync(path.join(root, 'data/foods/off-india-extra.csv'), 'utf8')),
  ),
  readPackagedNameFixes(readFileSync(path.join(root, 'docs/data/packaged-name-fixes.csv'), 'utf8')),
);
// D-89: each brand written one way, as the approved rows of docs/data/brand-names-sheet.csv say.
const brandNames = withBrandNames(nameFixes.foods, readBrandNames(readFileSync(path.join(root, 'docs/data/brand-names-sheet.csv'), 'utf8')));
// D-94: the other names of docs/data/food-aliases-sheet.csv, from the owner's consolidated food database.
const aliasRows = readFoodAliases(readFileSync(path.join(root, 'docs/data/food-aliases-sheet.csv'), 'utf8'));
const packagedNamed = withPackagedAliases(brandNames.foods, aliasRows);
// D-102: the units of docs/data/food-units-sheet.csv, from the owner's consolidated food database.
const unitSheet = readFoodUnitsSheet(readFileSync(path.join(root, 'docs/data/food-units-sheet.csv'), 'utf8'));
const packagedUnits = unitsOfSource(unitSheet, 'packaged');
const packaged = packagedNamed.foods.map((food) => withPackagedUnits(food, packagedUnits.get(food.barcode)));
const packagedUnitsMissing = [...packagedUnits.keys()].filter((barcode) => !packaged.some((food) => food.barcode === barcode)).length;
const indbRead = readIndbCsv(
  readFileSync(path.join(root, 'data/foods/indb-foods.csv'), 'utf8'),
  readFileSync(path.join(root, 'data/foods/indb-portions.csv'), 'utf8'),
);
// D-129: INDB's recipes whose values cannot be right, hidden from the phone's list (kept for logged meals).
const indbHidden = readIndbHidden(readFileSync(path.join(root, 'docs/data/indb-hidden-sheet.csv'), 'utf8'), indbRead.foods);
const indb = { foods: withIndbHidden(indbRead.foods, indbHidden), portions: indbRead.portions };
// Every serving too, before anything is written: none may be named "oz" (D-76).
for (const portions of [indb.portions, labels.portions, home.portions, estimates.portions]) withSingleUnits(portions);
// D-92: the approved everyday words of docs/data/everyday-foods-sheet.csv, marked among the foods' other names.
const everyday = readEverydayFoods(readFileSync(path.join(root, 'docs/data/everyday-foods-sheet.csv'), 'utf8'));
const everydayOf = {
  ifct: withEverydayWords(foods, IFCT_SOURCE, everyday),
  indb: withEverydayWords(indb.foods, INDB_SOURCE, everyday),
  home: withEverydayWords(home.foods, HOME_FOOD_SOURCE, everyday),
  estimates: withEverydayWords(estimates.foods, DISH_ESTIMATE_SOURCE, everyday),
};
const everydayMarked = Object.values(everydayOf).reduce((sum, one) => sum + one.marked, 0);
const everydayMissing = Object.values(everydayOf).reduce((sum, one) => sum + one.missing, 0);
const namedOf = {
  ifct: withAliases(everydayOf.ifct.foods, IFCT_SOURCE, aliasRows),
  indb: withAliases(everydayOf.indb.foods, INDB_SOURCE, aliasRows),
  home: withAliases(everydayOf.home.foods, HOME_FOOD_SOURCE, aliasRows),
  estimates: withAliases(everydayOf.estimates.foods, DISH_ESTIMATE_SOURCE, aliasRows),
};
// D-128: the everyday and Indian names of docs/data/essential-food-names-sheet.csv for IFCT's foods, after D-94's.
const essentialNames = withAliases(
  namedOf.ifct.foods,
  IFCT_SOURCE,
  readFoodAliases(readFileSync(path.join(root, 'docs/data/essential-food-names-sheet.csv'), 'utf8')),
);
const aliasesNamed = Object.values(namedOf).reduce((sum, one) => sum + one.named, packagedNamed.named);
const aliasesAdded = Object.values(namedOf).reduce((sum, one) => sum + one.added, packagedNamed.added);
const aliasesMissing = Object.values(namedOf).reduce((sum, one) => sum + one.missing, packagedNamed.missing);
/** A source's units, for the foods it has (a food the sheet names that is not listed is counted, not loaded). */
const unitsFor = (source: FoodUnitSource, foods: readonly { code: string }[]) => {
  const codes = new Set(foods.map((food) => food.code));
  const all = unitsOfSource(unitSheet, source);
  const units = new Map([...all].filter(([code]) => codes.has(code)));
  return { units, opensOn: (rows: Parameters<typeof opensOnOf>[0]) => opensOnOf(rows, units), missing: all.size - units.size };
};
const unitsOf = {
  ifct: unitsFor('ifct2017', essentialNames.foods),
  indb: unitsFor('indb', namedOf.indb.foods),
  home: unitsFor('home', namedOf.home.foods),
  estimates: unitsFor('dish_estimate', namedOf.estimates.foods),
};
const unitsMissing = Object.values(unitsOf).reduce((sum, one) => sum + one.missing, packagedUnitsMissing);

const client = new pg.Client({ connectionString: url });
await client.connect();
try {
  const result = await importFoods(client, essentialNames.foods);
  console.log(
    `Imported ${result.total} foods: ${result.hidden} hidden until checked, ${result.estimated} with estimated kcal. Everyday words (D-92): ${everydayMarked} marked, ${everydayMissing} whose food is not listed.`,
  );
  console.log(`Other names (D-94): ${aliasesAdded} added to ${aliasesNamed} foods and packaged foods; ${aliasesMissing} rows whose food is not listed.`);
  console.log(`Essential foods' names (D-128): ${essentialNames.added} added to ${essentialNames.named} IFCT foods; ${essentialNames.missing} rows whose food is not listed.`);
  const ifctUnits = await importPortions(client, IFCT_SOURCE, [], unitsOf.ifct.units, unitsOf.ifct.opensOn);
  console.log(
    `Units from the owner's food database (D-102): IFCT ${ifctUnits.sheetUnits} units, ${ifctUnits.opening} foods opening on one; ${unitsMissing} rows of the units sheet whose food is not listed.`,
  );
  const dishes = await importDishes(client, sheet.dishes);
  console.log(
    `Imported ${dishes} approved dishes. Not imported: ${sheet.pending.length} pending, ${sheet.blocked.length} blocked (${sheet.blocked.join(', ') || 'none'}).`,
  );
  const units = await importMeasures(client, measures.measures);
  console.log(`Imported ${units} approved household units. Not imported: ${measures.pending} pending.`);
  const indbFoods = await importFoods(client, namedOf.indb.foods, INDB_SOURCE);
  const indbServings = await importPortions(client, INDB_SOURCE, indb.portions, unitsOf.indb.units, unitsOf.indb.opensOn);
  console.log(
    `Imported ${indbFoods.total} INDB recipes (${indbFoods.hidden} hidden, D-129) with ${indbServings.servings} servings (${indbServings.units} single units), all estimated; units of the owner's database: ${indbServings.sheetUnits} added, ${indbServings.replaced} servings given its grams, ${indbServings.opening} foods opening on one.`,
  );
  const archived = await importUsdaArchive(client, usda.foods, usda.portions);
  console.log(`Kept ${archived} USDA foods in their archive, not in the food list.`);
  const packagedFoods = await importPackagedFoods(client, packaged);
  console.log(
    `Imported ${packagedFoods} packaged foods sold in India, from Open Food Facts. Names reviewed (D-80): ${nameFixes.renamed} renamed, ${nameFixes.removed} left out, ${nameFixes.notFound} no longer listed. Brands written one way (D-89): ${brandNames.rebranded} foods' brand changed (${brandNames.named} given their line at the front of the name), ${brandNames.notFound} approved brands no longer listed.`,
  );
  const labelled = await importFoods(client, labels.foods, BRAND_LABEL_SOURCE);
  const labelServings = await importPortions(client, BRAND_LABEL_SOURCE, labels.portions);
  console.log(
    `Imported ${labelled.total} approved brand labels with ${labelServings.servings} servings (${labelServings.units} single units). Not imported: ${labels.proposed} proposed (waiting for the owner's OK).`,
  );
  const homeFoods = await importFoods(client, namedOf.home.foods, HOME_FOOD_SOURCE);
  const homeServings = await importPortions(client, HOME_FOOD_SOURCE, home.portions, unitsOf.home.units, unitsOf.home.opensOn);
  console.log(
    `Imported ${homeFoods.total} approved home-style foods with ${homeServings.servings} servings (${homeServings.units} single units; units of the owner's database: ${homeServings.sheetUnits} added, ${homeServings.replaced} given its grams, ${homeServings.opening} foods opening on one). Not imported: ${home.proposed} proposed (waiting for the owner's OK).`,
  );
  const estimated = await importFoods(client, namedOf.estimates.foods, DISH_ESTIMATE_SOURCE);
  const estimatedServings = await importPortions(client, DISH_ESTIMATE_SOURCE, estimates.portions, unitsOf.estimates.units, unitsOf.estimates.opensOn);
  console.log(
    `Imported ${estimated.total} estimated dishes with ${estimatedServings.servings} servings (${estimatedServings.units} single units; units of the owner's database: ${estimatedServings.sheetUnits} added, ${estimatedServings.replaced} given its grams, ${estimatedServings.opening} foods opening on one). Not imported: ${estimates.held} held back with a problem.`,
  );
} finally {
  await client.end();
}
