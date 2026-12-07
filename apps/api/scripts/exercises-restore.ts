// npm run exercises:restore -w @fitsphere/api -- backups/exercises/<UTC time>
// Puts a backup that exercises:backup or exercises:refresh wrote back into app.exercises,
// app.exercise_speed_mets and app.exercise_details on DATABASE_URL, every column as it was, in one
// transaction (D-128). Refuses a backup whose files were changed, or one of another database unless
// --other-database is given. Rows that exercises:refresh --remap-references pointed at kept exercises
// stay as they are: the kept exercises are in the backup too.
import path from 'node:path';
import pg from 'pg';
import { describeDatabase, readBackup, restoreBackup } from '../src/exercises/exerciseBackup.ts';

const url = process.env.DATABASE_URL;
const dir = process.argv.slice(2).find((arg) => !arg.startsWith('--'));
if (!url) {
  console.error('DATABASE_URL is not set in apps/api/.env (runbook, "Configuration names").');
  process.exit(1);
}
if (!dir) {
  console.error('Name the backup to restore: npm run exercises:restore -w @fitsphere/api -- backups/exercises/<UTC time>');
  process.exit(1);
}

const root = path.resolve(import.meta.dirname, '../../..');
const backup = readBackup(path.resolve(root, dir));
if (backup.manifest.database !== describeDatabase(url) && !process.argv.includes('--other-database')) {
  console.error(`That backup is of ${backup.manifest.database}, not ${describeDatabase(url)}. Add --other-database to restore it here anyway.`);
  process.exit(1);
}
const client = new pg.Client({ connectionString: url });
await client.connect();
try {
  const written = await restoreBackup(client, backup);
  console.log(`Restored the backup of ${backup.manifest.takenAt}: ${JSON.stringify(written)}`);
} finally {
  await client.end();
}
