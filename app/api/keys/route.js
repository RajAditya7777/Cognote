import { z } from 'zod';
import { ApiError, route } from '@/lib/server/api';
import { KINDS, checkAiKey, keyStates, ownerOf } from '@/lib/server/keys';
import { MODELS } from '@/lib/server/models';
import { moveNotebooks } from '@/lib/server/move';
import { prisma } from '@/lib/server/prisma';
import { rateLimit } from '@/lib/server/rate-limit';
import { forgetUse } from '@/lib/server/usage';
import { databaseProblem, openDatabase, readConnection } from '@/lib/server/user-database';
import { seal } from '@/lib/server/vault';

export const maxDuration = 300; // moving many notebooks takes a while

const kind = z.enum(KINDS);

/** Whether each key is there and works. Never the keys themselves. */
export const GET = route(({ userId }) => keyStates(userId));

async function connect(userId, pasted) {
  const { address, hint } = readConnection(pasted);
  let client;
  try {
    client = await openDatabase(address, userId);
  } catch (error) {
    const problem = databaseProblem(error);
    console.error('Could not connect a database', error?.errorCode ?? error?.code ?? error?.name, error?.meta?.code ?? '');
    throw new ApiError(400, {
      refused: 'Neon did not accept this. Copy the connection string again, with its password.',
      full: 'This database is full. Please use another one.',
      unreachable: 'Could not reach this database. Check the address and try again.',
    }[problem] ?? 'Your address is fine, but Cognote could not set up this database. Please try again later.');
  }
  return { address, hint, client };
}

/** Checks a key with its provider, then keeps it encrypted. */
export const PUT = route(
  async ({ userId, body: { kind: which, value } }) => {
    // Also keeps this from being used to try out stolen keys.
    await rateLimit(`keys:${userId}`, 30, 3600, 'You have tried many keys. Please try again in an hour.');
    let secret = value;
    let hint;
    let client;
    if (which === 'database') ({ address: secret, hint, client } = await connect(userId, value));
    else {
      await checkAiKey(which, value);
      hint = `•••• ${value.slice(-4)}`;
    }
    // Moved before the switch: if it fails, the notebooks are still where they were.
    if (client) {
      await moveNotebooks(userId, client).catch((error) => {
        console.error('Moving notebooks failed', error?.code ?? error?.name);
        throw new ApiError(502, 'Your notebooks could not be moved to this database. Nothing was lost. Please try again.');
      });
    }
    const data = { secret: seal(secret, ownerOf(userId, which)), hint, works: true };
    await prisma.userKey.upsert({
      where: { userId_kind: { userId, kind: which } },
      update: data,
      create: { userId, kind: which, ...data },
    });
    if (which !== 'database') await forgetUse(userId, MODELS.filter((m) => m.provider === which));
    return keyStates(userId);
  },
  { body: z.object({ kind, value: z.string().trim().min(1, 'Paste the key first').max(2000, 'This is too long to be a key') }) },
);

/** Forgets a key. What is in the person's database stays there. */
export const DELETE = route(
  async ({ userId, body: { kind: which } }) => {
    await prisma.userKey.deleteMany({ where: { userId, kind: which } });
    return keyStates(userId);
  },
  { body: z.object({ kind }) },
);
