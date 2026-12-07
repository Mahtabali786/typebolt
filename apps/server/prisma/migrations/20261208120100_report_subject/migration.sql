-- AlterTable
ALTER TABLE "reported_content" ADD COLUMN     "subject_user_id" UUID;

-- CreateIndex
CREATE INDEX "reported_content_subject_user_id_status_idx" ON "reported_content"("subject_user_id", "status");

-- AddForeignKey
ALTER TABLE "reported_content" ADD CONSTRAINT "reported_content_subject_user_id_fkey" FOREIGN KEY ("subject_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Backfill: user reports are about their target, result reports about the result's owner.
-- (Race reports filed before this column can't be attributed and stay null.)
UPDATE "reported_content" SET "subject_user_id" = "target_id"
WHERE "target_type" = 'USER' AND EXISTS (SELECT 1 FROM "users" u WHERE u."id" = "target_id");
UPDATE "reported_content" r SET "subject_user_id" = a."user_id"
FROM "typing_attempts" a WHERE r."target_type" = 'ATTEMPT' AND a."id" = r."target_id";
