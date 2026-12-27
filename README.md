<div align="center">

<img src="app/icon.svg" width="72" alt="">

# Cognote

Your notes, taught back to you.

[Open Cognote](https://cognote-omega.vercel.app) &nbsp;·&nbsp; [What it does](#what-it-does) &nbsp;·&nbsp; [Get your keys](#get-your-keys) &nbsp;·&nbsp; [Run it yourself](#run-it-yourself)

<br>

<a href="https://cognote-omega.vercel.app/film/cognote-1080.mp4"><img src="docs/cognote-film.webp" width="720" alt="The Cognote film: a question is asked, the answer opens its page, a doubt is cleared, a diagram is drawn, and a mock exam is marked"></a>

<sub>Click to watch it with sound, 30 seconds</sub>

</div>

<br>

You have a PDF, an exam and not enough time. Give Cognote the PDF and say "teach me this". It goes through your notes one topic at a time, asks if you got it, and waits for you to say "next".

## What it does

### Learn

**It teaches.** Ask for a chapter and you get a proper lesson with examples, diagrams and formulas. Ask it to test you and it will mark your answers. Tell it "exam on Monday, skip chapter 2, explain in Hinglish" and it remembers.

**It shows where things came from.** Answers based on your notes carry small numbers. Click one to read the exact passage and its page.

**It clears doubts without losing your place.** Select the line you are stuck on and press "Ask a doubt". The answer comes in a panel on the right, and your chat stays where you were reading.

**It talks.** Switch to voice and ask out loud. While it explains, it draws the diagram on a whiteboard, piece by piece. You can pause it, or just interrupt.

**It speaks your language.** Ask in Hindi about an English PDF, or the other way round. The answer comes back in the language you asked in.

### Get ready for the exam

| | |
|---|---|
| **Study planner** | Give it your exam date, your hours and your syllabus. It says what to study each day, and keeps to what matters most when time is short |
| **Smart revision** | Not the whole deck: only what you got wrong and what you are about to forget, on the day you need it |
| **Explain it back** | Teach a topic in your own words, typed or spoken, and see what you left out |
| **Exam simulator** | A mock in the format of your real paper, from multiple choice to case studies. It opens in its own tab, runs against the clock and is marked point by point. Review it or take it again any time |

### Make study material

| | |
|---|---|
| **Mind map** | See how the topics connect |
| **Flashcards** | Ten cards to test your memory |
| **Quiz** | 5, 10 or 15 questions on the parts that matter |
| **Summary** | The main ideas on one page |
| **Exam sheet** | Definitions, formulas, easy mix-ups and likely questions, ready to print |
| **Notes** | Save any answer you like, or write your own |

### And there's Cogi

A small pet in a purple cap that lives on the chat box. It strolls, sings, naps, and tells you that you've got this. Click it to say hi, feed it, or wake it up if you dare. You can hide it when you need to focus.

## Get your keys

Cognote runs on your own free accounts, so your notebooks stay in a database that belongs to you. You need three things, and the app walks you through each one.

| Key | What it's for |
|---|---|
| [Groq](https://console.groq.com/keys) | Quick answers and study material |
| [Gemini](https://aistudio.google.com/apikey) | Full lessons and voice |
| [Neon](https://console.neon.tech) | Storing your notebooks |

Your keys are encrypted before they are saved, and the app never shows them again. If one expires, Cognote tells you which one to replace. A line under the chat box shows how much of today's free AI limit is left.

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
- **Teaching** (`tutor.js`): works out whether you want a lesson, an answer, a simpler explanation, a hint, a test or your answers checked, and whether it is about an idea, numbers or code. Each gets its own short guidance, so answers do not all look the same.
- **Choosing a model** (`models.js`): if one AI model reaches its limit, the next one takes over.
- **Keys** (`keys.js`, `vault.js`): encrypted with `KEYS_SECRET`, and each works only for its owner. If you change that secret, everyone has to add their keys again.
- **Two databases** (`user-database.js`): accounts and encrypted keys are in yours, notebooks are in each person's own. In a route with `data: true`, use `db` for notebooks and `prisma` for accounts. People's databases get new migrations by themselves.
- **Mocks** (`mock.js`, `marking.js`): a paper is written and marked in small steps, so it fits the free AI limits and carries on after a break. Each answer is judged against fixed points, and code adds up the marks. The questions stay on the server until the clock starts, and a retake is a new try beside the first one.
- **Revision and plans** (`revision.js`, `planner.js`): the AI finds the topics. When a card returns (FSRS) and what goes on which day is worked out in code.
- **What is left** (`usage.js`): Groq reports the requests left with each answer, and Cognote counts the tokens. Gemini reports nothing, so its requests are only counted.
- **Limits** (`rate-limit.js`, `lib/limits.js`): 500 AI requests and 200 voice chats a day for each person, and 15 minutes per voice chat.

</details>

<details>
<summary><b>Before you open it to the public</b></summary>

<br>

Read Google's terms for the Gemini API. They don't allow apps aimed at under-18s, and the free plan isn't allowed for users in the EEA, UK and Switzerland.

</details>
