import { z } from 'zod';

export const NOTE_FIELDS = { id: true, title: true, content: true, citations: true, messageId: true, createdAt: true };
export const noteText = z.string().trim().min(1, 'Write something first').max(10_000, 'Keep notes under 10,000 characters');
