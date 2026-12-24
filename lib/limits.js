// Vercel rejects request bodies over 4.5 MB. Hindi and similar scripts use 3 bytes per character.
export const MAX_SOURCE_LENGTH = 1_200_000;
export const MAX_PDF_BYTES = 30 * 1024 * 1024;
export const QUIZ_SIZES = [5, 10, 15];
