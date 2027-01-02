import { loadSources, requireNotebook, route } from '@/lib/server/api';
import { notebookMessages } from '@/lib/server/messages';
import { counted } from '@/lib/server/rate-limit';
import { preferences } from '@/lib/server/tutor';
import { openVoice } from '@/lib/server/voice';

/** Starts a voice conversation. The browser then talks to Google directly with the pass it gets. */
export const POST = route(async ({ userId, params, customPrompt }) => {
  const { id: notebookId, customPrompt: plan } = await requireNotebook(userId, params.id);
  const [files, history] = await Promise.all([
    loadSources(userId, notebookId),
    notebookMessages(userId, notebookId, 6),
  ]);
  return counted('voice', userId, () => openVoice({ files, history, customPrompt: preferences(customPrompt, plan) }));
}, { data: true });
