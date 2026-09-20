// apps/api/src/database/seeds/import-dataset.ts
import 'reflect-metadata';
import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import { InteractionSource } from '@tedi/shared';
import { AppDataSource } from '../data-source';
import { Interaction } from '../../recommendations/entities/interaction.entity';

/**
 * Imports the e-class dataset into the interactions table, for spec §13
 * ("Για το σκοπό αυτό παρέχεται dataset στο e-class").
 *
 * The archive contains five files. Only two carry interaction signal, which
 * is all Biased Matrix Factorization consumes:
 *
 *   event_interest.csv   user / event / interested / not_interested
 *                        -> the primary rating source
 *   event_attendees.csv  event_id + space-delimited yes/maybe/invited/no
 *                        -> RSVP signal, denser and arguably stronger
 *
 * The other three are deliberately NOT imported:
 *
 *   users.csv        demographics (locale, birthyear, gender, location)
 *   events.csv       coordinates plus 101 word-stem frequency columns
 *   user_friends.csv the social graph
 *
 * All three describe ATTRIBUTES. Matrix factorization learns exclusively from
 * the interaction matrix — who rated what, how highly — and never inspects
 * features of users or items. Importing them would add rows that the
 * algorithm cannot read. (They would matter for a content-based or
 * graph-based recommender, which §13 does not ask for.)
 *
 * ── The rating scale ─────────────────────────────────────────────────
 *
 * BMF minimises squared error against real-valued ratings, so the binary
 * flags are mapped onto an explicit 1-5 scale:
 *
 *   event_interest    interested=1      -> 5   clicked "Interested"
 *                     0, 0              -> 3   shown, reacted to neither
 *                     not_interested=1  -> 1   clicked "Not Interested"
 *
 *   event_attendees   yes               -> 5   said they are going
 *                     maybe             -> 4   said maybe
 *                     invited           -> 3   invited, no response given
 *                     no                -> 1   said they are not going
 *
 * The neutral value is genuinely informative rather than a placeholder: the
 * event WAS shown to the user and they declined to react.
 *
 * Usage — point it at the extracted dataset folder:
 *   npm run import:dataset -w apps/api -- "C:\\path\\to\\dataset"
 *
 * Or at a single CSV:
 *   npm run import:dataset -w apps/api -- "C:\\path\\to\\event_interest.csv"
 */

const CHUNK = 1000;

/**
 * event_attendees.csv in the full dataset is ~388 MB, and each row expands
 * into one rating per user across four space-delimited lists — tens of
 * millions of ratings. Reading it whole would exhaust the heap long before
 * the first insert, and a matrix that size is not what this assignment needs.
 *
 * Files above this size are skipped with an explanation. Override with
 * IMPORT_ALLOW_LARGE=1 only if you have specifically prepared for it.
 */
const MAX_ATTENDEES_BYTES = 40 * 1024 * 1024;

const RATING = {
  INTERESTED: 5,
  ATTENDING: 5,
  MAYBE: 4,
  NEUTRAL: 3,
  NOT_INTERESTED: 1,
  NOT_ATTENDING: 1,
} as const;

interface PairRating {
  userRef: string;
  eventRef: string;
  rating: number;
  occurredAt: Date;
}

/**
 * Minimal CSV splitter with double-quote support.
 *
 * A dependency would be overkill for these files, but quote handling is
 * included so a quoted field containing a comma cannot silently shift every
 * subsequent column.
 */
function splitCsvLine(line: string): string[] {
  const values: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const char = line[i];
    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === ',' && !inQuotes) {
      values.push(current);
      current = '';
    } else {
      current += char;
    }
  }
  values.push(current);
  return values.map((value) => value.trim());
}

/** Locates a column by any of several accepted names, case-insensitively. */
function findColumn(header: string[], candidates: string[]): number {
  for (const candidate of candidates) {
    const index = header.indexOf(candidate);
    if (index !== -1) return index;
  }
  return -1;
}

async function readCsv(filePath: string): Promise<{ header: string[]; rows: string[] }> {
  const raw = await fs.readFile(filePath, 'utf8');
  const lines = raw.split(/\r?\n/).filter((line) => line.trim().length > 0);
  if (lines.length < 2) throw new Error(`${path.basename(filePath)} is empty`);
  return {
    header: splitCsvLine(lines[0]).map((name) => name.toLowerCase()),
    rows: lines.slice(1),
  };
}

// ── event_interest.csv ──────────────────────────────────────────────

