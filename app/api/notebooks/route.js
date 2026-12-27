import { route } from '@/lib/server/api';
import { db } from '@/lib/server/context';

const include = { _count: { select: { files: true } } };

export const GET = route(({ userId }) =>
  db.notebook.findMany({ where: { userId }, orderBy: { updatedAt: 'desc' }, include }),
  { data: true },
);

export const POST = route(({ userId }) =>
  db.notebook.create({ data: { userId, title: 'Untitled Notebook' }, include }),
  { data: true },
);
