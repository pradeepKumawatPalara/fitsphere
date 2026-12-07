// npm run exercises:backup -w @fitsphere/api: writes every row of app.exercises,
// app.exercise_speed_mets, app.exercise_details and app.reference_lists on DATABASE_URL, as of one
// moment, to backups/exercises/<UTC time>/ (D-128). Changes nothing. exercises:refresh takes one itself.
import path from 'node:path';
import pg from 'pg';
import { describeDatabase, takeBackup } from '../src/exercises/exerciseBackup.ts';

const url = process.env.DATABASE_URL;
if (!url) {
  console.error('DATABASE_URL is not set in apps/api/.env (runbook, "Configuration names").');
  process.exit(1);
}

const root = path.resolve(import.meta.dirname, '../../..');
const client = new pg.Client({ connectionString: url });
await client.connect();
try {
  const backup = await takeBackup(client, path.join(root, 'backups/exercises'), describeDatabase(url));
  console.log(`Backed up ${describeDatabase(url)} to ${path.relative(root, backup.dir)}: ${JSON.stringify(backup.manifest.rows)}`);
} finally {
  await client.end();
}
