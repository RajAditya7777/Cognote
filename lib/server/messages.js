import { prisma } from './prisma';

/** The latest messages of a notebook, oldest first. */
export async function notebookMessages(userId, notebookId, take) {
  const messages = await prisma.message.findMany({
    where: { userId, notebookId },
    orderBy: { createdAt: 'desc' },
    take,
    select: { id: true, role: true, content: true, citations: true, createdAt: true },
  });
  return messages.reverse();
}
