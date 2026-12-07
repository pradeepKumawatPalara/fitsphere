import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  applySecondsPerRep,
  findCodeUses,
  readBackup,
  readMergedCodes,
  remapCodeUses,
  restoreBackup,
  takeBackup,
} from '../../src/exercises/exerciseBackup.ts';
import { readExerciseDetails } from '../../src/exercises/exerciseDetails.ts';
import { importExercises, readExerciseLibrary, readExerciseList, readSpeedMets } from '../../src/exercises/exerciseList.ts';
import { connect } from './database.ts';

// D-128: a backup of the exercise tables, put back exactly; rows elsewhere that name a merged code,
// found and pointed at the kept exercise; and the time for one rep set again after an import.

const read = (file: string) => readFileSync(new URL(`../../../../${file}`, import.meta.url), 'utf8');
const LIBRARY = read('docs/data/exercise-library-sheet.csv');
const LIST = readSpeedMets(read('data/exercises/speed-mets.csv'), readExerciseLibrary(LIBRARY, readExerciseList(read('data/exercises/exercise-list.csv'))));
const DETAILS = readExerciseDetails(read('docs/data/exercise-library-details.csv'), LIBRARY, LIST);
const MERGED = readMergedCodes(read('data/exercises/merged-codes.csv'));

let client: pg.Client;
let dir: string;

beforeAll(async () => {
  client = await connect();
  dir = mkdtempSync(path.join(tmpdir(), 'exercise-backup-'));
  await client.query('create schema if not exists d128_test');
  await client.query('create table if not exists d128_test.uses (id int primary key, exercise_code text)');
  await client.query('delete from d128_test.uses');
});

afterAll(async () => {
  await client.query('drop schema if exists d128_test cascade');
  await client.end();
  rmSync(dir, { recursive: true, force: true });
});

describe('D-128 the exercise list backup and refresh', () => {
  it('backs up every row as it is, and restores it exactly, every column included', async () => {
    await importExercises(client, LIST, DETAILS);
    expect(await applySecondsPerRep(client)).toBeGreaterThan(0);
    const backup = await takeBackup(client, dir, 'test', new Date('2026-12-07T10:00:00Z'));
    expect(backup.manifest.rows.exercises).toBe(LIST.length);
    expect(backup.manifest.rows.exercise_details).toBe(DETAILS.length);
    expect(readFileSync(path.join(backup.dir, 'exercises.csv'), 'utf8').split('\n')[0]).toContain('seconds_per_rep');

    await client.query("update app.exercises set name = 'Changed', seconds_per_rep = null where code = 'deadlift'");
    await client.query("delete from app.exercises where code = 'running'");
    expect(await restoreBackup(client, readBackup(backup.dir))).toEqual({
      exercises: LIST.length,
      exercise_speed_mets: backup.manifest.rows.exercise_speed_mets,
      exercise_details: DETAILS.length,
    });
    const again = await takeBackup(client, dir, 'test', new Date('2026-12-07T10:05:00Z'));
    for (const table of ['exercises', 'exercise_speed_mets', 'exercise_details'] as const) {
      expect(again.manifest.sha256[table]).toBe(backup.manifest.sha256[table]);
    }
  });

  it('refuses a backup whose files were changed', async () => {
    const backup = await takeBackup(client, dir, 'test', new Date('2026-12-07T10:10:00Z'));
    const file = path.join(backup.dir, 'exercises.json');
    writeFileSync(file, readFileSync(file, 'utf8').replace('"Deadlift"', '"Deadlift X"'));
    expect(() => readBackup(backup.dir)).toThrow(/does not match its manifest/);
  });

  it('finds rows elsewhere that name a merged code, and points them at the kept exercise', async () => {
    await client.query("insert into d128_test.uses values (1, 'tuck-jumps'), (2, 'deficit-hspu'), (3, 'deadlift')");
    const uses = await findCodeUses(client, [...MERGED.keys()]);
    expect(uses.filter((use) => use.table === 'd128_test.uses')).toEqual([
      { table: 'd128_test.uses', exerciseCode: 'deficit-hspu', rows: 1 },
      { table: 'd128_test.uses', exerciseCode: 'tuck-jumps', rows: 1 },
    ]);
    expect(await remapCodeUses(client, uses, MERGED)).toBe(2);
    const rows = await client.query<{ exercise_code: string }>('select exercise_code from d128_test.uses order by id');
    expect(rows.rows.map((row) => row.exercise_code)).toEqual(['tuck-jump', 'deficit-handstand-push-up', 'deadlift']);
    expect(await findCodeUses(client, [...MERGED.keys()])).toEqual([]);
  });

  it('gives every exercise done in reps a time for one rep, and the others none', async () => {
    await importExercises(client, LIST, DETAILS);
    await applySecondsPerRep(client);
    const result = await client.query<{ log_type: string; seconds: number | null; n: number }>(
      'select log_type, seconds_per_rep as seconds, count(*)::int as n from app.exercises group by 1, 2 order by 1',
    );
    for (const row of result.rows) expect(row.seconds).toBe(row.log_type === 'weight_reps' ? 4 : row.log_type === 'reps' ? 3 : null);
  });
});
