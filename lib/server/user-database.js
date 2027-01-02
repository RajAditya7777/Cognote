import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { PrismaClient } from '@prisma/client';
import { ApiError } from './errors';

const SCHEMA = 'cognote'; // keeps our tables apart from anything else in the person's database
const MIGRATIONS = path.join(process.cwd(), 'prisma/migrations');
const LOCK = 7_274_001;

const MAX_OPEN = 12;
const IDLE_MS = 5 * 60_000;

/**
 * Reads a pasted connection string and builds a clean one from its parts.
 * Only Neon is allowed: our server connects to this address, so an open choice would let people
 * reach private machines through it. Every option they pasted is dropped for the same reason.
 */
export function readConnection(pasted) {
  const text = pasted.trim().replace(/^psql\s+/, '').replace(/^['"]|['"]$/g, '');
  const advice = 'This does not look like a Neon connection string. It starts with postgresql://';
  let url;
  try {
    url = new URL(text);
  } catch {
    throw new ApiError(400, advice);
  }
  if (!['postgres:', 'postgresql:'].includes(url.protocol) || !url.username) throw new ApiError(400, advice);
  if (!/^ep-[a-z0-9-]+(\.[a-z0-9-]+)+\.neon\.tech$/.test(url.hostname) || (url.port && url.port !== '5432')) {
    throw new ApiError(400, 'Only Neon databases work here. The address ends with neon.tech');
  }
  if (!url.password || /^\*+$/.test(decodeURIComponent(url.password))) throw new ApiError(400, 'The password is hidden in this text. Press “Show password” in Neon, then copy again.');
  const name = url.pathname.slice(1);
  if (!/^[\w%.-]{1,190}$/.test(name)) throw new ApiError(400, 'The database name is missing at the end of the address');

  const clean = new URL(`postgresql://${url.hostname.replace('-pooler.', '.')}/${name}`);
  clean.username = url.username;
  clean.password = url.password;
  // `schema` is for Prisma's own queries. Neon ignores it for raw SQL, which needs the search path.
  clean.search = new URLSearchParams({ schema: SCHEMA, options: `-c search_path=${SCHEMA}`, sslmode: 'require', sslaccept: 'strict', connection_limit: '3', connect_timeout: '15', pool_timeout: '15', socket_timeout: '60' });
  return { address: clean.href, hint: `${url.hostname.split('.')[0].replace(/-pooler$/, '')} / ${decodeURIComponent(name)}` };
}

/** Whether everything is set up already, in one question, because every new server asks this first. */
async function isPrepared(client, userId, parts) {
  const [found] = await client.$queryRaw`SELECT (SELECT count(*) FROM "AppliedMigration")::int AS "parts", EXISTS (SELECT 1 FROM "User" WHERE "id" = ${userId}) AS "known"`.catch((error) => {
    if (error.meta?.code === '42P01') return []; // a new database without our tables
    throw error;
  });
  return Boolean(found?.known) && found.parts >= parts;
}

/** Runs the parts of our schema that this database does not have yet, and adds the owner that the tables refer to. */
async function prepare(client, userId) {
  const folders = (await readdir(MIGRATIONS, { withFileTypes: true })).filter((f) => f.isDirectory()).map((f) => f.name).sort();
  if (await isPrepared(client, userId, folders.length)) return;
  await client.$transaction(async (tx) => {
    // Two requests may arrive at a new database at once.
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(${LOCK}::bigint)::text`;
    await tx.$executeRawUnsafe(`CREATE SCHEMA IF NOT EXISTS "${SCHEMA}"`);
    await tx.$executeRawUnsafe(`SET LOCAL search_path TO "${SCHEMA}"`); // never set up tables anywhere else
    await tx.$executeRawUnsafe(`CREATE TABLE IF NOT EXISTS "${SCHEMA}"."AppliedMigration" ("name" TEXT PRIMARY KEY, "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP)`);
    const applied = new Set((await tx.$queryRaw`SELECT "name" FROM "AppliedMigration"`).map((row) => row.name));
    for (const name of folders) {
      if (applied.has(name)) continue;
      const sql = await readFile(path.join(MIGRATIONS, name, 'migration.sql'), 'utf8');
      for (const statement of sql.split(/;\s*$/m)) {
        if (statement.replace(/^\s*--.*$/gm, '').trim()) await tx.$executeRawUnsafe(statement);
      }
      await tx.$executeRaw`INSERT INTO "AppliedMigration" ("name") VALUES (${name})`;
    }
    // Only the id: the email and password stay with Cognote.
    await tx.$executeRaw`INSERT INTO "User" ("id", "email", "updatedAt") VALUES (${userId}, ${userId}, now()) ON CONFLICT DO NOTHING`;
  }, { timeout: 45_000, maxWait: 20_000 });
}

/** Turns a database failure into what is wrong with it, or null when the database is not to blame. */
export function databaseProblem(error) {
  const code = error?.errorCode ?? error?.code;
  const text = String(error?.message ?? '');
  if (['P1000', 'P1003', 'P1010'].includes(code) || /password authentication failed|endpoint (could not be|not) found|(role|database) "[^"]*" does not exist/i.test(text)) return 'refused';
  if (/project size limit|could not extend file|53100/i.test(text)) return 'full';
  if (['P1001', 'P1002', 'P1008', 'P1017', 'P2024'].includes(code) || error?.name === 'PrismaClientInitializationError' || /quota|too many connections/i.test(text)) return 'unreachable';
  return null;
}

const open = new Map(); // address and person -> { client, ready, timer }

function close(id) {
  const entry = open.get(id);
  if (!entry) return;
  open.delete(id);
  clearTimeout(entry.timer);
  entry.client.$disconnect().catch(() => {});
}

/** A connection to someone's own database, ready to use. Kept for a few minutes, because opening one takes a moment. */
export async function openDatabase(address, userId) {
  const id = `${userId} ${address}`;
  let entry = open.get(id);
  if (!entry) {
    const plain = new PrismaClient({ datasourceUrl: address, log: [] });
    // Marks its errors, so that a problem here is never mistaken for one with Cognote's own database.
    const client = plain.$extends({
      query: {
        async $allOperations({ args, query }) {
          try {
            return await query(args);
          } catch (error) {
            error.ownDatabase = true;
            throw error;
          }
        },
      },
    });
    entry = { client, ready: prepare(plain, userId) };
    open.set(id, entry);
    if (open.size > MAX_OPEN) close(open.keys().next().value);
  } else {
    // The least recently used one comes first.
    open.delete(id);
    open.set(id, entry);
  }
  clearTimeout(entry.timer);
  entry.timer = setTimeout(() => close(id), IDLE_MS);
  entry.timer.unref?.();
  try {
    await entry.ready;
  } catch (error) {
    if (open.get(id) === entry) close(id);
    throw error;
  }
  return entry.client;
}
