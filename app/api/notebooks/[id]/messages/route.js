import { requireNotebook, route } from '@/lib/server/api';
import { notebookMessages } from '@/lib/server/messages';

export const GET = route(async ({ userId, params }) => {
  const { id } = await requireNotebook(userId, params.id);
  return notebookMessages(userId, id, 200);
}, { data: true });
