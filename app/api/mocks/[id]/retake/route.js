import { route } from '@/lib/server/api';
import { present, requireMock, retake } from '@/lib/server/mock';

/** Gives the same paper again, with its own answers and marks. The first try stays as it is. */
export const POST = route(async ({ userId, params }) => present(await retake(await requireMock(userId, params.id))), { data: true });
