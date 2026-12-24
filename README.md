# Cognote

An AI notebook for studying. Add your own PDFs, ask questions about them, and turn them into summaries, flashcards and quizzes.

One Next.js app: pages in `app/`, API in `app/api/`, server-only code in `lib/server/`. Data lives in Postgres (Neon) through Prisma, and AI runs on Groq.

## Run locally

1. Copy `.env.example` to `.env` and fill it in.
2. `npm install`
3. `npx prisma migrate deploy` to create the tables
4. `npm run dev`, then open http://localhost:3000

## How the AI part works

- **Passages** (`lib/server/passages.js`): each source is split into passages with page numbers. A question is sent with only the best matching ones, which keeps requests small and makes citations possible.
- **Model switching** (`lib/server/groq.js`): requests go to the first available of three Groq models. One that hits its limit is skipped until Groq says it is free again.
- **Fair use**: each person can make 50 AI requests a day, because Groq's free limits are shared by everyone.

## Good to know

- PDF text is extracted in the browser. The PDF itself is not uploaded or stored. Scanned PDFs are not supported yet.
- Summaries, flashcards and quizzes of long sources are made from extracts spread across the whole text.
