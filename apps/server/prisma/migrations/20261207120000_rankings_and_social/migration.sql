-- AlterTable
ALTER TABLE "competitions" ADD COLUMN     "rated_at" TIMESTAMPTZ(3);

-- CreateIndex
CREATE INDEX "competitions_status_ended_at_idx" ON "competitions"("status", "ended_at");

-- CreateIndex
CREATE INDEX "typing_attempts_context_integrity_status_status_completed_a_idx" ON "typing_attempts"("context", "integrity_status", "status", "completed_at");

