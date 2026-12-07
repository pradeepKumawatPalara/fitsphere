// A safe refresh of the exercise list (D-128, docs/plans/exercise-library-cleanup.md): a backup of every
// row the import replaces, a check that no other table still names an exercise code the new list drops,
// and a restore that puts a backup back exactly as it was. Used by scripts/exercises-backup.ts,
// scripts/exercises-refresh.ts and scripts/exercises-restore.ts.
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import type pg from 'pg';

/** The tables the import replaces, and app.reference_lists, which tells phones the list changed. */
export const BACKED_UP_TABLES = ['exercises', 'exercise_speed_mets', 'exercise_details', 'reference_lists'] as const;
type Table = (typeof BACKED_UP_TABLES)[number];
const ORDER: Record<Table, string> = {
  exercises: 'code',
  exercise_speed_mets: 'exercise_code, from_kmh',
  exercise_details: 'library_row',
  reference_lists: 'name',
};
/** The tables a restore writes back, in an order their foreign keys allow. */
const RESTORED: readonly Table[] = ['exercises', 'exercise_speed_mets', 'exercise_details'];

export type Manifest = {
  takenAt: string;
  /** The database's host and name, never its password. */
  database: string;
  rows: Record<Table, number>;
  sha256: Record<Table, string>;
};

export type Backup = { dir: string; manifest: Manifest; rows: Record<Table, Record<string, unknown>[]> };

/** The host and database of a connection string, without the user or password. */
export function describeDatabase(url: string): string {
  try {
    const parsed = new URL(url);
    return `${parsed.hostname}${parsed.pathname}`;
  } catch {
    return 'unknown';
  }
}

