-- The site is light until someone chooses otherwise. Existing accounts keep their choice.
ALTER TABLE "user_preferences" ALTER COLUMN "theme" SET DEFAULT 'LIGHT';
