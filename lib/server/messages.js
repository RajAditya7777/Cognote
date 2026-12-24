import { prisma } from './prisma';

/** The latest messages of a notebook, oldest first. */
export async function notebookMessages(userId, notebookId, take) {
  const messages = await prisma.message.findMany({
    // Messages from before the refurbish are linked to a file, not to a notebook.
    where: { userId, OR: [{ notebookId }, { notebookId: null, file: { notebookId } }] },
    orderBy: { createdAt: 'desc' },
    take,
    select: { id: true, role: true, content: true, createdAt: true },
  });
  return messages.reverse();
}
