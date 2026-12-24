import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { ZodError } from 'zod';
import { SESSION_COOKIE, readSession, sessionCookie } from '@/lib/session';
import { prisma } from './prisma';

export class ApiError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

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

/** Wraps a handler with login checking, body validation and consistent errors. */
export function route(handler, { auth = true, body: schema } = {}) {
  return async (req, ctx) => {
    let userId = null;
    try {
      if (auth) {
        userId = (await currentUser())?.id ?? null;
        if (!userId) throw new ApiError(401, 'Please sign in');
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
      const result = await handler({ req, userId, body, params });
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
}

// "Not found" rather than "forbidden", so IDs belonging to other users are not confirmed.
export async function requireNotebook(userId, id) {
  const notebook = await prisma.notebook.findFirst({ where: { id, userId } });
  if (!notebook) throw new ApiError(404, 'Notebook not found');
  return notebook;
}

export async function requireFile(userId, id) {
  const file = await prisma.file.findFirst({ where: { id, userId }, select: { id: true } });
  if (!file) throw new ApiError(404, 'Source not found');
  return file;
}

/** Loads the chosen sources of a notebook, or all of them when none are chosen. */
export async function loadSources(userId, notebookId, fileIds = []) {
  const ids = [...new Set(fileIds)];
  const files = await prisma.file.findMany({
    where: { userId, notebookId, ...(ids.length && { id: { in: ids } }) },
    orderBy: { createdAt: 'desc' },
    select: { id: true },
  });
  if (ids.length && files.length !== ids.length) throw new ApiError(404, 'Source not found');
  return files;
}
