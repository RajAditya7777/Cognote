import { ApiError, route } from '@/lib/server/api';
import { limitAiUse } from '@/lib/server/rate-limit';
import { transcribe } from '@/lib/server/transcribe';

export const maxDuration = 60;

const LARGEST = 4 * 1024 * 1024; // bytes; Vercel rejects larger ones

/** Writes down a recording. The recording itself is not kept. */
export const POST = route(async ({ req, userId }) => {
  const type = req.headers.get('content-type') ?? '';
  if (!type.startsWith('audio/')) throw new ApiError(400, 'This is not a recording');
  if (Number(req.headers.get('content-length')) > LARGEST) throw new ApiError(413, 'This recording is too long');
  const audio = await req.arrayBuffer();
  if (audio.byteLength > LARGEST) throw new ApiError(413, 'This recording is too long');
  if (audio.byteLength < 1000) throw new ApiError(400, 'Nothing was recorded. Please try again.');
  await limitAiUse(userId);
  return { text: await transcribe(audio, type) };
}, { data: true });
