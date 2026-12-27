import { prisma } from './prisma';

const BATCH = 200;

// Empty JSON columns come back as null, which Prisma does not take back.
const withoutNulls = (row) => Object.fromEntries(Object.entries(row).filter(([, value]) => value !== null));

async function copy(table, rows, target, key = 'id') {
  for (let i = 0; i < rows.length; i += BATCH) {
    await target[table].createMany({ data: rows.slice(i, i + BATCH).map(withoutNulls), skipDuplicates: true });
  }
  const there = await target[table].count({ where: { [key]: { in: rows.map((row) => row[key]) } } });
  if (there !== rows.length) throw new Error(`Only ${there} of ${rows.length} ${table} rows were copied`);
}

/**
 * Moves everything a person made from Cognote's database to their own. The originals are deleted only
 * after every row has been counted in the new place, so stopping halfway loses nothing and can be repeated.
 */
export async function moveNotebooks(userId, target) {
  const mine = { where: { userId } };
  const [notebooks, files, notes, messages] = await Promise.all([
    prisma.notebook.findMany(mine),
    prisma.file.findMany({ ...mine, select: { id: true } }),
    prisma.note.findMany(mine),
    prisma.message.findMany(mine),
  ]);
  const ids = (rows) => ({ where: { id: { in: rows.map((row) => row.id) } } });

  await copy('notebook', notebooks, target);
  // One at a time, because the text of a source can be long.
  for (const { id } of files) {
    await copy('file', [await prisma.file.findUniqueOrThrow({ where: { id } })], target);
    for (const table of ['chunk', 'material', 'summary', 'flashcard', 'quiz']) {
      await copy(table, await prisma[table].findMany({ where: { fileId: id } }), target);
    }
  }
  // After the files, which the revision cards refer to.
  const inside = { where: { notebookId: { in: notebooks.map((n) => n.id) } } };
  for (const table of notebooks.length ? ['mock', 'review', 'explanation', 'doubt', 'studyPlan'] : []) {
    await copy(table, await prisma[table].findMany(inside), target, table === 'studyPlan' ? 'notebookId' : 'id');
  }
  await copy('note', notes, target);
  await copy('message', messages, target);

  await prisma.$transaction([
    prisma.message.deleteMany(ids(messages)),
    prisma.note.deleteMany(ids(notes)),
    prisma.file.deleteMany(ids(files)),
    prisma.notebook.deleteMany(ids(notebooks)),
  ]);
  return notebooks.length;
}
