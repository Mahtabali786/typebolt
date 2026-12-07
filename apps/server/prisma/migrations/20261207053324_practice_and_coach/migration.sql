-- CreateEnum
CREATE TYPE "CoachSource" AS ENUM ('AI', 'RULES');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "ExerciseType" ADD VALUE 'PUNCTUATION';
ALTER TYPE "ExerciseType" ADD VALUE 'NUMBERS';
ALTER TYPE "ExerciseType" ADD VALUE 'CAPITALIZATION';
ALTER TYPE "ExerciseType" ADD VALUE 'SPEED';
ALTER TYPE "ExerciseType" ADD VALUE 'ACCURACY';
ALTER TYPE "ExerciseType" ADD VALUE 'COORDINATION';
ALTER TYPE "ExerciseType" ADD VALUE 'DAILY';

-- AlterTable
ALTER TABLE "exercise_attempts" ADD COLUMN     "target_accuracy" DOUBLE PRECISION,
ADD COLUMN     "target_wpm" DOUBLE PRECISION,
ALTER COLUMN "passed" DROP NOT NULL;

-- CreateTable
CREATE TABLE "coach_reports" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "source" "CoachSource" NOT NULL,
    "provider" TEXT,
    "model" TEXT,
    "summary_hash" TEXT NOT NULL,
    "summary" JSONB NOT NULL,
    "advice" JSONB NOT NULL,
    "input_tokens" INTEGER,
    "output_tokens" INTEGER,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "coach_reports_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "coach_reports_user_id_created_at_idx" ON "coach_reports"("user_id", "created_at" DESC);

-- AddForeignKey
ALTER TABLE "coach_reports" ADD CONSTRAINT "coach_reports_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
