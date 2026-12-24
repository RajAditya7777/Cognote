import { NextResponse } from 'next/server';
import { z } from 'zod';
import { ApiError, requireNotebook, route } from '@/lib/server/api';
import { splitIntoPassages } from '@/lib/server/passages';
import { prisma } from '@/lib/server/prisma';
import { rateLimit } from '@/lib/server/rate-limit';
import { MAX_SOURCE_LENGTH } from '@/lib/limits';

const MAX_SOURCES = 50; // per notebook

const body = z.object({
  filename: z.string().trim().min(1, 'The file needs a name').max(255, 'The file name is too long'),
  text: z
    .string()
    .max(MAX_SOURCE_LENGTH, 'This document is too long')
    .refine((t) => t.trim().length > 0, 'No text was found in this document'),
});

export const POST = route(
  async ({ userId, params, body: { filename, text } }) => {
    const { id } = await requireNotebook(userId, params.id);
    if ((await prisma.file.count({ where: { notebookId: id } })) >= MAX_SOURCES) {
      throw new ApiError(400, `A notebook can hold up to ${MAX_SOURCES} sources`);
    }
    await rateLimit(`upload:${userId}`, 100, 86400, 'You have added many sources today. Please come back tomorrow.');
    const [file] = await prisma.$transaction([
      prisma.file.create({
        data: {
          filename,
          extractedText: text,
          userId,
          notebookId: id,
          chunks: { createMany: { data: splitIntoPassages(text) } },
        },
        select: { id: true, filename: true, createdAt: true },
      }),
      prisma.notebook.update({ where: { id }, data: { updatedAt: new Date() } }),
    ]);
    return NextResponse.json(file, { status: 201 });
  },
  { body },
);
