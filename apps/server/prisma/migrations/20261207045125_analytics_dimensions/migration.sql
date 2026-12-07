/*
  Warnings:

  - The primary key for the `key_performance` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - Added the required column `mode` to the `key_performance` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "key_performance" DROP CONSTRAINT "key_performance_pkey",
ADD COLUMN     "mode" "TestMode" NOT NULL,
ADD CONSTRAINT "key_performance_pkey" PRIMARY KEY ("user_id", "day", "language_code", "mode", "kind", "sequence");

-- AlterTable
ALTER TABLE "typing_results" ADD COLUMN     "shared_at" TIMESTAMPTZ(3);

-- AlterTable
ALTER TABLE "typing_tests" ADD COLUMN     "setup" JSONB;
