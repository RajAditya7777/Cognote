-- Mind maps and exam sheets, one of each per source.
CREATE TABLE "Material" (
    "id" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "data" JSONB NOT NULL,
    "fileId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Material_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Material_fileId_type_key" ON "Material"("fileId", "type");
ALTER TABLE "Material" ADD CONSTRAINT "Material_fileId_fkey" FOREIGN KEY ("fileId") REFERENCES "File"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Notes belong to a notebook, and may be a saved answer.
ALTER TABLE "Note" ADD COLUMN "notebookId" TEXT,
ADD COLUMN "title" TEXT,
ADD COLUMN "citations" JSONB,
ADD COLUMN "messageId" TEXT;
CREATE UNIQUE INDEX "Note_messageId_key" ON "Note"("messageId");
CREATE INDEX "Note_notebookId_idx" ON "Note"("notebookId");
ALTER TABLE "Note" ADD CONSTRAINT "Note_notebookId_fkey" FOREIGN KEY ("notebookId") REFERENCES "Notebook"("id") ON DELETE CASCADE ON UPDATE CASCADE;
