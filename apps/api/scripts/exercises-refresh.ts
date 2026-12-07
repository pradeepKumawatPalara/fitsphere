// npm run exercises:refresh -w @fitsphere/api [-- --dry-run] [-- --remap-references]
// The safe way to load the exercise list's files into the database on DATABASE_URL (D-128,
// docs/plans/exercise-library-cleanup.md):
//   1. checks every file whole, as exercises:import does, before touching the database;
//   2. backs up every row it will replace to backups/exercises/<UTC time>/ (exercises:restore puts it back);
//   3. lists what changes: exercises added, dropped, renamed;
//   4. stops if any other table (the coach app's included) still names a dropped code, unless
//      --remap-references points those rows at the exercise the code was merged into
//      (data/exercises/merged-codes.csv);
//   5. imports the files (exercises:import's own transaction), then sets each exercise's time for one
//      rep again (the exercise-time plan), which this importer does not write yet;
//   6. checks the result against the files.
// --dry-run stops after step 4 and changes nothing.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import pg from 'pg';
import {
  applySecondsPerRep,
  describeDatabase,
  findCodeUses,
  readMergedCodes,
  remapCodeUses,
  takeBackup,
} from '../src/exercises/exerciseBackup.ts';
import { readExerciseDetails } from '../src/exercises/exerciseDetails.ts';
import { importExercises, readExerciseLibrary, readExerciseList, readSpeedMets } from '../src/exercises/exerciseList.ts';

const dryRun = process.argv.includes('--dry-run');
const remap = process.argv.includes('--remap-references');
const url = process.env.DATABASE_URL;
if (!url) {
  console.error('DATABASE_URL is not set in apps/api/.env (runbook, "Configuration names").');
  process.exit(1);
}

const root = path.resolve(import.meta.dirname, '../../..');
const read = (file: string) => readFileSync(path.join(root, file), 'utf8');
// 1. The files, checked whole.
const library = read('docs/data/exercise-library-sheet.csv');
const list = readSpeedMets(read('data/exercises/speed-mets.csv'), readExerciseLibrary(library, readExerciseList(read('data/exercises/exercise-list.csv'))));
const details = readExerciseDetails(read('docs/data/exercise-library-details.csv'), library, list);
const mergedInto = readMergedCodes(read('data/exercises/merged-codes.csv'));
console.log(`Files checked: ${list.length} exercises, ${details.length} rows of details.`);

const client = new pg.Client({ connectionString: url });
await client.connect();
try {
  // 2. The backup.
  const backup = await takeBackup(client, path.join(root, 'backups/exercises'), describeDatabase(url));
  console.log(`Backed up to ${path.relative(root, backup.dir)}: ${JSON.stringify(backup.manifest.rows)}`);

  // 3. What changes.
  const before = new Map(backup.rows.exercises.map((row) => [String(row.code), String(row.name)]));
  const after = new Map(list.map((exercise) => [exercise.code, exercise.name]));
  const dropped = [...before.keys()].filter((code) => !after.has(code));
  const added = [...after.keys()].filter((code) => !before.has(code));
  const renamed = [...after].filter(([code, name]) => before.has(code) && before.get(code) !== name);
  console.log(`Exercises: ${before.size} now, ${after.size} after; ${added.length} added, ${dropped.length} dropped, ${renamed.length} renamed.`);
  if (dropped.length > 0) console.log(`Dropped: ${dropped.map((code) => `${code}${mergedInto.has(code) ? ` (merged into ${mergedInto.get(code)})` : ''}`).join(', ')}`);
  const unexplained = dropped.filter((code) => !mergedInto.has(code));
  if (unexplained.length > 0) {
    throw new Error(`These codes would be dropped without being merged into another exercise: ${unexplained.join(', ')}. Nothing was changed.`);
  }

  // 4. Rows elsewhere that name a dropped code.
  const uses = await findCodeUses(client, dropped);
  if (uses.length > 0) {
    console.log('Other tables still name dropped codes:');
    for (const use of uses) console.log(`  ${use.table}: ${use.exerciseCode} in ${use.rows} row(s) -> ${mergedInto.get(use.exerciseCode)}`);
  } else {
    console.log('No other table names a dropped code.');
  }
  if (dryRun) {
    console.log('Dry run: nothing was changed.');
  } else {
    if (uses.length > 0 && !remap) {
      throw new Error('Run again with --remap-references to point those rows at the kept exercises. Nothing was changed.');
    }
    if (uses.length > 0) console.log(`Pointed ${await remapCodeUses(client, uses, mergedInto)} row(s) at the kept exercises.`);

    // 5. The import, then the time for one rep.
    const total = await importExercises(client, list, details);
    const timed = await applySecondsPerRep(client);
    console.log(`Imported ${total} exercises and ${details.length} rows of details; set the time for one rep on ${timed}.`);

    // 6. The result, checked.
    const check = await client.query<{ exercises: number; details: number; speeds: number; untimed: number; unplaced: number }>(
      `select (select count(*)::int from app.exercises) as exercises,
              (select count(*)::int from app.exercise_details) as details,
              (select count(*)::int from app.exercise_speed_mets) as speeds,
              (select count(*)::int from app.exercises where log_type in ('weight_reps', 'reps') and seconds_per_rep is null) as untimed,
              (select count(*)::int from app.exercises where places = '[]'::jsonb) as unplaced`,
    );
    const result = check.rows[0]!;
    const speeds = list.reduce((sum, exercise) => sum + exercise.speedMets.length, 0);
    if (result.exercises !== list.length || result.details !== details.length || result.speeds !== speeds || result.untimed !== 0) {
      throw new Error(`The database does not match the files: ${JSON.stringify(result)}. Restore with: npm run exercises:restore -w @fitsphere/api -- ${path.relative(root, backup.dir)}`);
    }
    console.log(`Checked: ${JSON.stringify(result)}.`);
    console.log(`To undo: npm run exercises:restore -w @fitsphere/api -- ${path.relative(root, backup.dir)}`);
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await client.end();
}
