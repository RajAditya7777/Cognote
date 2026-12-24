import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireNotebook, route } from '@/lib/server/api';
import { splitIntoPassages } from '@/lib/server/passages';
import { prisma } from '@/lib/server/prisma';
import { MAX_SOURCE_LENGTH } from '@/lib/limits';

const clean = (value) => value.replaceAll('\u0000', ''); // Postgres rejects NUL characters

const body = z.object({
  filename: z.string().transform(clean).pipe(z.string().trim().min(1).max(255)),
  text: z
    .string()
    .max(MAX_SOURCE_LENGTH, 'This document is too long')
    .transform(clean)
    .refine((t) => t.trim().length > 0, 'No text was found in this document'),
});

export const POST = route(
  async ({ userId, params, body: { filename, text } }) => {
    const { id } = await requireNotebook(userId, params.id);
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
