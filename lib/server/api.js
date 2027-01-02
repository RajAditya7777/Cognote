import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { ZodError } from 'zod';
import { SESSION_COOKIE, readSession, sessionCookie } from '@/lib/session';
import { OWN_DATABASE } from '@/lib/limits';
import { db, runAs } from './context';
import { ApiError, keyError } from './errors';
import { keysOf, lacking, markRefused, openKey } from './keys';
import { prisma } from './prisma';
import { databaseProblem, openDatabase } from './user-database';

export { ApiError };

// Postgres rejects NUL characters and broken Unicode.
const cleanText = (_, value) => (typeof value === 'string' ? value.replaceAll('\0', '').toWellFormed() : value);

/** Turns "that row is gone" database errors into something the user can act on. */
async function explain(error, userId) {
  const missing = error.code === 'P2003' || error.code === 'P2025';
  if (!missing || !userId) return error;
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { id: true } }).catch(() => ({}));
  return user ? new ApiError(404, 'This item no longer exists') : new ApiError(401, 'Please sign in');
}

/** The signed-in user with the chosen fields, or null if the session is missing or has been ended. */
export async function currentUser(select) {
  const session = readSession((await cookies()).get(SESSION_COOKIE)?.value);
  if (!session) return null;
  const user = await prisma.user.findUnique({ where: { id: session.id }, select: { ...select, id: true, sessionVersion: true } });
  return user?.sessionVersion === (session.v ?? 0) ? user : null;
}

/** Says what is wrong with the person's own database, when that is what failed. */
async function explainDatabase(error) {
  const problem = databaseProblem(error);
  if (!problem) return error;
  console.error('A personal database failed', problem, error?.errorCode ?? error?.code ?? error?.name);
  if (problem === 'refused') {
    await markRefused('database');
    return keyError('database', 'refused');
  }
  if (problem === 'full') return new ApiError(507, 'Your database is full. Delete some notebooks, or connect a bigger one.');
  return new ApiError(503, 'Could not reach your database. Please try again in a moment.');
}

async function connectDatabase(userId, person) {
  if (!person.keys.database) {
    if (OWN_DATABASE === 'required') throw keyError('database', 'missing');
    person.db = prisma;
    return;
  }
  const address = await openKey('database');
  if (!address) throw lacking('database');
  person.db = await openDatabase(address, userId).catch(async (error) => { throw await explainDatabase(error); });
}

/** Runs a handler with the keys and database of the signed-in person. */
async function withData({ id: userId, keys }, work) {
  const person = { userId, keys: keysOf(userId, keys), db: null, problems: new Set() };
  return runAs(person, async () => {
    let res;
    try {
      await connectDatabase(userId, person);
      const result = await work();
      res = result instanceof Response ? result : NextResponse.json(result);
    } catch (caught) {
      res = failure(caught.ownDatabase ? await explainDatabase(caught) : caught);
      if (!res) throw caught;
    }
    // Tells the page about a refused key even when another one could do the work.
    if (person.problems.size) res.headers.set('X-Key-Problem', [...person.problems].join(','));
    return res;
  });
}

const failure = (error) => error instanceof ApiError && error.status !== 401 && NextResponse.json({ error: error.message, ...error.details }, { status: error.status });

/** Whether a change comes from our own pages. Otherwise another website could, for example, sign a visitor in to its own account. */
function fromOurPages({ headers, url }) {
  const site = headers.get('sec-fetch-site');
  const origin = headers.get('origin'); // for older browsers
  return site ? ['same-origin', 'none'].includes(site) : !origin || origin === new URL(url).origin;
}

/**
 * Wraps a handler with login checking, body validation and consistent errors.
 * `data` gives it the person's own keys and database, and their answer style as `customPrompt`: needed for `db` and for anything that uses AI.
 */
export function route(handler, { auth = true, data = false, body: schema } = {}) {
  const answer = async (req, ctx) => {
    let user = null;
    let userId = null;
    try {
      if (req.method !== 'GET' && !fromOurPages(req)) throw new ApiError(403, 'This request came from another website');
      if (auth) {
        user = await currentUser(data && { keys: true, customPrompt: true });
        if (!user) throw new ApiError(401, 'Please sign in');
        userId = user.id;
      }
      let body;
      if (schema) {
        const text = await req.text();
        try {
          body = JSON.parse(text, cleanText);
        } catch {
          throw new ApiError(400, 'Invalid request body');
        }
        body = schema.parse(body);
      }
      const params = await ctx.params;
      if (Object.values(params ?? {}).some((value) => value.includes('\0'))) throw new ApiError(404, 'Not found');
      const run = () => handler({ req, userId, body, params, customPrompt: user?.customPrompt });
      const result = data ? await withData(user, run) : await run();
      return result instanceof Response ? result : NextResponse.json(result);
    } catch (caught) {
      const error = await explain(caught, userId);
      if (error.status === 401 && auth) {
        // Without this, the page redirects would treat the useless cookie as a login and loop.
        const res = NextResponse.json({ error: error.message }, { status: 401 });
        res.cookies.set(SESSION_COOKIE, '', { ...sessionCookie, maxAge: 0 });
        return res;
      }
      if (error instanceof ApiError) return NextResponse.json({ error: error.message, ...error.details }, { status: error.status });
      if (error instanceof ZodError) {
        return NextResponse.json({ error: error.issues[0]?.message ?? 'Invalid request' }, { status: 400 });
      }
      console.error(`${req.method} ${new URL(req.url).pathname}`, error);
      return NextResponse.json({ error: 'Something went wrong' }, { status: 500 });
    }
  };
  return async (req, ctx) => {
    const res = await answer(req, ctx);
    res.headers.set('Cache-Control', 'private, no-store'); // personal, so no cache on the way may keep it
    return res;
  };
}

// "Not found" rather than "forbidden", so IDs belonging to other users are not confirmed.
export async function requireNotebook(userId, id) {
  const notebook = await db.notebook.findFirst({ where: { id, userId } });
  if (!notebook) throw new ApiError(404, 'Notebook not found');
  return notebook;
}

export async function requireFile(userId, id) {
  const file = await db.file.findFirst({ where: { id, userId }, select: { id: true } });
  if (!file) throw new ApiError(404, 'Source not found');
  return file;
}

/** Loads the chosen sources of a notebook, or all of them when none are chosen. */
export async function loadSources(userId, notebookId, fileIds = []) {
  const ids = [...new Set(fileIds)];
  const files = await db.file.findMany({
    where: { userId, notebookId, ...(ids.length && { id: { in: ids } }) },
    orderBy: { createdAt: 'desc' },
    select: { id: true, filename: true },
  });
  if (ids.length && files.length !== ids.length) throw new ApiError(404, 'Source not found');
  return files;
}