async function parseEventInterest(filePath: string): Promise<PairRating[]> {
  const { header, rows } = await readCsv(filePath);

  // Column names are matched rather than positions, so the instructor's
  // reshaped file imports whether or not it kept Kaggle's exact header.
  const userCol = findColumn(header, ['user', 'user_id', 'userid']);
  const eventCol = findColumn(header, ['event', 'event_id', 'eventid']);
  const interestedCol = findColumn(header, ['interested']);
  const notInterestedCol = findColumn(header, ['not_interested', 'notinterested']);
  const timestampCol = findColumn(header, ['timestamp', 'time']);

  if (userCol === -1 || eventCol === -1) {
    throw new Error(
      `Could not find user/event columns in event_interest.csv. Header was: ${header.join(', ')}`,
    );
  }
  if (interestedCol === -1 && notInterestedCol === -1) {
    throw new Error(
      `Could not find interested/not_interested columns. Header was: ${header.join(', ')}`,
    );
  }

  const results: PairRating[] = [];

  for (const line of rows) {
    const values = splitCsvLine(line);
    const userRef = values[userCol];
    const eventRef = values[eventCol];
    if (!userRef || !eventRef) continue;

    const interested = interestedCol !== -1 && values[interestedCol] === '1';
    const notInterested = notInterestedCol !== -1 && values[notInterestedCol] === '1';

    const rating = interested
      ? RATING.INTERESTED
      : notInterested
        ? RATING.NOT_INTERESTED
        : RATING.NEUTRAL;

    let occurredAt = new Date();
    if (timestampCol !== -1 && values[timestampCol]) {
      const parsed = new Date(values[timestampCol]);
      if (!Number.isNaN(parsed.getTime())) occurredAt = parsed;
    }

    results.push({ userRef, eventRef, rating, occurredAt });
  }

  return results;
}

// ── event_attendees.csv ─────────────────────────────────────────────

async function parseEventAttendees(filePath: string): Promise<PairRating[]> {
  const { header, rows } = await readCsv(filePath);

  const eventCol = findColumn(header, ['event_id', 'event', 'eventid']);
  if (eventCol === -1) {
    throw new Error(
      `Could not find the event column in event_attendees.csv. Header was: ${header.join(', ')}`,
    );
  }

  // Each of these columns holds a SPACE-DELIMITED list of user ids, so one
  // CSV row expands into many (user, event) ratings.
  const listColumns: Array<{ index: number; rating: number }> = [
    { index: findColumn(header, ['yes']), rating: RATING.ATTENDING },
    { index: findColumn(header, ['maybe']), rating: RATING.MAYBE },
    { index: findColumn(header, ['invited']), rating: RATING.NEUTRAL },
    { index: findColumn(header, ['no']), rating: RATING.NOT_ATTENDING },
  ].filter((column) => column.index !== -1);

  if (listColumns.length === 0) {
    throw new Error('event_attendees.csv has none of the yes/maybe/invited/no columns');
  }

  const results: PairRating[] = [];
  const now = new Date();

  for (const line of rows) {
    const values = splitCsvLine(line);
    const eventRef = values[eventCol];
    if (!eventRef) continue;

    for (const column of listColumns) {
      const cell = values[column.index];
      if (!cell) continue;

      for (const userRef of cell.split(/\s+/)) {
        if (!userRef) continue;
        results.push({ userRef, eventRef, rating: column.rating, occurredAt: now });
      }
    }
  }

  return results;
}

// ── Import ──────────────────────────────────────────────────────────

/**
 * Resolves the target path.
 *
 * npm run -w apps/api executes with cwd = apps/api, so a path the user typed
 * relative to the repository root would not resolve. We therefore also try
 * two directories up before giving in.
 */
async function resolvePath(target: string): Promise<string> {
  const direct = path.resolve(target);
  try {
    await fs.stat(direct);
    return direct;
  } catch {
    const fromRoot = path.resolve(process.cwd(), '..', '..', target);
    try {
      await fs.stat(fromRoot);
      return fromRoot;
    } catch {
      throw new Error(
        `Path not found. Tried:\n  ${direct}\n  ${fromRoot}\n` +
          'Pass an absolute path if the dataset lives elsewhere.',
      );
    }
  }
}

async function resolveFiles(target: string): Promise<{ interest?: string; attendees?: string }> {
  const absolute = await resolvePath(target);
  const stats = await fs.stat(absolute);

  if (stats.isFile()) {
    const name = path.basename(absolute).toLowerCase();
    return name.includes('attendee') ? { attendees: absolute } : { interest: absolute };
  }

  const entries = await fs.readdir(absolute);
  const found: { interest?: string; attendees?: string } = {};

  for (const entry of entries) {
    const lower = entry.toLowerCase();
    if (!lower.endsWith('.csv')) continue;
    if (lower.includes('interest')) found.interest = path.join(absolute, entry);
    else if (lower.includes('attendee')) found.attendees = path.join(absolute, entry);
  }

  if (!found.interest && !found.attendees) {
    throw new Error(
      `No event_interest.csv or event_attendees.csv found in ${absolute}. Found: ${entries.join(', ')}`,
    );
  }
  return found;
}