function csvCell(value: unknown): string {
  const plainList = Array.isArray(value) && value.every((item) => item === null || typeof item !== 'object');
  const text =
    value === null || value === undefined ? '' : plainList ? (value as unknown[]).join(';') : typeof value === 'object' ? JSON.stringify(value) : String(value);
  return /[",\n\r]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

/** The rows as CSV, with the columns of the first row; arrays joined by ";", objects as JSON. */
export function toCsv(rows: readonly Record<string, unknown>[]): string {
  const columns = Object.keys(rows[0] ?? {});
  return [columns.join(','), ...rows.map((row) => columns.map((column) => csvCell(row[column])).join(','))].join('\n') + '\n';
}

/**
 * Reads every row of the backed-up tables as of one moment (a read-only, repeatable-read transaction)
 * and writes them under `root`/<UTC time>/ as JSON (exact, for a restore) and app.exercises also as CSV
 * (to read), with a manifest of row counts and hashes. Changes nothing in the database.
 */
export async function takeBackup(client: pg.ClientBase, root: string, database: string, now = new Date()): Promise<Backup> {
  const rows = {} as Record<Table, Record<string, unknown>[]>;
  await client.query('begin isolation level repeatable read read only');
  try {
    for (const table of BACKED_UP_TABLES) {
      const result = await client.query<{ rows: Record<string, unknown>[] }>(
        `select coalesce(jsonb_agg(to_jsonb(t) order by ${ORDER[table]}), '[]'::jsonb) as rows from app.${table} t`,
      );
      rows[table] = result.rows[0]?.rows ?? [];
    }
    await client.query('commit');
  } catch (error) {
    await client.query('rollback').catch(() => undefined);
    throw error;
  }
  const dir = path.join(root, now.toISOString().replaceAll(':', '-').replace(/\.\d+Z$/, 'Z'));
  mkdirSync(dir, { recursive: true });
  const manifest: Manifest = { takenAt: now.toISOString(), database, rows: {} as Manifest['rows'], sha256: {} as Manifest['sha256'] };
  for (const table of BACKED_UP_TABLES) {
    const json = JSON.stringify(rows[table], null, 1);
    writeFileSync(path.join(dir, `${table}.json`), json);
    manifest.rows[table] = rows[table].length;
    manifest.sha256[table] = createHash('sha256').update(json).digest('hex');
  }
  writeFileSync(path.join(dir, 'exercises.csv'), toCsv(rows.exercises));
  writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify(manifest, null, 2));
  return { dir, manifest, rows };
}

/** Reads a backup that takeBackup wrote, refusing one whose files do not match their manifest. */
export function readBackup(dir: string): Backup {
  const manifest = JSON.parse(readFileSync(path.join(dir, 'manifest.json'), 'utf8')) as Manifest;
  const rows = {} as Record<Table, Record<string, unknown>[]>;
  for (const table of BACKED_UP_TABLES) {
    const json = readFileSync(path.join(dir, `${table}.json`), 'utf8');
    if (createHash('sha256').update(json).digest('hex') !== manifest.sha256[table]) {
      throw new Error(`${table}.json in ${dir} does not match its manifest: it has been changed since the backup`);
    }
    rows[table] = JSON.parse(json) as Record<string, unknown>[];
    if (rows[table].length !== manifest.rows[table]) throw new Error(`${table}.json in ${dir} has the wrong number of rows`);
  }
  return { dir, manifest, rows };
}

/**
 * Puts a backup's app.exercises, app.exercise_speed_mets and app.exercise_details back exactly as they
 * were, every column included, in one transaction; returns the rows written per table. The triggers of
 * migration 0038 then tell phones that the list changed.
 */
export async function restoreBackup(client: pg.ClientBase, backup: Backup): Promise<Record<string, number>> {
  const written: Record<string, number> = {};
  await client.query('begin');
  try {
    await client.query('delete from app.exercises');
    for (const table of RESTORED) {
      const result = await client.query(`insert into app.${table} select * from jsonb_populate_recordset(null::app.${table}, $1::jsonb)`, [
        JSON.stringify(backup.rows[table]),
      ]);
      written[table] = result.rowCount ?? 0;
      if (written[table] !== backup.manifest.rows[table]) throw new Error(`restoring app.${table} wrote ${written[table]} rows, not ${backup.manifest.rows[table]}`);
    }
    await client.query('commit');
  } catch (error) {
    await client.query('rollback').catch(() => undefined);
    throw error;
  }
  return written;
}

export type CodeUse = { table: string; exerciseCode: string; rows: number };

/**
 * Every row of a table outside the exercise list itself (the coach app's tables included) whose
 * `exercise_code` column names one of `codes`. Reads only.
 */
export async function findCodeUses(client: pg.ClientBase, codes: readonly string[]): Promise<CodeUse[]> {
  if (codes.length === 0) return [];
  const tables = await client.query<{ schema: string; table: string }>(
    `select c.table_schema as schema, c.table_name as table
       from information_schema.columns c
       join information_schema.tables t on t.table_schema = c.table_schema and t.table_name = c.table_name
      where c.column_name = 'exercise_code' and t.table_type = 'BASE TABLE'
        and not (c.table_schema = 'app' and c.table_name in ('exercise_details', 'exercise_speed_mets'))
      order by 1, 2`,
  );
  const uses: CodeUse[] = [];
  for (const { schema, table } of tables.rows) {
    const name = `"${schema.replaceAll('"', '""')}"."${table.replaceAll('"', '""')}"`;
    const result = await client.query<{ exercise_code: string; rows: number }>(
      `select exercise_code, count(*)::int as rows from ${name} where exercise_code = any($1::text[]) group by 1 order by 1`,
      [codes],
    );
    for (const row of result.rows) uses.push({ table: `${schema}.${table}`, exerciseCode: row.exercise_code, rows: row.rows });
  }
  return uses;
}

/**
 * Points every row that findCodeUses found at the exercise its code was merged into (`mergedInto`),
 * in one transaction; returns the rows changed. Each kept code is in the list before and after the
 * import, so this is safe to run before it.
 */
export async function remapCodeUses(client: pg.ClientBase, uses: readonly CodeUse[], mergedInto: ReadonlyMap<string, string>): Promise<number> {
  let changed = 0;
  await client.query('begin');
  try {
    for (const use of uses) {
      const kept = mergedInto.get(use.exerciseCode);
      if (kept === undefined) throw new Error(`${use.exerciseCode} is used in ${use.table} but was not merged into another exercise`);
      const [schema = '', table = ''] = use.table.split('.');
      const name = `"${schema.replaceAll('"', '""')}"."${table.replaceAll('"', '""')}"`;
      const result = await client.query(`update ${name} set exercise_code = $2 where exercise_code = $1`, [use.exerciseCode, kept]);
      changed += result.rowCount ?? 0;
    }
    await client.query('commit');
  } catch (error) {
    await client.query('rollback').catch(() => undefined);
    throw error;
  }
  return changed;
}

/** data/exercises/merged-codes.csv (D-128): each code dropped by a merge, and the code it became. */
export function readMergedCodes(text: string): Map<string, string> {
  const [header, ...lines] = text.trim().split(/\r?\n/);
  if (header !== 'old_code,kept_code') throw new Error('merged-codes.csv must start with: old_code,kept_code');
  return new Map(
    lines.map((line, index) => {
      const [oldCode = '', kept = '', ...rest] = line.split(',');
      if (oldCode === '' || kept === '' || rest.length > 0) throw new Error(`merged-codes.csv, line ${index + 2}: expected old_code,kept_code`);
      return [oldCode, kept];
    }),
  );
}

/**
 * The time one rep takes, by type (docs/plans/exercise-time-per-rep.md, data/exercises/type-times.csv on
 * the feat/exercise-time-per-rep branch): 4 seconds for weights, 3 for bodyweight reps, none for the
 * rest. This importer does not write app.exercises.seconds_per_rep yet, so the refresh sets it again.
 */
export const SECONDS_PER_REP: Readonly<Record<string, number>> = { weight_reps: 4, reps: 3 };

export async function applySecondsPerRep(client: pg.ClientBase): Promise<number> {
  const result = await client.query(
    `update app.exercises set seconds_per_rep = case log_type when 'weight_reps' then $1::smallint when 'reps' then $2::smallint end
      where seconds_per_rep is distinct from case log_type when 'weight_reps' then $1::smallint when 'reps' then $2::smallint end`,
    [SECONDS_PER_REP.weight_reps, SECONDS_PER_REP.reps],
  );
  return result.rowCount ?? 0;
}
