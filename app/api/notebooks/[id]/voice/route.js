import { loadSources, requireNotebook, route } from '@/lib/server/api';
import { notebookMessages } from '@/lib/server/messages';
import { prisma } from '@/lib/server/prisma';
import { limitVoice, refundVoice } from '@/lib/server/rate-limit';
import { preferences } from '@/lib/server/tutor';
import { openVoice } from '@/lib/server/voice';

/** Starts a voice conversation. The browser then talks to Google directly with the pass it gets. */
export const POST = route(async ({ userId, params }) => {
  const { id: notebookId, customPrompt: plan } = await requireNotebook(userId, params.id);
  const [files, history, user] = await Promise.all([
    loadSources(userId, notebookId),
    notebookMessages(userId, notebookId, 6),
    prisma.user.findUnique({ where: { id: userId }, select: { customPrompt: true } }),
  ]);
  await limitVoice(userId);
  return openVoice({ files, history, customPrompt: preferences(user?.customPrompt, plan) }).catch(async (error) => {
    await refundVoice(userId);
    throw error;
  });
}, { data: true });
