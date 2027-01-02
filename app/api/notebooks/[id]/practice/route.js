import { requireNotebook, route } from '@/lib/server/api';
import { practiceOf } from '@/lib/server/practice';

export const GET = route(async ({ req, userId, params }) => practiceOf(await requireNotebook(userId, params.id), req), { data: true });
