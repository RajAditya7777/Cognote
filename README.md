<div align="center">

<img src="app/icon.svg" width="72" alt="">

# Cognote

Your notes, taught back to you.

[Open Cognote](https://cognote-omega.vercel.app) &nbsp;·&nbsp; [What it does](#what-it-does) &nbsp;·&nbsp; [Get your keys](#get-your-keys) &nbsp;·&nbsp; [Run it yourself](#run-it-yourself)

</div>

<br>

You have a PDF, an exam and not enough time. Give Cognote the PDF and say "teach me this". It goes through your notes one topic at a time, asks if you got it, and waits for you to say "next".

## What it does

**It teaches.** Ask for a chapter and you get a proper lesson with examples, diagrams and formulas. Ask it to test you and it will mark your answers. Tell it "exam on Monday, skip chapter 2, explain in Hinglish" and it remembers.

**It shows where things came from.** Answers based on your notes carry small numbers. Click one to read the exact passage and its page.

**It talks.** Switch to voice and ask out loud. While it explains, it draws the diagram on a whiteboard, piece by piece. You can pause it, or just interrupt.

**It helps you revise.** From any PDF, you can make:

| | |
|---|---|
| **Mind map** | See how the topics connect |
| **Flashcards** | Ten cards to test your memory |
| **Quiz** | 5, 10 or 15 questions on the parts that matter |
| **Summary** | The main ideas on one page |
| **Exam sheet** | Definitions, formulas, easy mix-ups and likely questions, ready to print |

Save any answer you like to your notes, or write your own.

**And there's Cogi.** A small pet that lives on the chat box. It walks around, reads, naps, and tells you that you've got this. Click it and see. It wears a Santa hat in December, and you can hide it when you need to focus.

## Get your keys

Cognote runs on your own free accounts, so your notebooks stay in a database that belongs to you. You need three things, and the app walks you through each one.

| Key | What it's for |
|---|---|
| [Groq](https://console.groq.com/keys) | Quick answers and study material |
| [Gemini](https://aistudio.google.com/apikey) | Full lessons and voice |
| [Neon](https://console.neon.tech) | Storing your notebooks |

Your keys are encrypted before they are saved, and the app never shows them again. If one expires, Cognote tells you which one to replace.

<details>
<summary><b>What happens to my PDFs?</b></summary>

<br>

The text is read in your browser, and only that text is saved. The PDF file itself is never uploaded. To answer you, Cognote sends the parts it needs to Groq or Gemini. On Gemini's free plan, Google may use what you send to improve its products.

Scanned PDFs don't work yet, because they are pictures with no text to read.

</details>

## Run it yourself

You need Node.js 20.9 or newer and a Postgres database. A free one from Neon is fine.

```bash
git clone https://github.com/RajAditya7777/Cognote.git
cd Cognote
npm install
cp .env.example .env
```

Fill in `.env`. Each line has a note saying what goes there. Then:

```bash
npx prisma migrate deploy
npm run dev
```

Open http://localhost:3000, create an account and add your keys.

<details>
<summary><b>Add the Google sign-in button</b></summary>

<br>

It stays hidden until you set it up.

1. In [Google Auth Platform](https://console.cloud.google.com/auth/clients), create a client of type **Web application**.
2. Under **Authorized redirect URIs**, add `http://localhost:3000/api/auth/google/callback`, and the same path on your live address.
3. Put the client ID and secret in `.env` as `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`, then restart.

Google and password sign-in with the same email open the same account. The first Google sign-in on a password account removes that password, because sign-up doesn't check who owns the email.

</details>

<details>
<summary><b>How it works inside</b></summary>

<br>

One Next.js app: pages in `app/`, the API in `app/api/`, server code in `lib/server/`. Data is in Postgres through Prisma.

- **Finding the right page** (`passages.js`): PDFs are split into passages with page numbers. Most questions are sent with only the passages that match.
- **Teaching** (`tutor.js`): works out whether you want a lesson, an answer, a test or your answers checked.
- **Choosing a model** (`models.js`): if one AI model reaches its limit, the next one takes over.
- **Keys** (`keys.js`, `vault.js`): encrypted with `KEYS_SECRET`, and each works only for its owner. If you change that secret, everyone has to add their keys again.
- **Two databases** (`user-database.js`): accounts and encrypted keys are in yours, notebooks are in each person's own. In a route with `data: true`, use `db` for notebooks and `prisma` for accounts. People's databases get new migrations by themselves.
- **Limits** (`rate-limit.js`, `lib/limits.js`): 500 AI requests and 200 voice chats a day for each person, and 15 minutes per voice chat.

</details>

<details>
<summary><b>Before you open it to the public</b></summary>

<br>

Read Google's terms for the Gemini API. They don't allow apps aimed at under-18s, and the free plan isn't allowed for users in the EEA, UK and Switzerland.

</details>
