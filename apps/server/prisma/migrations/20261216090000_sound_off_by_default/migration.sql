-- Keypress sounds are off until the player turns them on.
ALTER TABLE "user_settings" ALTER COLUMN "sound_on_keypress" SET DEFAULT false;
