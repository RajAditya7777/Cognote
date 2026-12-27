import { z } from 'zod';
import { ApiError, route } from '@/lib/server/api';
import { db } from '@/lib/server/context';
import { NOTE_FIELDS, noteText } from '@/lib/server/notes';

async function requireNote(userId, id) {
  const note = await db.note.findFirst({ where: { id, userId }, select: { id: true, messageId: true } });
  if (!note) throw new ApiError(404, 'Note not found');
  return note;
}

export const PATCH = route(
  async ({ userId, params, body: data }) => {
    const { id, messageId } = await requireNote(userId, params.id);
    if (messageId) throw new ApiError(400, 'Saved answers cannot be edited');
    return db.note.update({ where: { id }, data, select: NOTE_FIELDS });
  },
  { body: z.object({ content: noteText }), data: true },
);

export const DELETE = route(async ({ userId, params }) => {
  const { id } = await requireNote(userId, params.id);
  await db.note.delete({ where: { id } });
  return { ok: true };
}, { data: true });
