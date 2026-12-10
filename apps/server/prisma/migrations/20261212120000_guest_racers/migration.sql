-- Guests race without signing up: a generated name, no password and a placeholder email.
-- Registering while signed in as a guest turns the same account into a full one.
ALTER TABLE "users" ADD COLUMN "is_guest" BOOLEAN NOT NULL DEFAULT false;

-- Old, idle guest accounts are swept; this keeps that lookup cheap.
CREATE INDEX "users_guest_created_at_idx" ON "users"("created_at") WHERE "is_guest";
