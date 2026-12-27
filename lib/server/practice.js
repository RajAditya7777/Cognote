import { z } from 'zod';
import { daysBetween } from '@/lib/practice';
import { ApiError } from './errors';

/** The student's own date, "2027-03-14". Only they know their time zone, so it is checked against ours. */
export const today = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((day) => Math.abs(Date.now() - Date.parse(day) - 43_200_000) < 2.2 * 86_400_000, 'The date on this device looks wrong');

/** The moment the student's day began, from the `since` in the address. */
export function dayStart(req) {
  const since = new Date(new URL(req.url).searchParams.get('since') ?? NaN);
  if (!(Math.abs(Date.now() - since) < 2 * 86_400_000)) throw new ApiError(400, 'The date on this device looks wrong');
  return since;
}

export const examDay = z.string().refine((day) => /^\d{4}-\d{2}-\d{2}$/.test(day) && !Number.isNaN(Date.parse(day)), 'Choose the day of your exam');
export const isPast = (exam, day) => daysBetween(day, exam) < 0;
