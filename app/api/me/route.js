import bcrypt from 'bcryptjs';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { ApiError, route } from '@/lib/server/api';
import { keysOf, statesOf } from '@/lib/server/keys';
import { prisma } from '@/lib/server/prisma';
import { rateLimit } from '@/lib/server/rate-limit';
import { databaseProblem, openDatabase } from '@/lib/server/user-database';
import { SESSION_COOKIE, sessionCookie } from '@/lib/session';

const select = { id: true, email: true, name: true, username: true, picture: true, customPrompt: true };

/** The account, and whether each key is there and works. Never the keys themselves. */
export const GET = route(async ({ userId }) => {
  const found = await prisma.user.findUnique({ where: { id: userId }, select: { ...select, password: true, googleId: true, keys: { select: { kind: true, hint: true, works: true } } } });
  if (!found) throw new ApiError(401, 'Please sign in');
  const { password, googleId, keys, ...user } = found;
  return { ...user, keys: statesOf(keys), hasPassword: Boolean(password), usesGoogle: Boolean(googleId) };
});

const body = z.object({
  name: z.string().trim().max(80).optional(),
  // Empty means "no username"; stored as null because usernames are unique.
  username: z.string().trim().max(40).transform((v) => v || null).optional(),
  customPrompt: z.string().trim().max(2000, 'Keep the custom prompt under 2,000 characters').optional(),
});

export const PATCH = route(
  ({ userId, body: data }) =>
    prisma.user.update({ where: { id: userId }, data, select }).catch((error) => {
      if (error.code === 'P2002') throw new ApiError(400, 'Username is already taken');
      throw error;
    }),
  { body },
);

/** Deletes what the person keeps in their own database. Does nothing when there is none, or when it no longer lets us in. */
async function emptyDatabase(userId, keys) {
  const { database } = keysOf(userId, keys);
  if (!database?.works) return;
  try {
    const own = await openDatabase(database.open(), userId);
    await own.user.deleteMany({ where: { id: userId } }); // takes the notebooks and everything in them along
  } catch (error) {
    if (databaseProblem(error) === 'refused') return;
    console.error('Emptying a database failed', error?.errorCode ?? error?.code ?? error?.name);
    throw new ApiError(503, 'Could not reach your Neon database, so nothing was deleted. Try again, or remove the database under “Your keys” first to leave its content there.');
  }
}

/** Deletes the account for good. A stolen session is not enough: it takes the password, or the email for people who use Google. */
export const DELETE = route(
  async ({ userId, body: { proof } }) => {
    await rateLimit(`password:${userId}`, 10, 900);
    const user = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { email: true, password: true, keys: true } });
    const sure = user.password ? await bcrypt.compare(proof, user.password) : proof.trim().toLowerCase() === user.email.toLowerCase();
    if (!sure) throw new ApiError(400, user.password ? 'This password is incorrect' : 'This is not the email of your account');
    await emptyDatabase(userId, user.keys);
    const models = { where: { model: { startsWith: `${userId}:` } } };
    await prisma.$transaction([
      prisma.todo.deleteMany({ where: { userId } }),
      prisma.modelUsage.deleteMany(models),
      prisma.modelCooldown.deleteMany(models),
      prisma.rateLimit.deleteMany({ where: { key: { endsWith: `:${userId}` } } }),
      prisma.user.delete({ where: { id: userId } }), // the keys and everything else go with it
    ]);
    const res = NextResponse.json({ ok: true });
    res.cookies.set(SESSION_COOKIE, '', { ...sessionCookie, maxAge: 0 });
    return res;
  },
  { body: z.object({ proof: z.string().min(1).max(1000) }) },
);
