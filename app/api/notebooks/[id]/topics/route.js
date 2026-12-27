import { z } from 'zod';
import { loadSources, requireNotebook, route } from '@/lib/server/api';
import { suggestTopics } from '@/lib/server/topics';

export const maxDuration = 60;

const body = z.object({ fileIds: z.array(z.string()).max(50).default([]) });

/** Topics from the PDFs that the student can explain. */
export const POST = route(async ({ userId, params, body: { fileIds } }) => {
  const { id: notebookId } = await requireNotebook(userId, params.id);
  const files = await loadSources(userId, notebookId, fileIds);
  if (!files.length) return { topics: [] };
  return suggestTopics({ userId, notebookId, files });
}, { body, data: true });
