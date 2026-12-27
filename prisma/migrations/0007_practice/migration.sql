-- The study planner, smart revision, explain it back and the exam simulator.
CREATE TABLE "StudyPlan" (
    "notebookId" TEXT NOT NULL,
    "exam" TEXT NOT NULL,
    "minutes" INTEGER NOT NULL,
    "syllabus" TEXT NOT NULL DEFAULT '',
    "data" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StudyPlan_pkey" PRIMARY KEY ("notebookId")
);
ALTER TABLE "StudyPlan" ADD CONSTRAINT "StudyPlan_notebookId_fkey" FOREIGN KEY ("notebookId") REFERENCES "Notebook"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "Review" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "origin" TEXT NOT NULL,
    "front" TEXT NOT NULL,
    "back" TEXT NOT NULL,
    "source" JSONB,
    "memory" JSONB,
    "due" TIMESTAMP(3),
    "lastReview" TIMESTAMP(3),
    "notebookId" TEXT NOT NULL,
    "fileId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Review_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Review_notebookId_key_key" ON "Review"("notebookId", "key");
CREATE INDEX "Review_notebookId_due_idx" ON "Review"("notebookId", "due");
CREATE INDEX "Review_fileId_idx" ON "Review"("fileId");
ALTER TABLE "Review" ADD CONSTRAINT "Review_notebookId_fkey" FOREIGN KEY ("notebookId") REFERENCES "Notebook"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Review" ADD CONSTRAINT "Review_fileId_fkey" FOREIGN KEY ("fileId") REFERENCES "File"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "Explanation" (
    "id" TEXT NOT NULL,
    "topic" TEXT NOT NULL,
    "data" JSONB NOT NULL,
    "answer" TEXT,
    "result" JSONB,
    "notebookId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Explanation_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "Explanation_notebookId_idx" ON "Explanation"("notebookId");
ALTER TABLE "Explanation" ADD CONSTRAINT "Explanation_notebookId_fkey" FOREIGN KEY ("notebookId") REFERENCES "Notebook"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "Mock" (
    "id" TEXT NOT NULL,
    "number" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'writing',
    "format" JSONB NOT NULL,
    "questions" JSONB NOT NULL,
    "answers" JSONB NOT NULL,
    "marks" JSONB NOT NULL,
    "score" DOUBLE PRECISION,
    "total" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "startedAt" TIMESTAMP(3),
    "notebookId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Mock_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "Mock_notebookId_idx" ON "Mock"("notebookId");
ALTER TABLE "Mock" ADD CONSTRAINT "Mock_notebookId_fkey" FOREIGN KEY ("notebookId") REFERENCES "Notebook"("id") ON DELETE CASCADE ON UPDATE CASCADE;
