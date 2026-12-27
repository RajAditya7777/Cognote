-- How much of a person's free AI limits is used, for each model.
CREATE TABLE "ModelUsage" (
    "model" TEXT NOT NULL,
    "requests" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "tokens" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "requestLimit" INTEGER,
    "tokenLimit" INTEGER,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ModelUsage_pkey" PRIMARY KEY ("model")
);
