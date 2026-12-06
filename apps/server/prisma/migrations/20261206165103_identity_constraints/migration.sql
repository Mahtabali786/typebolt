-- Identity invariants enforced by the database as well as the API (Phase 4).
-- The API normalises input; these constraints guarantee no code path can store bad data.
-- Rationale: docs/DATABASE.md §13.

-- Handles are lower-case [a-z0-9_]{3,24}; emails are stored lower-cased so UNIQUE is case-insensitive.
ALTER TABLE "users" ADD CONSTRAINT "users_username_format" CHECK ("username" ~ '^[a-z0-9_]{3,24}$');
ALTER TABLE "users" ADD CONSTRAINT "users_email_lowercase" CHECK ("email" = lower("email"));

-- Profile text limits mirror the shared validation constants.
ALTER TABLE "user_profiles" ADD CONSTRAINT "user_profiles_text_lengths" CHECK (
  char_length("display_name") BETWEEN 1 AND 40 AND
  ("bio" IS NULL OR char_length("bio") <= 280) AND
  ("location" IS NULL OR char_length("location") <= 80)
);

ALTER TABLE "user_settings" ADD CONSTRAINT "user_settings_default_duration" CHECK (
  "default_duration_seconds" BETWEEN 5 AND 3600
);

-- Credentials must expire after they are issued.
ALTER TABLE "auth_sessions" ADD CONSTRAINT "auth_sessions_expiry_after_creation" CHECK ("expires_at" > "created_at");
ALTER TABLE "verification_tokens" ADD CONSTRAINT "verification_tokens_expiry_after_creation" CHECK ("expires_at" > "created_at");
