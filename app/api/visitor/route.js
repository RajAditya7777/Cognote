import { currentUser, route } from '@/lib/server/api';

/** Who is looking at the landing page, or null. That page is the same for everyone, so it asks afterwards. */
export const GET = route(async () => {
  const user = await currentUser({ name: true, email: true, picture: true });
  return user && { name: user.name, email: user.email, picture: user.picture };
}, { auth: false });
