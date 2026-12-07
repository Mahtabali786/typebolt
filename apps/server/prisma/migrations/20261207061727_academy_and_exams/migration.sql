-- CreateEnum
CREATE TYPE "ExamErrorMode" AS ENUM ('UNCORRECTED', 'KEYSTROKES');

-- CreateEnum
CREATE TYPE "ExamSpeedBasis" AS ENUM ('NET', 'GROSS');

-- AlterEnum
ALTER TYPE "AttemptContext" ADD VALUE 'EXAM';

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "CourseCategory" ADD VALUE 'LONG_FORM';
ALTER TYPE "CourseCategory" ADD VALUE 'MULTILINGUAL';

-- AlterTable
ALTER TABLE "lessons" ADD COLUMN     "instructions" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "tips" TEXT[];

-- AlterTable
ALTER TABLE "typing_passages" ADD COLUMN     "slug" TEXT;

-- CreateTable
CREATE TABLE "exam_templates" (
    "id" UUID NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "language_code" TEXT NOT NULL,
    "difficulty" "Difficulty" NOT NULL DEFAULT 'INTERMEDIATE',
    "duration_seconds" INTEGER NOT NULL,
    "passage_id" UUID,
    "passage_kind" "PassageKind",
    "min_wpm" DOUBLE PRECISION,
    "speed_basis" "ExamSpeedBasis" NOT NULL DEFAULT 'NET',
    "min_accuracy" DOUBLE PRECISION,
    "max_errors" INTEGER,
    "error_mode" "ExamErrorMode" NOT NULL DEFAULT 'UNCORRECTED',
    "require_completion" BOOLEAN NOT NULL DEFAULT false,
    "allow_backspace" BOOLEAN NOT NULL DEFAULT true,
    "show_live_stats" BOOLEAN NOT NULL DEFAULT false,
    "max_attempts_per_day" INTEGER,
    "is_published" BOOLEAN NOT NULL DEFAULT false,
    "position" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "exam_templates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "exam_attempts" (
    "attempt_id" UUID NOT NULL,
    "template_id" UUID NOT NULL,
    "criteria" JSONB NOT NULL,
    "passed" BOOLEAN,
    "checks" JSONB,

    CONSTRAINT "exam_attempts_pkey" PRIMARY KEY ("attempt_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "exam_templates_slug_key" ON "exam_templates"("slug");

-- CreateIndex
CREATE INDEX "exam_templates_is_published_position_idx" ON "exam_templates"("is_published", "position");

-- CreateIndex
CREATE INDEX "exam_templates_language_code_idx" ON "exam_templates"("language_code");

-- CreateIndex
CREATE INDEX "exam_templates_passage_id_idx" ON "exam_templates"("passage_id");

-- CreateIndex
CREATE INDEX "exam_attempts_template_id_idx" ON "exam_attempts"("template_id");

-- CreateIndex
CREATE UNIQUE INDEX "typing_passages_slug_key" ON "typing_passages"("slug");

-- AddForeignKey
ALTER TABLE "exam_templates" ADD CONSTRAINT "exam_templates_language_code_fkey" FOREIGN KEY ("language_code") REFERENCES "languages"("code") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exam_templates" ADD CONSTRAINT "exam_templates_passage_id_fkey" FOREIGN KEY ("passage_id") REFERENCES "typing_passages"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exam_attempts" ADD CONSTRAINT "exam_attempts_attempt_id_fkey" FOREIGN KEY ("attempt_id") REFERENCES "typing_attempts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exam_attempts" ADD CONSTRAINT "exam_attempts_template_id_fkey" FOREIGN KEY ("template_id") REFERENCES "exam_templates"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Exam template and word set invariants (see docs/DATABASE.md §13).
ALTER TABLE "exam_templates" ADD CONSTRAINT "exam_templates_passage_source" CHECK (
  ("passage_id" IS NOT NULL) <> ("passage_kind" IS NOT NULL)
);
ALTER TABLE "exam_templates" ADD CONSTRAINT "exam_templates_criteria" CHECK (
  "duration_seconds" BETWEEN 30 AND 3600 AND
  ("min_wpm" IS NULL OR "min_wpm" >= 0) AND
  ("min_accuracy" IS NULL OR "min_accuracy" BETWEEN 0 AND 100) AND
  ("max_errors" IS NULL OR "max_errors" >= 0) AND
  ("max_attempts_per_day" IS NULL OR "max_attempts_per_day" >= 1) AND
  -- An exam must test something.
  ("min_wpm" IS NOT NULL OR "min_accuracy" IS NOT NULL OR "max_errors" IS NOT NULL OR "require_completion")
);
ALTER TABLE "word_sets" ADD CONSTRAINT "word_sets_not_empty" CHECK (cardinality("words") > 0);
