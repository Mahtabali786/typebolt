/**
 * Enum values exposed by the API. They mirror the Prisma enums one-to-one; the server
 * fails to compile if they drift (see apps/server/src/types/enum-parity.ts).
 */

export const USER_ROLES = ["USER", "MODERATOR", "ADMIN"] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const PROFILE_VISIBILITIES = ["PUBLIC", "FRIENDS", "PRIVATE"] as const;
export type ProfileVisibility = (typeof PROFILE_VISIBILITIES)[number];

export const TEST_MODES = ["TIME", "WORDS", "QUOTE", "CODE", "CUSTOM"] as const;
export type TestMode = (typeof TEST_MODES)[number];

export const TEST_VARIANTS = [
  "STANDARD",
  "DIFFICULT_WORDS",
  "LONG_WORDS",
  "REVERSE",
  "MEMORY",
  "BLIND",
  "NO_BACKSPACE",
  "ALTERNATING_HANDS",
  "NUMPAD",
  "CAPITALIZATION",
] as const;
export type TestVariant = (typeof TEST_VARIANTS)[number];

export const ATTEMPT_CONTEXTS = [
  "TEST",
  "PRACTICE",
  "LESSON",
  "CHALLENGE",
  "COMPETITION",
  "EXAM",
] as const;
export type AttemptContext = (typeof ATTEMPT_CONTEXTS)[number];

export const ATTEMPT_STATUSES = ["IN_PROGRESS", "COMPLETED", "ABANDONED", "INVALIDATED"] as const;
export type AttemptStatus = (typeof ATTEMPT_STATUSES)[number];

export const DIFFICULTIES = ["BEGINNER", "INTERMEDIATE", "ADVANCED"] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];

export const EXERCISE_TYPES = [
  "WEAK_KEYS",
  "MISTAKE_PATTERNS",
  "KEY_DRILL",
  "WORDS",
  "PASSAGE",
  "STAMINA",
  "NUMPAD",
  "CODE",
  "PUNCTUATION",
  "NUMBERS",
  "CAPITALIZATION",
  "SPEED",
  "ACCURACY",
  "COORDINATION",
  "DAILY",
] as const;
export type ExerciseType = (typeof EXERCISE_TYPES)[number];

export const COURSE_CATEGORIES = [
  "TOUCH_TYPING",
  "SPEED_BUILDING",
  "PUNCTUATION_NUMBERS",
  "CODE",
  "DATA_ENTRY",
  "TRANSCRIPTION",
  "JOB_EXAM",
  "NUMPAD",
  "LONG_FORM",
  "MULTILINGUAL",
] as const;
export type CourseCategory = (typeof COURSE_CATEGORIES)[number];

export const LESSON_KINDS = ["LESSON", "CHECKPOINT", "EXAM"] as const;
export type LessonKind = (typeof LESSON_KINDS)[number];

export const PASSAGE_KINDS = ["QUOTE", "PARAGRAPH", "CODE", "TRANSCRIPTION", "DATA_ENTRY"] as const;
export type PassageKind = (typeof PASSAGE_KINDS)[number];

export const TEXT_DIRECTIONS = ["LTR", "RTL"] as const;
export type TextDirection = (typeof TEXT_DIRECTIONS)[number];

export const COMPETITION_TYPES = ["RANKED", "QUICK", "PRIVATE", "TOURNAMENT"] as const;
export type CompetitionType = (typeof COMPETITION_TYPES)[number];

export const COMPETITION_STATUSES = ["LOBBY", "IN_PROGRESS", "COMPLETED", "CANCELLED"] as const;
export type CompetitionStatus = (typeof COMPETITION_STATUSES)[number];

export const COMPETITION_VISIBILITIES = ["LINK", "FRIENDS", "PUBLIC"] as const;
export type CompetitionVisibility = (typeof COMPETITION_VISIBILITIES)[number];

export const PARTICIPANT_STATUSES = ["JOINED", "FINISHED", "DNF", "LEFT"] as const;
export type ParticipantStatus = (typeof PARTICIPANT_STATUSES)[number];

export const MATCHMAKING_OUTCOMES = ["MATCHED", "CANCELLED", "TIMED_OUT"] as const;
export type MatchmakingOutcome = (typeof MATCHMAKING_OUTCOMES)[number];

export const ACHIEVEMENT_CATEGORIES = [
  "SPEED",
  "ACCURACY",
  "CONSISTENCY",
  "STREAK",
  "PRACTICE",
  "ACADEMY",
  "COMPETITION",
  "SOCIAL",
] as const;
export type AchievementCategory = (typeof ACHIEVEMENT_CATEGORIES)[number];

export const THEME_PREFERENCES = ["LIGHT", "DARK", "SYSTEM"] as const;
export type ThemePreference = (typeof THEME_PREFERENCES)[number];

export const CARET_STYLES = ["UNDERLINE", "BAR", "BLOCK"] as const;
export type CaretStyle = (typeof CARET_STYLES)[number];

export const TEXT_SIZES = ["SMALL", "MEDIUM", "LARGE"] as const;
export type TextSize = (typeof TEXT_SIZES)[number];

export const BOARD_MODES = ["GUIDE", "HEAT", "MINIMAL", "OFF"] as const;
export type BoardMode = (typeof BOARD_MODES)[number];

export const USER_STATUSES = ["ACTIVE", "SUSPENDED", "DELETED"] as const;
export type UserStatus = (typeof USER_STATUSES)[number];

export const REPORT_TARGET_TYPES = ["USER", "PASSAGE", "ATTEMPT", "COMPETITION"] as const;
export type ReportTargetType = (typeof REPORT_TARGET_TYPES)[number];

/** Every reason a report can carry (players choose from `REPORT_REASONS`, a subset). */
export const ALL_REPORT_REASONS = [
  "CHEATING",
  "OFFENSIVE_CONTENT",
  "HARASSMENT",
  "SPAM",
  "INCORRECT_CONTENT",
  "OTHER",
] as const;
export type ReportReason = (typeof ALL_REPORT_REASONS)[number];

export const REPORT_STATUSES = ["OPEN", "REVIEWING", "RESOLVED", "DISMISSED"] as const;
export type ReportStatus = (typeof REPORT_STATUSES)[number];

export const CHALLENGE_PERIODS = ["DAILY", "WEEKLY"] as const;
export type ChallengePeriod = (typeof CHALLENGE_PERIODS)[number];
