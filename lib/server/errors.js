export class ApiError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

const NAMES = { groq: 'Groq key', gemini: 'Gemini key', database: 'database' };

/** Tells the person which of their keys needs attention; the page then offers to fix it. */
export function keyError(kind, problem) {
  const message = {
    missing: `Add your ${NAMES[kind]} to continue.`,
    refused: kind === 'database'
      ? 'Your database no longer lets Cognote in. Its password may have changed. Please paste a new connection string.'
      : `Your ${NAMES[kind]} has expired or was removed. Please make a new one and paste it in.`,
  }[problem];
  return new ApiError(424, message, { key: kind, problem });
}
