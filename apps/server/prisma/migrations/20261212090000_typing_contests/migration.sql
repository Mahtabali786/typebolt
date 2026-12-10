-- Typing competitions: open tests that run for a day (or three or seven days when
-- private). Everyone types the same text; each player's best verified result is ranked.
-- CreateEnum
CREATE TYPE "ContestVisibility" AS ENUM ('PUBLIC', 'PRIVATE');

-- AlterEnum
ALTER TYPE "AttemptContext" ADD VALUE 'CONTEST';

-- CreateTable
CREATE TABLE "contests" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT,
    "visibility" "ContestVisibility" NOT NULL DEFAULT 'PUBLIC',
    "host_id" UUID,
    "language_code" TEXT NOT NULL,
    "setup" JSONB NOT NULL,
    "seed" INTEGER NOT NULL,
    "starts_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ends_at" TIMESTAMPTZ(3) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "participants" INTEGER NOT NULL DEFAULT 0,
    "finished" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "contests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "contest_entries" (
    "id" UUID NOT NULL,
    "contest_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "best_attempt_id" UUID,
    "wpm" DOUBLE PRECISION NOT NULL,
    "accuracy" DOUBLE PRECISION NOT NULL,
    "correct_chars" INTEGER NOT NULL,
    "incorrect_chars" INTEGER NOT NULL,
    "correct_words" INTEGER NOT NULL,
    "wrong_words" INTEGER NOT NULL,
    "best_at" TIMESTAMPTZ(3) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "contest_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "contest_attempts" (
    "attempt_id" UUID NOT NULL,
    "contest_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "contest_attempts_pkey" PRIMARY KEY ("attempt_id","user_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "contests_code_key" ON "contests"("code");

-- CreateIndex
CREATE INDEX "contests_visibility_ends_at_idx" ON "contests"("visibility", "ends_at");

-- CreateIndex
CREATE INDEX "contests_created_at_idx" ON "contests"("created_at");

-- CreateIndex
CREATE INDEX "contests_host_id_idx" ON "contests"("host_id");

-- CreateIndex
CREATE INDEX "contest_entries_contest_id_wpm_best_at_idx" ON "contest_entries"("contest_id", "wpm" DESC, "best_at");

-- CreateIndex
CREATE INDEX "contest_entries_user_id_idx" ON "contest_entries"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "contest_entries_contest_id_user_id_key" ON "contest_entries"("contest_id", "user_id");

-- CreateIndex
CREATE INDEX "contest_attempts_contest_id_idx" ON "contest_attempts"("contest_id");

-- CreateIndex
CREATE INDEX "contest_attempts_user_id_idx" ON "contest_attempts"("user_id");

-- AddForeignKey
ALTER TABLE "contests" ADD CONSTRAINT "contests_host_id_fkey" FOREIGN KEY ("host_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contests" ADD CONSTRAINT "contests_language_code_fkey" FOREIGN KEY ("language_code") REFERENCES "languages"("code") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contest_entries" ADD CONSTRAINT "contest_entries_contest_id_fkey" FOREIGN KEY ("contest_id") REFERENCES "contests"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contest_entries" ADD CONSTRAINT "contest_entries_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contest_attempts" ADD CONSTRAINT "contest_attempts_attempt_id_user_id_fkey" FOREIGN KEY ("attempt_id", "user_id") REFERENCES "typing_attempts"("id", "user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contest_attempts" ADD CONSTRAINT "contest_attempts_contest_id_fkey" FOREIGN KEY ("contest_id") REFERENCES "contests"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contest_attempts" ADD CONSTRAINT "contest_attempts_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Counters and results are never negative, and a competition ends after it starts.
ALTER TABLE "contests" ADD CONSTRAINT "contests_counts_check" CHECK ("participants" >= 0 AND "finished" >= 0);
ALTER TABLE "contests" ADD CONSTRAINT "contests_period_check" CHECK ("ends_at" > "starts_at");
ALTER TABLE "contest_entries" ADD CONSTRAINT "contest_entries_attempts_check" CHECK ("attempts" >= 1);
