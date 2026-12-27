import { z } from 'zod';
import { ApiError, loadSources, requireNotebook, route } from '@/lib/server/api';
import { prepareExplanation, presentExplanation } from '@/lib/server/explain';
import { aiStep } from '@/lib/server/rate-limit';

export const maxDuration = 120;

const body = z.object({
  fileIds: z.array(z.string()).max(50).default([]),
  topic: z.string().trim().max(200, 'Keep the topic short').default(''),
});

export const POST = route(async ({ userId, params, body: { fileIds, topic } }) => {
  const { id: notebookId } = await requireNotebook(userId, params.id);
  const files = await loadSources(userId, notebookId, fileIds);
  if (!files.length) throw new ApiError(400, 'Add a source first');
  return aiStep(userId, async () => presentExplanation(await prepareExplanation({ notebookId, files, topic })));
}, { body, data: true });
