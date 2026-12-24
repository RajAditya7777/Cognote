import { route } from '@/lib/server/api';
import { prisma } from '@/lib/server/prisma';

const include = { _count: { select: { files: true } } };

export const GET = route(({ userId }) =>
  prisma.notebook.findMany({ where: { userId }, orderBy: { updatedAt: 'desc' }, include }),
);

export const POST = route(({ userId }) =>
  prisma.notebook.create({ data: { userId, title: 'Untitled Notebook' }, include }),
);