async function importDataset(target: string): Promise<void> {
  const files = await resolveFiles(target);
  const collected: PairRating[] = [];

  if (files.interest) {
    console.log(`Reading ${path.basename(files.interest)} ...`);
    const rows = await parseEventInterest(files.interest);
    console.log(`  ${rows.length} interest row(s)`);
    collected.push(...rows);
  }

  if (files.attendees) {
    const { size } = await fs.stat(files.attendees);
    const allowLarge = process.env.IMPORT_ALLOW_LARGE === '1';

    if (size > MAX_ATTENDEES_BYTES && !allowLarge) {
      console.log(
        `\nSkipping ${path.basename(files.attendees)} ` +
          `(${(size / 1024 / 1024).toFixed(0)} MB, limit ${MAX_ATTENDEES_BYTES / 1024 / 1024} MB).\n` +
          '  Each row expands into one rating per attendee, so this file would produce\n' +
          '  tens of millions of ratings and exhaust memory. event_interest.csv alone is\n' +
          '  sufficient to train and evaluate the model.\n' +
          '  Set IMPORT_ALLOW_LARGE=1 to attempt it anyway.',
      );
    } else {
      console.log(`Reading ${path.basename(files.attendees)} ...`);
      const rows = await parseEventAttendees(files.attendees);
      console.log(`  ${rows.length} RSVP row(s)`);
      collected.push(...rows);
    }
  }

  if (collected.length === 0) {
    throw new Error('No usable rows were found');
  }

  // One rating per (user, event). Where the two files disagree — say a user
  // clicked "Not Interested" but later RSVP'd yes — keep the MAXIMUM, on the
  // same principle used for local views vs bookings: the stronger positive
  // signal is the more reliable one.
  const best = new Map<string, PairRating>();
  for (const row of collected) {
    const key = `${row.userRef}\u0000${row.eventRef}`;
    const existing = best.get(key);
    if (!existing || row.rating > existing.rating) best.set(key, row);
  }

  const deduped = [...best.values()];
  console.log(
    `\n${deduped.length} unique (user, event) pair(s) after merging ` +
      `(${collected.length - deduped.length} duplicate(s) collapsed).`,
  );

  const dataSource = await AppDataSource.initialize();
  const repo = dataSource.getRepository(Interaction);

  try {
    // Re-running should replace, not accumulate.
    const removed = await repo.delete({ source: InteractionSource.IMPORTED });
    if (removed.affected) {
      console.log(`Removed ${removed.affected} previously imported row(s).`);
    }

    let buffer: Interaction[] = [];
    let imported = 0;

    for (const row of deduped) {
      buffer.push(
        repo.create({
          // Dataset entities have no local rows, so they are recorded through
          // the external reference columns. See TrainingService.persistFactors
          // for why their factors are trained but not stored.
          userId: null,
          eventId: null,
          externalUserRef: row.userRef,
          externalEventRef: row.eventRef,
          source: InteractionSource.IMPORTED,
          rating: row.rating,
          occurredAt: row.occurredAt,
        }),
      );

      if (buffer.length >= CHUNK) {
        await repo.save(buffer, { chunk: CHUNK });
        imported += buffer.length;
        buffer = [];
        process.stdout.write(`\rImported ${imported} ...`);
      }
    }

    if (buffer.length > 0) {
      await repo.save(buffer, { chunk: CHUNK });
      imported += buffer.length;
    }

    process.stdout.write('\r');
    console.log(`Imported ${imported} interaction(s).\n`);

    const distribution = await repo
      .createQueryBuilder('interaction')
      .select('interaction.rating', 'rating')
      .addSelect('COUNT(*)', 'count')
      .where('interaction.source = :source', { source: InteractionSource.IMPORTED })
      .groupBy('interaction.rating')
      .orderBy('interaction.rating', 'ASC')
      .getRawMany<{ rating: number; count: string }>();

    console.log('Rating distribution:');
    for (const row of distribution) {
      console.log(`  ${row.rating} -> ${row.count}`);
    }

    const users = new Set(deduped.map((row) => row.userRef)).size;
    const events = new Set(deduped.map((row) => row.eventRef)).size;
    const density = ((deduped.length / (users * events)) * 100).toFixed(4);
    console.log(`\nMatrix: ${users} users x ${events} events, density ${density}%`);
  } finally {
    await dataSource.destroy();
  }
}

const target = process.argv[2];
if (!target) {
  console.error('Usage: npm run import:dataset -w apps/api -- <dataset-folder-or-csv>');
  process.exit(1);
}

importDataset(target)
  .then(() => {
    console.log('\nDataset import complete. Train the model next.');
    process.exit(0);
  })
  .catch((error: unknown) => {
    console.error('Import failed:', error);
    process.exit(1);
  });