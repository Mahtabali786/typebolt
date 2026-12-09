-- New accounts start with a line caret and the typewriter key sound on (as signed-out visitors do).
ALTER TABLE "user_settings" ALTER COLUMN "caret_style" SET DEFAULT 'BAR';
ALTER TABLE "user_settings" ALTER COLUMN "sound_on_keypress" SET DEFAULT true;
