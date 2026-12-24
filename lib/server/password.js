import bcrypt from 'bcryptjs';
import { z } from 'zod';

export const newPassword = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  // bcrypt ignores everything after 72 bytes
  .refine((p) => Buffer.byteLength(p) <= 72, 'Password is too long');

export const hashPassword = (password) => bcrypt.hash(password, 10);
