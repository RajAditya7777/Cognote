-- Doubts asked beside the chat, about a part of an answer or anything else.
CREATE TABLE "Doubt" (
    "id" TEXT NOT NULL,
    "quote" TEXT NOT NULL DEFAULT '',
    "messageId" TEXT,
    "turns" JSONB NOT NULL,
    "notebookId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Doubt_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "Doubt_notebookId_idx" ON "Doubt"("notebookId");
ALTER TABLE "Doubt" ADD CONSTRAINT "Doubt_notebookId_fkey" FOREIGN KEY ("notebookId") REFERENCES "Notebook"("id") ON DELETE CASCADE ON UPDATE CASCADE;
