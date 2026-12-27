// Vercel rejects request bodies over 4.5 MB. Hindi and similar scripts use 3 bytes per character.
export const MAX_SOURCE_LENGTH = 1_200_000;
export const MAX_PDF_BYTES = 30 * 1024 * 1024;
export const QUIZ_SIZES = [5, 10, 15];
// The longest voice conversation. People can start another one straight away.
export const VOICE_MINUTES = 15;
// 'required': notebooks are only kept in people's own databases. 'optional': in Cognote's, until they connect one.
export const OWN_DATABASE = 'required';
// Characters of an answer that can be selected for one doubt.
export const MAX_QUOTE = 2000;
