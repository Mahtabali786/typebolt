-- Typing test look and motion: one validated JSON document per user (see
-- packages/shared/src/contracts/typing-display.ts). The font-size slider replaces the
-- three text sizes; existing choices carry over (small 20 px, medium 24 px, large 30 px).

-- AlterEnum
ALTER TYPE "CaretStyle" ADD VALUE 'OFF';

-- AlterTable
ALTER TABLE "user_settings" ADD COLUMN "display" JSONB NOT NULL DEFAULT '{}';

UPDATE "user_settings"
SET "display" = jsonb_build_object('fontSize', CASE "text_size" WHEN 'SMALL' THEN 20 ELSE 30 END)
WHERE "text_size" <> 'MEDIUM';

ALTER TABLE "user_settings" DROP COLUMN "text_size";

-- DropEnum
DROP TYPE "TextSize";
