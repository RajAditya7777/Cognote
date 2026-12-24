import { z } from 'zod';
import { ApiError, route } from '@/lib/server/api';
import { prisma } from '@/lib/server/prisma';

const select = { id: true, email: true, name: true, username: true, picture: true, customPrompt: true };

export const GET = route(async ({ userId }) => {
  const found = await prisma.user.findUnique({ where: { id: userId }, select: { ...select, password: true, googleId: true } });
  if (!found) throw new ApiError(401, 'Please sign in');
  const { password, googleId, ...user } = found;
  return { ...user, hasPassword: Boolean(password), usesGoogle: Boolean(googleId) };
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
