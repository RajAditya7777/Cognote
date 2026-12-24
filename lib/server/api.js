import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { ZodError } from 'zod';
import { SESSION_COOKIE, readSession } from '@/lib/session';
import { prisma } from './prisma';

export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

/** Wraps a handler with login checking, body validation and consistent errors. */
export function route(handler, { auth = true, body: schema } = {}) {
  return async (req, ctx) => {
    try {
      let userId = null;
      if (auth) {
        userId = readSession((await cookies()).get(SESSION_COOKIE)?.value)?.id ?? null;
        if (!userId) throw new ApiError(401, 'Please sign in');
      }
      let body;
      if (schema) {
        const json = await req.json().catch(() => {
          throw new ApiError(400, 'Invalid request body');
        });
        body = schema.parse(json);
      }
      const result = await handler({ req, userId, body, params: await ctx.params });
      return result instanceof Response ? result : NextResponse.json(result);
    } catch (error) {
      if (error instanceof ApiError) return NextResponse.json({ error: error.message }, { status: error.status });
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
    select: { id: true, filename: true, extractedText: true },
  });
  if (ids.length && files.length !== ids.length) throw new ApiError(404, 'Source not found');
  return files;
}
