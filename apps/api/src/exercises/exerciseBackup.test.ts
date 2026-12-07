import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { describeDatabase, readMergedCodes, SECONDS_PER_REP, toCsv } from './exerciseBackup.ts';
import { readExerciseLibrary, readExerciseList } from './exerciseList.ts';

// D-128: the exercise list's backup, its merged codes and the time for one rep.

const MERGED = readFileSync(new URL('../../../../data/exercises/merged-codes.csv', import.meta.url), 'utf8');
const LIST = readFileSync(new URL('../../../../data/exercises/exercise-list.csv', import.meta.url), 'utf8');
const LIBRARY = readFileSync(new URL('../../../../docs/data/exercise-library-sheet.csv', import.meta.url), 'utf8');

describe('D-128 the exercise list backup', () => {
  it('names a database by its host and name, never its password', () => {
    expect(describeDatabase('postgres://postgres.abc:s3cret@aws-0-ap-south-1.pooler.supabase.com:5432/postgres')).toBe(
      'aws-0-ap-south-1.pooler.supabase.com/postgres',
    );
    expect(describeDatabase('not a url')).toBe('unknown');
  });

  it('writes rows as CSV, arrays joined by ";", objects as JSON, and quotes what needs it', () => {
    expect(toCsv([{ code: 'a', aliases: ['x', 'y'], places: [{ category: 'Barbell' }], note: 'say "hi", twice' }])).toBe(
      'code,aliases,places,note\na,x;y,"[{""category"":""Barbell""}]","say ""hi"", twice"\n',
    );
  });

  it('maps every merged code to an exercise that is still in the list, and none that is', () => {
    const merged = readMergedCodes(MERGED);
    const codes = new Set(readExerciseLibrary(LIBRARY, readExerciseList(LIST)).map((exercise) => exercise.code));
    expect(merged.size).toBe(16);
    for (const [oldCode, kept] of merged) {
      expect(codes.has(kept)).toBe(true);
      expect(codes.has(oldCode)).toBe(false);
    }
    expect(() => readMergedCodes('old,new\na,b')).toThrow(/must start with/);
    expect(() => readMergedCodes('old_code,kept_code\na')).toThrow(/line 2/);
  });

  it('times a rep of weights at 4 seconds and of bodyweight at 3, as the exercise-time plan does', () => {
    expect(SECONDS_PER_REP).toEqual({ weight_reps: 4, reps: 3 });
  });
});
