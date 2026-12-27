import { AsyncLocalStorage } from 'node:async_hooks';

const storage = new AsyncLocalStorage();

/** Runs `work` with the keys and database of one person. Everything it starts, streams included, stays with that person. */
export const runAs = (person, work) => storage.run(person, work);

/** { userId, keys, db, problems } of the person this request is for. Throws instead of falling back to anyone else's. */
export function person() {
  const found = storage.getStore();
  if (!found) throw new Error('This code needs a route with `data: true`');
  return found;
}

/** The database that holds this person's notebooks. Accounts and keys stay in `prisma`. */
export const db = new Proxy({}, {
  get(_, name) {
    const client = person().db;
    const value = client[name];
    return typeof value === 'function' ? value.bind(client) : value;
  },
});
