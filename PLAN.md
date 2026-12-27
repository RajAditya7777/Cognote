# Plan: Study planner, Smart revision, Explain it back, Exam simulator

Goal: turn separate study tools into one loop.

**Plan the days → learn → explain it back → take a mock → mistakes return in revision → next mock**

## Rules for all four

- They live in the Study panel and in the + menu, next to the tools that are already there.
- Small, quiet screens in the same style. One thing to do at a time. No new colours, no decoration.
- Everything is made from the student's own PDFs and links back to the page.
- Free: only the student's own Groq and Gemini keys. Work is done in small steps and saved after each one, so a free limit or a closed tab never loses anything.
- Data stays in the student's own database. New tables are only added; nothing that exists changes.

## 1. Study planner

1. The student gives the exam date, the time they have each day and, if they have one, the syllabus.
2. The AI reads the syllabus and notes and lists the topics: easy, medium or hard, and how important each is.
3. Our own code, not the AI, places them on days, so that the sums are always right.
   - Little time: the important topics first. The rest goes under "Only if you have time".
   - Enough time: every topic, in the order it is best learned, with revision each day.
   - The last day is for a mock and revision.
4. Each task opens the right tool: a lesson, revision, explain it back or a mock.
5. Fallen behind? One press spreads what is left over the days that remain.

## 2. Smart revision

- Cards come from flashcards, wrong quiz answers, lost marks in mocks and weak explanations.
- After each card: Again, Hard, Good or Easy. FSRS, the method Anki uses, picks the next day.
- At most 20 cards a day, so a missed week never becomes a wall.
- If there is an exam date, every card comes back before it.

## 3. Explain it back

- Pick a topic, or let Cognote pick. The notes stay hidden.
- Explain it by typing or speaking.
- See what was right, what is missing and what is wrong. Then try again against the same points.

## 4. Exam simulator

In the panel:

- The details are on top: type, number and marks for each section, the time and the syllabus. Or start from a ready format.
- Types: multiple choice, true or false, fill in the blank, very short, short, long, case study.
- "Mock papers" is below, empty at first. A new paper shows up there while it is written, and it goes on when the panel is closed.
- A ready paper has Start. A finished one has its score, Review and Retake. All three open a new tab.

In the new tab:

1. The paper is blurred, with the time and the exam rules in a box in the middle. The questions are not sent before the start.
2. "Start the exam" clears the blur and starts the clock. The whole paper is on one page, with its sections.
3. The time left stays on top. Answers are saved while writing.
4. Submit asks once and names what is not finished. When the time is up, the paper is handed in by itself.
5. The paper comes back marked: what was right, wrong or missing, why, and a model answer. "Only mistakes" hides the rest.
6. Retake gives the same paper again as a new try. The first try and its marks stay.

The paper is white, with a switch for dark mode that is remembered.

Marking points are fixed when the paper is written, before the student answers. The AI judges each point; our code adds the marks up. A new mock avoids the questions of earlier ones. We say "important", never "this will come in the exam".

## Order of work

1. Tables: `StudyPlan`, `Review`, `Explanation`, `Mock`
2. Exam simulator and its marking
3. Smart revision
4. Explain it back, which uses the same marking
5. Study planner, which links the others
6. Tests with a throwaway database and real AI answers, on computer and phone sizes

## Not now

Scanned PDFs, streaks and points, predicted scores, negative marking.
