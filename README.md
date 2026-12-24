# Cognote

An AI notebook for studying. Add your own PDFs, ask questions about them, and turn them into summaries, flashcards and quizzes.

One Next.js app: pages in `app/`, API in `app/api/`, server-only code in `lib/server/`. Data lives in Postgres (Neon) through Prisma, and AI runs on Groq.

## Run locally

1. Copy `.env.example` to `.env` and fill it in.
2. `npm install`
3. `npx prisma db push` for a **new, empty** database (see below for an existing one)
4. `npm run dev`, then open http://localhost:3000

## Upgrading the original Cognote database

`prisma/upgrades/phase-1.sql` takes the schema of the old Express backend to the current one. It only adds to the schema, so existing data stays. Try it on a Neon branch first, and compare the result with:

    npx prisma migrate diff --from-url "$DIRECT_URL" --to-schema-datamodel prisma/schema.prisma --script

An empty result means the database matches. Do not use `prisma db push` on a database with real data.

## Good to know

- PDF text is extracted in the browser. The PDF itself is not uploaded or stored. Scanned PDFs are not supported yet.
- Until passage search is added, the AI only sees the beginning of long sources.
