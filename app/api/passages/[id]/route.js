import { ApiError, route } from '@/lib/server/api';
import { db } from '@/lib/server/context';

/** A cited passage with the rest of its page around it. */
export const GET = route(async ({ userId, params }) => {
  const chunk = await db.chunk.findFirst({
    where: { id: params.id, file: { userId } },
    include: { file: { select: { filename: true, extractedText: true } } },
  });
  if (!chunk) throw new ApiError(404, 'This source is no longer in the notebook');
  const pages = chunk.file.extractedText.split('\f');
  const text = pages[chunk.page - 1];
  const end = chunk.start + chunk.content.length;
  return {
    filename: chunk.file.filename,
    page: chunk.page,
    pageCount: pages.length,
    before: text.slice(0, chunk.start),
    passage: chunk.content,
    after: text.slice(end),
  };
}, { data: true });
