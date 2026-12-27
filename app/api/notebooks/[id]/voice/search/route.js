import { z } from 'zod';
import { loadSources, requireNotebook, route } from '@/lib/server/api';
import { fitPassages, samplePassages, searchPassages } from '@/lib/server/passages';

const VOICE_TOKENS = 1500; // less than in the chat, so the spoken answer starts quickly

const body = z.object({
  query: z.string().trim().min(1).max(500),
  fileIds: z.array(z.string()).max(50).default([]),
});

/** Passages for a spoken question. */
export const POST = route(
  async ({ userId, params, body: { query, fileIds } }) => {
    const { id: notebookId } = await requireNotebook(userId, params.id);
    const ids = (await loadSources(userId, notebookId, fileIds)).map((f) => f.id);
    const found = await searchPassages(ids, query, 6);
    const passages = found.length ? found : await samplePassages(ids, 4);
    return {
      matched: found.length > 0,
      passages: fitPassages(passages, VOICE_TOKENS).map((p) => ({
        chunkId: p.id, fileId: p.fileId, filename: p.filename, page: p.page, content: p.content.trim(),
      })),
    };
  },
  { body, data: true },
);
