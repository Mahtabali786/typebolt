-- CreateEnum
CREATE TYPE "CompetitionType" AS ENUM ('RANKED', 'QUICK', 'PRIVATE', 'TOURNAMENT');

-- CreateEnum
CREATE TYPE "CompetitionStatus" AS ENUM ('LOBBY', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "CompetitionVisibility" AS ENUM ('LINK', 'FRIENDS', 'PUBLIC');

-- CreateEnum
CREATE TYPE "ParticipantStatus" AS ENUM ('JOINED', 'FINISHED', 'DNF', 'LEFT');

-- CreateEnum
CREATE TYPE "RoundResultStatus" AS ENUM ('FINISHED', 'DNF');

-- CreateEnum
CREATE TYPE "InvitationStatus" AS ENUM ('PENDING', 'ACCEPTED', 'DECLINED', 'EXPIRED');

-- CreateEnum
CREATE TYPE "MatchmakingOutcome" AS ENUM ('MATCHED', 'CANCELLED', 'TIMED_OUT');

-- CreateEnum
CREATE TYPE "TournamentFormat" AS ENUM ('SINGLE_ELIMINATION', 'DOUBLE_ELIMINATION', 'ROUND_ROBIN', 'SWISS');

-- CreateEnum
CREATE TYPE "TournamentStatus" AS ENUM ('DRAFT', 'REGISTRATION', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "TournamentParticipantStatus" AS ENUM ('REGISTERED', 'ACTIVE', 'ELIMINATED', 'WITHDRAWN');

-- CreateEnum
CREATE TYPE "TextDirection" AS ENUM ('LTR', 'RTL');

-- CreateEnum
CREATE TYPE "Difficulty" AS ENUM ('BEGINNER', 'INTERMEDIATE', 'ADVANCED');

-- CreateEnum
CREATE TYPE "PassageKind" AS ENUM ('QUOTE', 'PARAGRAPH', 'CODE', 'TRANSCRIPTION', 'DATA_ENTRY');

-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('USER', 'MODERATOR', 'ADMIN');

-- CreateEnum
CREATE TYPE "UserStatus" AS ENUM ('ACTIVE', 'SUSPENDED', 'DELETED');

-- CreateEnum
CREATE TYPE "AuthProvider" AS ENUM ('GOOGLE', 'GITHUB');

-- CreateEnum
CREATE TYPE "VerificationPurpose" AS ENUM ('EMAIL_VERIFICATION', 'PASSWORD_RESET');

-- CreateEnum
CREATE TYPE "ProfileVisibility" AS ENUM ('PUBLIC', 'FRIENDS', 'PRIVATE');

-- CreateEnum
CREATE TYPE "ThemePreference" AS ENUM ('LIGHT', 'DARK', 'SYSTEM');

-- CreateEnum
CREATE TYPE "CaretStyle" AS ENUM ('UNDERLINE', 'BAR', 'BLOCK');

-- CreateEnum
CREATE TYPE "TextSize" AS ENUM ('SMALL', 'MEDIUM', 'LARGE');

-- CreateEnum
CREATE TYPE "BoardMode" AS ENUM ('GUIDE', 'HEAT', 'MINIMAL', 'OFF');

-- CreateEnum
CREATE TYPE "CourseCategory" AS ENUM ('TOUCH_TYPING', 'SPEED_BUILDING', 'PUNCTUATION_NUMBERS', 'CODE', 'DATA_ENTRY', 'TRANSCRIPTION', 'JOB_EXAM', 'NUMPAD');

-- CreateEnum
CREATE TYPE "LessonKind" AS ENUM ('LESSON', 'CHECKPOINT', 'EXAM');

-- CreateEnum
CREATE TYPE "ExerciseType" AS ENUM ('WEAK_KEYS', 'MISTAKE_PATTERNS', 'KEY_DRILL', 'WORDS', 'PASSAGE', 'STAMINA', 'NUMPAD', 'CODE');

-- CreateEnum
CREATE TYPE "LessonProgressStatus" AS ENUM ('IN_PROGRESS', 'COMPLETED');

-- CreateEnum
CREATE TYPE "ChallengePeriod" AS ENUM ('DAILY', 'WEEKLY');

-- CreateEnum
CREATE TYPE "ReportTargetType" AS ENUM ('USER', 'PASSAGE', 'ATTEMPT', 'COMPETITION');

-- CreateEnum
CREATE TYPE "ReportReason" AS ENUM ('CHEATING', 'OFFENSIVE_CONTENT', 'HARASSMENT', 'SPAM', 'INCORRECT_CONTENT', 'OTHER');

-- CreateEnum
CREATE TYPE "ReportStatus" AS ENUM ('OPEN', 'REVIEWING', 'RESOLVED', 'DISMISSED');

-- CreateEnum
CREATE TYPE "FriendshipStatus" AS ENUM ('PENDING', 'ACCEPTED', 'BLOCKED');

-- CreateEnum
CREATE TYPE "AchievementCategory" AS ENUM ('SPEED', 'ACCURACY', 'CONSISTENCY', 'STREAK', 'PRACTICE', 'ACADEMY', 'COMPETITION', 'SOCIAL');

-- CreateEnum
CREATE TYPE "LeaderboardPeriod" AS ENUM ('DAILY', 'WEEKLY', 'SEASON');

-- CreateEnum
CREATE TYPE "TestMode" AS ENUM ('TIME', 'WORDS', 'QUOTE', 'CODE', 'CUSTOM');

-- CreateEnum
CREATE TYPE "TestVariant" AS ENUM ('STANDARD', 'DIFFICULT_WORDS', 'LONG_WORDS', 'REVERSE', 'MEMORY', 'BLIND', 'NO_BACKSPACE', 'ALTERNATING_HANDS', 'NUMPAD', 'CAPITALIZATION');

-- CreateEnum
CREATE TYPE "AttemptContext" AS ENUM ('TEST', 'PRACTICE', 'LESSON', 'CHALLENGE', 'COMPETITION');

-- CreateEnum
CREATE TYPE "AttemptStatus" AS ENUM ('IN_PROGRESS', 'COMPLETED', 'ABANDONED', 'INVALIDATED');

-- CreateEnum
CREATE TYPE "IntegrityStatus" AS ENUM ('PENDING', 'VERIFIED', 'FLAGGED');

-- CreateEnum
CREATE TYPE "KeyStatKind" AS ENUM ('KEY', 'BIGRAM');

-- CreateEnum
CREATE TYPE "GoalType" AS ENUM ('DAILY_MINUTES', 'TARGET_WPM', 'TARGET_ACCURACY', 'TESTS_PER_DAY');

-- CreateEnum
CREATE TYPE "GoalPeriod" AS ENUM ('DAILY', 'WEEKLY', 'ONCE');

-- CreateEnum
CREATE TYPE "GoalStatus" AS ENUM ('ACTIVE', 'ACHIEVED', 'ARCHIVED');

-- CreateTable
CREATE TABLE "seasons" (
    "id" UUID NOT NULL,
    "number" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "starts_at" TIMESTAMPTZ(3) NOT NULL,
    "ends_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "seasons_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "competition_ratings" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "season_id" UUID NOT NULL,
    "rating" DOUBLE PRECISION NOT NULL DEFAULT 1500,
    "deviation" DOUBLE PRECISION NOT NULL DEFAULT 350,
    "volatility" DOUBLE PRECISION NOT NULL DEFAULT 0.06,
    "games_played" INTEGER NOT NULL DEFAULT 0,
    "peak_rating" DOUBLE PRECISION NOT NULL DEFAULT 1500,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "competition_ratings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "competitions" (
    "id" UUID NOT NULL,
    "type" "CompetitionType" NOT NULL,
    "status" "CompetitionStatus" NOT NULL DEFAULT 'LOBBY',
    "visibility" "CompetitionVisibility" NOT NULL DEFAULT 'LINK',
    "name" TEXT,
    "room_code" TEXT,
    "host_id" UUID,
    "language_code" TEXT NOT NULL,
    "round_count" INTEGER NOT NULL DEFAULT 1,
    "settings" JSONB NOT NULL,
    "season_id" UUID,
    "tournament_id" UUID,
    "tournament_round" INTEGER,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "started_at" TIMESTAMPTZ(3),
    "ended_at" TIMESTAMPTZ(3),

    CONSTRAINT "competitions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "competition_participants" (
    "id" UUID NOT NULL,
    "competition_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "status" "ParticipantStatus" NOT NULL DEFAULT 'JOINED',
    "joined_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "left_at" TIMESTAMPTZ(3),
    "final_place" INTEGER,
    "rating_before" DOUBLE PRECISION,
    "rating_after" DOUBLE PRECISION,

    CONSTRAINT "competition_participants_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "competition_results" (
    "id" UUID NOT NULL,
    "participant_id" UUID NOT NULL,
    "round" INTEGER NOT NULL,
    "attempt_id" UUID,
    "status" "RoundResultStatus" NOT NULL,
    "place" INTEGER,
    "finished_at" TIMESTAMPTZ(3),

    CONSTRAINT "competition_results_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "competition_invitations" (
    "id" UUID NOT NULL,
    "competition_id" UUID NOT NULL,
    "inviter_id" UUID NOT NULL,
    "invitee_id" UUID NOT NULL,
    "status" "InvitationStatus" NOT NULL DEFAULT 'PENDING',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "responded_at" TIMESTAMPTZ(3),
    "expires_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "competition_invitations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "matchmaking_records" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "type" "CompetitionType" NOT NULL,
    "language_code" TEXT NOT NULL,
    "rating_at_queue" DOUBLE PRECISION,
    "outcome" "MatchmakingOutcome" NOT NULL,
    "queued_at" TIMESTAMPTZ(3) NOT NULL,
    "resolved_at" TIMESTAMPTZ(3) NOT NULL,
    "competition_id" UUID,

    CONSTRAINT "matchmaking_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tournaments" (
    "id" UUID NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "format" "TournamentFormat" NOT NULL,
    "status" "TournamentStatus" NOT NULL DEFAULT 'DRAFT',
    "max_participants" INTEGER,
    "settings" JSONB NOT NULL,
    "created_by_id" UUID,
    "starts_at" TIMESTAMPTZ(3),
    "ends_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tournaments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tournament_participants" (
    "id" UUID NOT NULL,
    "tournament_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "seed" INTEGER,
    "status" "TournamentParticipantStatus" NOT NULL DEFAULT 'REGISTERED',
    "final_rank" INTEGER,
    "registered_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tournament_participants_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "languages" (
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "native_name" TEXT NOT NULL,
    "direction" "TextDirection" NOT NULL DEFAULT 'LTR',
    "is_active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "languages_pkey" PRIMARY KEY ("code")
);

-- CreateTable
CREATE TABLE "word_sets" (
    "id" UUID NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "language_code" TEXT NOT NULL,
    "difficulty" "Difficulty" NOT NULL DEFAULT 'BEGINNER',
    "words" TEXT[],
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "word_sets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "typing_passages" (
    "id" UUID NOT NULL,
    "language_code" TEXT NOT NULL,
    "kind" "PassageKind" NOT NULL,
    "title" TEXT,
    "content" TEXT NOT NULL,
    "attribution" TEXT,
    "code_language" TEXT,
    "difficulty" "Difficulty" NOT NULL DEFAULT 'INTERMEDIATE',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_by_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "typing_passages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "email" TEXT NOT NULL,
    "username" TEXT NOT NULL,
    "password_hash" TEXT,
    "role" "UserRole" NOT NULL DEFAULT 'USER',
    "status" "UserStatus" NOT NULL DEFAULT 'ACTIVE',
    "email_verified_at" TIMESTAMPTZ(3),
    "last_active_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    "deleted_at" TIMESTAMPTZ(3),

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_profiles" (
    "user_id" UUID NOT NULL,
    "display_name" TEXT NOT NULL,
    "bio" TEXT,
    "avatar_url" TEXT,
    "country_code" CHAR(2),
    "location" TEXT,
    "visibility" "ProfileVisibility" NOT NULL DEFAULT 'PUBLIC',
    "xp" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "user_profiles_pkey" PRIMARY KEY ("user_id")
);

-- CreateTable
CREATE TABLE "user_settings" (
    "user_id" UUID NOT NULL,
    "default_mode" "TestMode" NOT NULL DEFAULT 'TIME',
    "default_duration_seconds" INTEGER NOT NULL DEFAULT 30,
    "default_language_code" TEXT NOT NULL DEFAULT 'en',
    "quick_restart" BOOLEAN NOT NULL DEFAULT true,
    "stop_on_error" BOOLEAN NOT NULL DEFAULT false,
    "hide_ui_while_typing" BOOLEAN NOT NULL DEFAULT true,
    "caret_style" "CaretStyle" NOT NULL DEFAULT 'UNDERLINE',
    "smooth_caret" BOOLEAN NOT NULL DEFAULT true,
    "text_size" "TextSize" NOT NULL DEFAULT 'MEDIUM',
    "keyboard_layout" TEXT NOT NULL DEFAULT 'qwerty-us',
    "board_mode" "BoardMode" NOT NULL DEFAULT 'GUIDE',
    "sound_on_keypress" BOOLEAN NOT NULL DEFAULT false,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "user_settings_pkey" PRIMARY KEY ("user_id")
);

-- CreateTable
CREATE TABLE "user_preferences" (
    "user_id" UUID NOT NULL,
    "theme" "ThemePreference" NOT NULL DEFAULT 'SYSTEM',
    "locale" TEXT NOT NULL DEFAULT 'en',
    "time_zone" TEXT NOT NULL DEFAULT 'UTC',
    "email_product_updates" BOOLEAN NOT NULL DEFAULT false,
    "email_weekly_summary" BOOLEAN NOT NULL DEFAULT true,
    "notify_friend_requests" BOOLEAN NOT NULL DEFAULT true,
    "notify_race_invites" BOOLEAN NOT NULL DEFAULT true,
    "show_on_leaderboards" BOOLEAN NOT NULL DEFAULT true,
    "allow_friend_requests" BOOLEAN NOT NULL DEFAULT true,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "user_preferences_pkey" PRIMARY KEY ("user_id")
);

-- CreateTable
CREATE TABLE "auth_accounts" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "provider" "AuthProvider" NOT NULL,
    "provider_account_id" TEXT NOT NULL,
    "provider_email" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "auth_accounts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "auth_sessions" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "token_hash" TEXT NOT NULL,
    "family_id" UUID NOT NULL,
    "replaced_by_id" UUID,
    "user_agent" TEXT,
    "ip_address" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_used_at" TIMESTAMPTZ(3),
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "revoked_at" TIMESTAMPTZ(3),

    CONSTRAINT "auth_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "verification_tokens" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "purpose" "VerificationPurpose" NOT NULL,
    "token_hash" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "consumed_at" TIMESTAMPTZ(3),

    CONSTRAINT "verification_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "courses" (
    "id" UUID NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "category" "CourseCategory" NOT NULL,
    "level" "Difficulty" NOT NULL,
    "language_code" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "is_published" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "courses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lessons" (
    "id" UUID NOT NULL,
    "course_id" UUID NOT NULL,
    "slug" TEXT NOT NULL,
    "unit" INTEGER NOT NULL,
    "position" INTEGER NOT NULL,
    "kind" "LessonKind" NOT NULL DEFAULT 'LESSON',
    "title" TEXT NOT NULL,
    "description" TEXT,
    "new_keys" TEXT[],
    "focus_keys" TEXT[],
    "target_wpm" INTEGER,
    "target_accuracy" DOUBLE PRECISION,
    "time_limit_seconds" INTEGER,
    "is_published" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "lessons_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "practice_exercises" (
    "id" UUID NOT NULL,
    "slug" TEXT,
    "lesson_id" UUID,
    "passage_id" UUID,
    "type" "ExerciseType" NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "language_code" TEXT NOT NULL,
    "difficulty" "Difficulty" NOT NULL DEFAULT 'BEGINNER',
    "config" JSONB NOT NULL,
    "position" INTEGER,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "practice_exercises_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "exercise_attempts" (
    "attempt_id" UUID NOT NULL,
    "exercise_id" UUID NOT NULL,
    "focus_keys" TEXT[],
    "difficulty_level" INTEGER NOT NULL DEFAULT 1,
    "passed" BOOLEAN NOT NULL,

    CONSTRAINT "exercise_attempts_pkey" PRIMARY KEY ("attempt_id")
);

-- CreateTable
CREATE TABLE "lesson_progress" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "lesson_id" UUID NOT NULL,
    "status" "LessonProgressStatus" NOT NULL DEFAULT 'IN_PROGRESS',
    "best_result_id" UUID,
    "started_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completed_at" TIMESTAMPTZ(3),

    CONSTRAINT "lesson_progress_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "daily_challenges" (
    "id" UUID NOT NULL,
    "period" "ChallengePeriod" NOT NULL DEFAULT 'DAILY',
    "starts_on" DATE NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "language_code" TEXT NOT NULL,
    "passage_id" UUID,
    "test_config" JSONB NOT NULL,
    "criteria" JSONB NOT NULL,
    "xp_reward" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "daily_challenges_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "challenge_attempts" (
    "attempt_id" UUID NOT NULL,
    "challenge_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "passed" BOOLEAN NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "challenge_attempts_pkey" PRIMARY KEY ("attempt_id","user_id")
);

-- CreateTable
CREATE TABLE "admin_audit_logs" (
    "id" UUID NOT NULL,
    "actor_id" UUID,
    "action" TEXT NOT NULL,
    "target_type" TEXT NOT NULL,
    "target_id" TEXT NOT NULL,
    "metadata" JSONB,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "admin_audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reported_content" (
    "id" UUID NOT NULL,
    "reporter_id" UUID,
    "target_type" "ReportTargetType" NOT NULL,
    "target_id" UUID NOT NULL,
    "reason" "ReportReason" NOT NULL,
    "details" TEXT,
    "status" "ReportStatus" NOT NULL DEFAULT 'OPEN',
    "resolved_by_id" UUID,
    "resolved_at" TIMESTAMPTZ(3),
    "resolution_note" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "reported_content_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "friendships" (
    "user_low_id" UUID NOT NULL,
    "user_high_id" UUID NOT NULL,
    "requester_id" UUID NOT NULL,
    "status" "FriendshipStatus" NOT NULL DEFAULT 'PENDING',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "responded_at" TIMESTAMPTZ(3),

    CONSTRAINT "friendships_pkey" PRIMARY KEY ("user_low_id","user_high_id")
);

-- CreateTable
CREATE TABLE "achievements" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "category" "AchievementCategory" NOT NULL,
    "criteria" JSONB NOT NULL,
    "target" INTEGER,
    "xp_reward" INTEGER NOT NULL DEFAULT 0,
    "is_secret" BOOLEAN NOT NULL DEFAULT false,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "achievements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_achievements" (
    "user_id" UUID NOT NULL,
    "achievement_id" UUID NOT NULL,
    "progress" INTEGER NOT NULL DEFAULT 0,
    "unlocked_at" TIMESTAMPTZ(3),

    CONSTRAINT "user_achievements_pkey" PRIMARY KEY ("user_id","achievement_id")
);

-- CreateTable
CREATE TABLE "leaderboard_snapshots" (
    "id" UUID NOT NULL,
    "board" TEXT NOT NULL,
    "scope" TEXT NOT NULL,
    "period" "LeaderboardPeriod" NOT NULL,
    "period_start" TIMESTAMPTZ(3) NOT NULL,
    "season_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "leaderboard_snapshots_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "leaderboard_entries" (
    "snapshot_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "rank" INTEGER NOT NULL,
    "score" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "leaderboard_entries_pkey" PRIMARY KEY ("snapshot_id","user_id")
);

-- CreateTable
CREATE TABLE "typing_tests" (
    "id" UUID NOT NULL,
    "mode" "TestMode" NOT NULL,
    "variant" "TestVariant" NOT NULL DEFAULT 'STANDARD',
    "language_code" TEXT NOT NULL,
    "duration_seconds" INTEGER,
    "word_count" INTEGER,
    "punctuation" BOOLEAN NOT NULL DEFAULT false,
    "numbers" BOOLEAN NOT NULL DEFAULT false,
    "seed" INTEGER,
    "word_set_id" UUID,
    "passage_id" UUID,
    "content" TEXT NOT NULL,
    "config_key" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "typing_tests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "typing_attempts" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "test_id" UUID NOT NULL,
    "context" "AttemptContext" NOT NULL,
    "status" "AttemptStatus" NOT NULL DEFAULT 'IN_PROGRESS',
    "integrity_status" "IntegrityStatus" NOT NULL DEFAULT 'PENDING',
    "integrity_flags" TEXT[],
    "started_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "completed_at" TIMESTAMPTZ(3),

    CONSTRAINT "typing_attempts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "typing_results" (
    "attempt_id" UUID NOT NULL,
    "wpm" DOUBLE PRECISION NOT NULL,
    "raw_wpm" DOUBLE PRECISION NOT NULL,
    "accuracy" DOUBLE PRECISION NOT NULL,
    "consistency" DOUBLE PRECISION NOT NULL,
    "correct_chars" INTEGER NOT NULL,
    "incorrect_chars" INTEGER NOT NULL,
    "extra_chars" INTEGER NOT NULL,
    "missed_chars" INTEGER NOT NULL,
    "duration_ms" INTEGER NOT NULL,
    "speed_samples" JSONB NOT NULL,
    "key_stats" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "typing_results_pkey" PRIMARY KEY ("attempt_id")
);

-- CreateTable
CREATE TABLE "attempt_replays" (
    "attempt_id" UUID NOT NULL,
    "format_version" INTEGER NOT NULL DEFAULT 1,
    "keystrokes" BYTEA NOT NULL,
    "retain_until" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "attempt_replays_pkey" PRIMARY KEY ("attempt_id")
);

-- CreateTable
CREATE TABLE "typing_errors" (
    "id" UUID NOT NULL,
    "attempt_id" UUID NOT NULL,
    "word_index" INTEGER NOT NULL,
    "expected_word" TEXT NOT NULL,
    "typed_word" TEXT NOT NULL,

    CONSTRAINT "typing_errors_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "key_performance" (
    "user_id" UUID NOT NULL,
    "day" DATE NOT NULL,
    "language_code" TEXT NOT NULL,
    "kind" "KeyStatKind" NOT NULL,
    "sequence" TEXT NOT NULL,
    "presses" INTEGER NOT NULL,
    "errors" INTEGER NOT NULL,
    "total_latency_ms" BIGINT NOT NULL,

    CONSTRAINT "key_performance_pkey" PRIMARY KEY ("user_id","day","language_code","kind","sequence")
);

-- CreateTable
CREATE TABLE "typing_goals" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "type" "GoalType" NOT NULL,
    "target_value" INTEGER NOT NULL,
    "period" "GoalPeriod" NOT NULL,
    "status" "GoalStatus" NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "achieved_at" TIMESTAMPTZ(3),
    "archived_at" TIMESTAMPTZ(3),

    CONSTRAINT "typing_goals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "personal_records" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "config_key" TEXT NOT NULL,
    "result_id" UUID NOT NULL,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "personal_records_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "seasons_number_key" ON "seasons"("number");

-- CreateIndex
CREATE INDEX "seasons_starts_at_idx" ON "seasons"("starts_at");

-- CreateIndex
CREATE INDEX "competition_ratings_season_id_rating_idx" ON "competition_ratings"("season_id", "rating" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "competition_ratings_user_id_season_id_key" ON "competition_ratings"("user_id", "season_id");

-- CreateIndex
CREATE UNIQUE INDEX "competitions_room_code_key" ON "competitions"("room_code");

-- CreateIndex
CREATE INDEX "competitions_status_visibility_created_at_idx" ON "competitions"("status", "visibility", "created_at");

-- CreateIndex
CREATE INDEX "competitions_season_id_ended_at_idx" ON "competitions"("season_id", "ended_at");

-- CreateIndex
CREATE INDEX "competitions_tournament_id_tournament_round_idx" ON "competitions"("tournament_id", "tournament_round");

-- CreateIndex
CREATE INDEX "competitions_host_id_idx" ON "competitions"("host_id");

-- CreateIndex
CREATE INDEX "competition_participants_user_id_joined_at_idx" ON "competition_participants"("user_id", "joined_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "competition_participants_competition_id_user_id_key" ON "competition_participants"("competition_id", "user_id");

-- CreateIndex
CREATE UNIQUE INDEX "competition_results_attempt_id_key" ON "competition_results"("attempt_id");

-- CreateIndex
CREATE UNIQUE INDEX "competition_results_participant_id_round_key" ON "competition_results"("participant_id", "round");

-- CreateIndex
CREATE INDEX "competition_invitations_invitee_id_status_idx" ON "competition_invitations"("invitee_id", "status");

-- CreateIndex
CREATE INDEX "competition_invitations_inviter_id_idx" ON "competition_invitations"("inviter_id");

-- CreateIndex
CREATE UNIQUE INDEX "competition_invitations_competition_id_invitee_id_key" ON "competition_invitations"("competition_id", "invitee_id");

-- CreateIndex
CREATE INDEX "matchmaking_records_user_id_queued_at_idx" ON "matchmaking_records"("user_id", "queued_at");

-- CreateIndex
CREATE INDEX "matchmaking_records_queued_at_idx" ON "matchmaking_records"("queued_at");

-- CreateIndex
CREATE INDEX "matchmaking_records_competition_id_idx" ON "matchmaking_records"("competition_id");

-- CreateIndex
CREATE UNIQUE INDEX "tournaments_slug_key" ON "tournaments"("slug");

-- CreateIndex
CREATE INDEX "tournaments_status_starts_at_idx" ON "tournaments"("status", "starts_at");

-- CreateIndex
CREATE INDEX "tournaments_created_by_id_idx" ON "tournaments"("created_by_id");

-- CreateIndex
CREATE INDEX "tournament_participants_user_id_idx" ON "tournament_participants"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "tournament_participants_tournament_id_user_id_key" ON "tournament_participants"("tournament_id", "user_id");

-- CreateIndex
CREATE UNIQUE INDEX "word_sets_slug_key" ON "word_sets"("slug");

-- CreateIndex
CREATE INDEX "word_sets_language_code_is_active_idx" ON "word_sets"("language_code", "is_active");

-- CreateIndex
CREATE INDEX "typing_passages_language_code_kind_is_active_idx" ON "typing_passages"("language_code", "kind", "is_active");

-- CreateIndex
CREATE INDEX "typing_passages_created_by_id_idx" ON "typing_passages"("created_by_id");

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "users_username_key" ON "users"("username");

-- CreateIndex
CREATE INDEX "auth_accounts_user_id_idx" ON "auth_accounts"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "auth_accounts_provider_provider_account_id_key" ON "auth_accounts"("provider", "provider_account_id");

-- CreateIndex
CREATE UNIQUE INDEX "auth_sessions_token_hash_key" ON "auth_sessions"("token_hash");

-- CreateIndex
CREATE UNIQUE INDEX "auth_sessions_replaced_by_id_key" ON "auth_sessions"("replaced_by_id");

-- CreateIndex
CREATE INDEX "auth_sessions_user_id_idx" ON "auth_sessions"("user_id");

-- CreateIndex
CREATE INDEX "auth_sessions_family_id_idx" ON "auth_sessions"("family_id");

-- CreateIndex
CREATE INDEX "auth_sessions_expires_at_idx" ON "auth_sessions"("expires_at");

-- CreateIndex
CREATE UNIQUE INDEX "verification_tokens_token_hash_key" ON "verification_tokens"("token_hash");

-- CreateIndex
CREATE INDEX "verification_tokens_user_id_purpose_idx" ON "verification_tokens"("user_id", "purpose");

-- CreateIndex
CREATE UNIQUE INDEX "courses_slug_key" ON "courses"("slug");

-- CreateIndex
CREATE INDEX "courses_language_code_is_published_position_idx" ON "courses"("language_code", "is_published", "position");

-- CreateIndex
CREATE UNIQUE INDEX "lessons_course_id_slug_key" ON "lessons"("course_id", "slug");

-- CreateIndex
CREATE UNIQUE INDEX "lessons_course_id_unit_position_key" ON "lessons"("course_id", "unit", "position");

-- CreateIndex
CREATE UNIQUE INDEX "practice_exercises_slug_key" ON "practice_exercises"("slug");

-- CreateIndex
CREATE INDEX "practice_exercises_lesson_id_position_idx" ON "practice_exercises"("lesson_id", "position");

-- CreateIndex
CREATE INDEX "practice_exercises_type_language_code_is_active_idx" ON "practice_exercises"("type", "language_code", "is_active");

-- CreateIndex
CREATE INDEX "practice_exercises_passage_id_idx" ON "practice_exercises"("passage_id");

-- CreateIndex
CREATE INDEX "exercise_attempts_exercise_id_idx" ON "exercise_attempts"("exercise_id");

-- CreateIndex
CREATE INDEX "lesson_progress_lesson_id_idx" ON "lesson_progress"("lesson_id");

-- CreateIndex
CREATE INDEX "lesson_progress_best_result_id_idx" ON "lesson_progress"("best_result_id");

-- CreateIndex
CREATE UNIQUE INDEX "lesson_progress_user_id_lesson_id_key" ON "lesson_progress"("user_id", "lesson_id");

-- CreateIndex
CREATE INDEX "daily_challenges_passage_id_idx" ON "daily_challenges"("passage_id");

-- CreateIndex
CREATE UNIQUE INDEX "daily_challenges_period_starts_on_key" ON "daily_challenges"("period", "starts_on");

-- CreateIndex
CREATE INDEX "challenge_attempts_challenge_id_user_id_idx" ON "challenge_attempts"("challenge_id", "user_id");

-- CreateIndex
CREATE INDEX "challenge_attempts_user_id_created_at_idx" ON "challenge_attempts"("user_id", "created_at");

-- CreateIndex
CREATE INDEX "admin_audit_logs_target_type_target_id_idx" ON "admin_audit_logs"("target_type", "target_id");

-- CreateIndex
CREATE INDEX "admin_audit_logs_actor_id_created_at_idx" ON "admin_audit_logs"("actor_id", "created_at");

-- CreateIndex
CREATE INDEX "admin_audit_logs_created_at_idx" ON "admin_audit_logs"("created_at");

-- CreateIndex
CREATE INDEX "reported_content_status_created_at_idx" ON "reported_content"("status", "created_at");

-- CreateIndex
CREATE INDEX "reported_content_target_type_target_id_idx" ON "reported_content"("target_type", "target_id");

-- CreateIndex
CREATE INDEX "reported_content_reporter_id_idx" ON "reported_content"("reporter_id");

-- CreateIndex
CREATE INDEX "reported_content_resolved_by_id_idx" ON "reported_content"("resolved_by_id");

-- CreateIndex
CREATE INDEX "friendships_user_high_id_status_idx" ON "friendships"("user_high_id", "status");

-- CreateIndex
CREATE INDEX "friendships_requester_id_idx" ON "friendships"("requester_id");

-- CreateIndex
CREATE UNIQUE INDEX "achievements_code_key" ON "achievements"("code");

-- CreateIndex
CREATE INDEX "user_achievements_user_id_unlocked_at_idx" ON "user_achievements"("user_id", "unlocked_at");

-- CreateIndex
CREATE INDEX "user_achievements_achievement_id_idx" ON "user_achievements"("achievement_id");

-- CreateIndex
CREATE INDEX "leaderboard_snapshots_season_id_idx" ON "leaderboard_snapshots"("season_id");

-- CreateIndex
CREATE UNIQUE INDEX "leaderboard_snapshots_board_scope_period_period_start_key" ON "leaderboard_snapshots"("board", "scope", "period", "period_start");

-- CreateIndex
CREATE INDEX "leaderboard_entries_snapshot_id_rank_idx" ON "leaderboard_entries"("snapshot_id", "rank");

-- CreateIndex
CREATE INDEX "leaderboard_entries_user_id_idx" ON "leaderboard_entries"("user_id");

-- CreateIndex
CREATE INDEX "typing_tests_config_key_idx" ON "typing_tests"("config_key");

-- CreateIndex
CREATE INDEX "typing_tests_word_set_id_idx" ON "typing_tests"("word_set_id");

-- CreateIndex
CREATE INDEX "typing_tests_passage_id_idx" ON "typing_tests"("passage_id");

-- CreateIndex
CREATE INDEX "typing_attempts_user_id_started_at_idx" ON "typing_attempts"("user_id", "started_at" DESC);

-- CreateIndex
CREATE INDEX "typing_attempts_user_id_status_completed_at_idx" ON "typing_attempts"("user_id", "status", "completed_at");

-- CreateIndex
CREATE INDEX "typing_attempts_integrity_status_completed_at_idx" ON "typing_attempts"("integrity_status", "completed_at");

-- CreateIndex
CREATE INDEX "typing_attempts_status_expires_at_idx" ON "typing_attempts"("status", "expires_at");

-- CreateIndex
CREATE INDEX "typing_attempts_test_id_idx" ON "typing_attempts"("test_id");

-- CreateIndex
CREATE UNIQUE INDEX "typing_attempts_id_user_id_key" ON "typing_attempts"("id", "user_id");

-- CreateIndex
CREATE INDEX "attempt_replays_retain_until_idx" ON "attempt_replays"("retain_until");

-- CreateIndex
CREATE INDEX "typing_errors_attempt_id_idx" ON "typing_errors"("attempt_id");

-- CreateIndex
CREATE INDEX "typing_goals_user_id_status_idx" ON "typing_goals"("user_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "personal_records_result_id_key" ON "personal_records"("result_id");

-- CreateIndex
CREATE UNIQUE INDEX "personal_records_user_id_config_key_key" ON "personal_records"("user_id", "config_key");

-- AddForeignKey
ALTER TABLE "competition_ratings" ADD CONSTRAINT "competition_ratings_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "competition_ratings" ADD CONSTRAINT "competition_ratings_season_id_fkey" FOREIGN KEY ("season_id") REFERENCES "seasons"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "competitions" ADD CONSTRAINT "competitions_host_id_fkey" FOREIGN KEY ("host_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "competitions" ADD CONSTRAINT "competitions_language_code_fkey" FOREIGN KEY ("language_code") REFERENCES "languages"("code") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "competitions" ADD CONSTRAINT "competitions_season_id_fkey" FOREIGN KEY ("season_id") REFERENCES "seasons"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "competitions" ADD CONSTRAINT "competitions_tournament_id_fkey" FOREIGN KEY ("tournament_id") REFERENCES "tournaments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "competition_participants" ADD CONSTRAINT "competition_participants_competition_id_fkey" FOREIGN KEY ("competition_id") REFERENCES "competitions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "competition_participants" ADD CONSTRAINT "competition_participants_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "competition_results" ADD CONSTRAINT "competition_results_participant_id_fkey" FOREIGN KEY ("participant_id") REFERENCES "competition_participants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "competition_results" ADD CONSTRAINT "competition_results_attempt_id_fkey" FOREIGN KEY ("attempt_id") REFERENCES "typing_attempts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "competition_invitations" ADD CONSTRAINT "competition_invitations_competition_id_fkey" FOREIGN KEY ("competition_id") REFERENCES "competitions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "competition_invitations" ADD CONSTRAINT "competition_invitations_inviter_id_fkey" FOREIGN KEY ("inviter_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "competition_invitations" ADD CONSTRAINT "competition_invitations_invitee_id_fkey" FOREIGN KEY ("invitee_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "matchmaking_records" ADD CONSTRAINT "matchmaking_records_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "matchmaking_records" ADD CONSTRAINT "matchmaking_records_competition_id_fkey" FOREIGN KEY ("competition_id") REFERENCES "competitions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tournaments" ADD CONSTRAINT "tournaments_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tournament_participants" ADD CONSTRAINT "tournament_participants_tournament_id_fkey" FOREIGN KEY ("tournament_id") REFERENCES "tournaments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tournament_participants" ADD CONSTRAINT "tournament_participants_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "word_sets" ADD CONSTRAINT "word_sets_language_code_fkey" FOREIGN KEY ("language_code") REFERENCES "languages"("code") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "typing_passages" ADD CONSTRAINT "typing_passages_language_code_fkey" FOREIGN KEY ("language_code") REFERENCES "languages"("code") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "typing_passages" ADD CONSTRAINT "typing_passages_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_profiles" ADD CONSTRAINT "user_profiles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_settings" ADD CONSTRAINT "user_settings_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_settings" ADD CONSTRAINT "user_settings_default_language_code_fkey" FOREIGN KEY ("default_language_code") REFERENCES "languages"("code") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_preferences" ADD CONSTRAINT "user_preferences_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "auth_accounts" ADD CONSTRAINT "auth_accounts_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "auth_sessions" ADD CONSTRAINT "auth_sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "auth_sessions" ADD CONSTRAINT "auth_sessions_replaced_by_id_fkey" FOREIGN KEY ("replaced_by_id") REFERENCES "auth_sessions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "verification_tokens" ADD CONSTRAINT "verification_tokens_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "courses" ADD CONSTRAINT "courses_language_code_fkey" FOREIGN KEY ("language_code") REFERENCES "languages"("code") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lessons" ADD CONSTRAINT "lessons_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "practice_exercises" ADD CONSTRAINT "practice_exercises_lesson_id_fkey" FOREIGN KEY ("lesson_id") REFERENCES "lessons"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "practice_exercises" ADD CONSTRAINT "practice_exercises_passage_id_fkey" FOREIGN KEY ("passage_id") REFERENCES "typing_passages"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "practice_exercises" ADD CONSTRAINT "practice_exercises_language_code_fkey" FOREIGN KEY ("language_code") REFERENCES "languages"("code") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exercise_attempts" ADD CONSTRAINT "exercise_attempts_attempt_id_fkey" FOREIGN KEY ("attempt_id") REFERENCES "typing_attempts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exercise_attempts" ADD CONSTRAINT "exercise_attempts_exercise_id_fkey" FOREIGN KEY ("exercise_id") REFERENCES "practice_exercises"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lesson_progress" ADD CONSTRAINT "lesson_progress_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lesson_progress" ADD CONSTRAINT "lesson_progress_lesson_id_fkey" FOREIGN KEY ("lesson_id") REFERENCES "lessons"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lesson_progress" ADD CONSTRAINT "lesson_progress_best_result_id_fkey" FOREIGN KEY ("best_result_id") REFERENCES "typing_results"("attempt_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "daily_challenges" ADD CONSTRAINT "daily_challenges_language_code_fkey" FOREIGN KEY ("language_code") REFERENCES "languages"("code") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "daily_challenges" ADD CONSTRAINT "daily_challenges_passage_id_fkey" FOREIGN KEY ("passage_id") REFERENCES "typing_passages"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "challenge_attempts" ADD CONSTRAINT "challenge_attempts_attempt_id_user_id_fkey" FOREIGN KEY ("attempt_id", "user_id") REFERENCES "typing_attempts"("id", "user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "challenge_attempts" ADD CONSTRAINT "challenge_attempts_challenge_id_fkey" FOREIGN KEY ("challenge_id") REFERENCES "daily_challenges"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "challenge_attempts" ADD CONSTRAINT "challenge_attempts_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "admin_audit_logs" ADD CONSTRAINT "admin_audit_logs_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reported_content" ADD CONSTRAINT "reported_content_reporter_id_fkey" FOREIGN KEY ("reporter_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reported_content" ADD CONSTRAINT "reported_content_resolved_by_id_fkey" FOREIGN KEY ("resolved_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "friendships" ADD CONSTRAINT "friendships_user_low_id_fkey" FOREIGN KEY ("user_low_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "friendships" ADD CONSTRAINT "friendships_user_high_id_fkey" FOREIGN KEY ("user_high_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "friendships" ADD CONSTRAINT "friendships_requester_id_fkey" FOREIGN KEY ("requester_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_achievements" ADD CONSTRAINT "user_achievements_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_achievements" ADD CONSTRAINT "user_achievements_achievement_id_fkey" FOREIGN KEY ("achievement_id") REFERENCES "achievements"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leaderboard_snapshots" ADD CONSTRAINT "leaderboard_snapshots_season_id_fkey" FOREIGN KEY ("season_id") REFERENCES "seasons"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leaderboard_entries" ADD CONSTRAINT "leaderboard_entries_snapshot_id_fkey" FOREIGN KEY ("snapshot_id") REFERENCES "leaderboard_snapshots"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leaderboard_entries" ADD CONSTRAINT "leaderboard_entries_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "typing_tests" ADD CONSTRAINT "typing_tests_language_code_fkey" FOREIGN KEY ("language_code") REFERENCES "languages"("code") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "typing_tests" ADD CONSTRAINT "typing_tests_word_set_id_fkey" FOREIGN KEY ("word_set_id") REFERENCES "word_sets"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "typing_tests" ADD CONSTRAINT "typing_tests_passage_id_fkey" FOREIGN KEY ("passage_id") REFERENCES "typing_passages"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "typing_attempts" ADD CONSTRAINT "typing_attempts_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "typing_attempts" ADD CONSTRAINT "typing_attempts_test_id_fkey" FOREIGN KEY ("test_id") REFERENCES "typing_tests"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "typing_results" ADD CONSTRAINT "typing_results_attempt_id_fkey" FOREIGN KEY ("attempt_id") REFERENCES "typing_attempts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attempt_replays" ADD CONSTRAINT "attempt_replays_attempt_id_fkey" FOREIGN KEY ("attempt_id") REFERENCES "typing_attempts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "typing_errors" ADD CONSTRAINT "typing_errors_attempt_id_fkey" FOREIGN KEY ("attempt_id") REFERENCES "typing_attempts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "key_performance" ADD CONSTRAINT "key_performance_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "key_performance" ADD CONSTRAINT "key_performance_language_code_fkey" FOREIGN KEY ("language_code") REFERENCES "languages"("code") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "typing_goals" ADD CONSTRAINT "typing_goals_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "personal_records" ADD CONSTRAINT "personal_records_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "personal_records" ADD CONSTRAINT "personal_records_result_id_fkey" FOREIGN KEY ("result_id") REFERENCES "typing_results"("attempt_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ---------------------------------------------------------------------------
-- CHECK constraints (hand-written: Prisma cannot express them).
-- Rationale for each: docs/DATABASE.md §11.
-- ---------------------------------------------------------------------------

-- Typing
ALTER TABLE "typing_tests" ADD CONSTRAINT "typing_tests_mode_shape" CHECK (
  ("mode" <> 'TIME' OR "duration_seconds" IS NOT NULL) AND
  ("mode" <> 'WORDS' OR "word_count" IS NOT NULL)
);
ALTER TABLE "typing_tests" ADD CONSTRAINT "typing_tests_positive_sizes" CHECK (
  ("duration_seconds" IS NULL OR "duration_seconds" > 0) AND
  ("word_count" IS NULL OR "word_count" > 0) AND
  ("seed" IS NULL OR "seed" >= 0)
);
ALTER TABLE "typing_attempts" ADD CONSTRAINT "typing_attempts_completed_after_start" CHECK (
  "completed_at" IS NULL OR "completed_at" >= "started_at"
);
ALTER TABLE "typing_results" ADD CONSTRAINT "typing_results_ranges" CHECK (
  "accuracy" BETWEEN 0 AND 100 AND
  "consistency" BETWEEN 0 AND 100 AND
  "wpm" >= 0 AND "raw_wpm" >= 0 AND
  "correct_chars" >= 0 AND "incorrect_chars" >= 0 AND
  "extra_chars" >= 0 AND "missed_chars" >= 0 AND
  "duration_ms" > 0
);
ALTER TABLE "key_performance" ADD CONSTRAINT "key_performance_counts" CHECK (
  "presses" >= 0 AND "errors" >= 0 AND "errors" <= "presses" AND "total_latency_ms" >= 0
);
ALTER TABLE "typing_goals" ADD CONSTRAINT "typing_goals_target_positive" CHECK ("target_value" > 0);

-- Learning
ALTER TABLE "lessons" ADD CONSTRAINT "lessons_targets" CHECK (
  ("target_accuracy" IS NULL OR "target_accuracy" BETWEEN 0 AND 100) AND
  ("target_wpm" IS NULL OR "target_wpm" > 0) AND
  ("time_limit_seconds" IS NULL OR "time_limit_seconds" > 0) AND
  "unit" >= 1 AND "position" >= 1
);

-- Competition
ALTER TABLE "competitions" ADD CONSTRAINT "competitions_ranked_has_season" CHECK (
  "type" <> 'RANKED' OR "season_id" IS NOT NULL
);
ALTER TABLE "competitions" ADD CONSTRAINT "competitions_round_count" CHECK ("round_count" BETWEEN 1 AND 9);
ALTER TABLE "competitions" ADD CONSTRAINT "competitions_ended_after_start" CHECK (
  "ended_at" IS NULL OR "started_at" IS NULL OR "ended_at" >= "started_at"
);
ALTER TABLE "competition_results" ADD CONSTRAINT "competition_results_round_place" CHECK (
  "round" >= 1 AND ("place" IS NULL OR "place" >= 1)
);
ALTER TABLE "seasons" ADD CONSTRAINT "seasons_valid_range" CHECK ("ends_at" > "starts_at");
ALTER TABLE "tournaments" ADD CONSTRAINT "tournaments_valid_range" CHECK (
  "ends_at" IS NULL OR "starts_at" IS NULL OR "ends_at" > "starts_at"
);

-- Social
ALTER TABLE "friendships" ADD CONSTRAINT "friendships_canonical_pair" CHECK (
  "user_low_id" < "user_high_id" AND "requester_id" IN ("user_low_id", "user_high_id")
);

-- Identity
ALTER TABLE "user_profiles" ADD CONSTRAINT "user_profiles_xp_non_negative" CHECK ("xp" >= 0);
ALTER TABLE "user_profiles" ADD CONSTRAINT "user_profiles_country_code" CHECK (
  "country_code" IS NULL OR "country_code" ~ '^[A-Z]{2}$'
);
