import 'reflect-metadata';
import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import { InteractionSource } from '@tedi/shared';
import { AppDataSource } from '../data-source';
import { Interaction } from '../../recommendations/entities/interaction.entity';

// After extracting the dataset from eclass, we can run it using: npm run import:dataset -w apps/api -- "path"
// or for a specific csv file: npm run import:dataset -w apps/api -- "path to file"
const CHUNK = 1000;

// Files above this size are skipped due to large size
// We can override it using IMPORT_ALLOW_LARGE=1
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

// CSV splitter with double quote support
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

// Function that locates a column by any of several accepted names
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

// File event_interest.csv
async function parseEventInterest(filePath: string): Promise<PairRating[]> {
  const { header, rows } = await readCsv(filePath);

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

// File event_attendees.csv
async function parseEventAttendees(filePath: string): Promise<PairRating[]> {
  const { header, rows } = await readCsv(filePath);

  const eventCol = findColumn(header, ['event_id', 'event', 'eventid']);
  if (eventCol === -1) {
    throw new Error(
      `Could not find the event column in event_attendees.csv. Header was: ${header.join(', ')}`,
    );
  }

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

// Function that resolves the import path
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

  // One rating per (user, event)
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
    const removed = await repo.delete({ source: InteractionSource.IMPORTED });
    if (removed.affected) {
      console.log(`Removed ${removed.affected} previously imported row(s).`);
    }

    let buffer: Interaction[] = [];
    let imported = 0;

    for (const row of deduped) {
      buffer.push(
        repo.create({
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