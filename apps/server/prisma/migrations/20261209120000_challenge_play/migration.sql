-- Players take challenges: the attempt row is created when the test is issued and the
-- verdict is filled in on submission (like exam_attempts).
ALTER TABLE "challenge_attempts" ALTER COLUMN "passed" DROP NOT NULL;
ALTER TABLE "challenge_attempts" ADD COLUMN "rewarded" BOOLEAN NOT NULL DEFAULT false;

-- Only a passing attempt can earn the reward.
ALTER TABLE "challenge_attempts" ADD CONSTRAINT "challenge_attempts_rewarded_passed_check"
  CHECK (NOT "rewarded" OR "passed" IS TRUE);

-- The XP reward is paid once per player and challenge.
CREATE UNIQUE INDEX "challenge_attempts_rewarded_key"
  ON "challenge_attempts"("challenge_id", "user_id") WHERE "rewarded";
