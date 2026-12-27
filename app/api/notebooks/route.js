import { route } from '@/lib/server/api';
import { db } from '@/lib/server/context';

const include = { _count: { select: { files: true } } };

export const GET = route(({ userId }) =>
  db.notebook.findMany({ where: { userId }, orderBy: { updatedAt: 'desc' }, include }),
  { data: true },
);

/** "Untitled 1", then "Untitled 2" and so on, so that new notebooks can be told apart. */
async function nextTitle(userId) {
  const untitled = await db.notebook.findMany({ where: { userId, title: { startsWith: 'Untitled ' } }, select: { title: true } });
  const numbers = untitled.map(({ title }) => Number(title.match(/^Untitled (\d{1,6})$/)?.[1] ?? 0));
  return `Untitled ${Math.max(0, ...numbers) + 1}`;
}

export const POST = route(
  async ({ userId }) => db.notebook.create({ data: { userId, title: await nextTitle(userId) }, include }),
  { data: true },
);
