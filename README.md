# Cognote

An AI notebook for studying. Add your own PDFs, ask questions about them, and turn them into summaries, flashcards and quizzes.

One Next.js app: pages in `app/`, API in `app/api/`, server-only code in `lib/server/`. Data lives in Postgres (Neon) through Prisma, and AI runs on Groq with Google Gemini as a backup.

## Run locally

1. Copy `.env.example` to `.env` and fill it in.
2. `npm install`
3. `npx prisma migrate deploy` to create the tables
4. `npm run dev`, then open http://localhost:3000

## How the AI part works

- **Passages** (`lib/server/passages.js`): each source is split into passages with page numbers. A question is sent with only the best matching ones, which keeps requests small and makes citations possible.
- **Model switching** (`lib/server/models.js`): requests go to the first available model: `gpt-oss-120b`, `qwen3.8-27b`, `gemini-3.5-flash-lite`, then `gpt-oss-20b`. One that hits its limit is skipped until it is free again. Without a `GEMINI_API_KEY`, Gemini is left out.
- **Before a public launch**: on Gemini's free plan, Google may use the content to improve its products, and its terms rule out apps aimed at under-18s and users in the EEA, UK and Switzerland. Use a paid plan or leave the key empty in those cases.
- **Fair use**: each person can make 50 AI requests a day, because Groq's free limits are shared by everyone.

## Good to know

- PDF text is extracted in the browser. The PDF itself is not uploaded or stored. Scanned PDFs are not supported yet.
- Summaries, flashcards and quizzes of long sources are made from extracts spread across the whole text.
