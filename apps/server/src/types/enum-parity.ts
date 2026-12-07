/**
 * Compile-time guard: the enum value lists exposed by @typinglab/shared must match the
 * Prisma enums exactly. If either side changes without the other, `tsc` fails here.
 */
import type * as Shared from "@typinglab/shared";

import type * as Db from "../generated/prisma/enums.js";

type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;
type Assert<T extends true> = T;

export type EnumParity = [
  Assert<Same<Shared.UserRole, Db.UserRole>>,
  Assert<Same<Shared.ProfileVisibility, Db.ProfileVisibility>>,
  Assert<Same<Shared.UserStatus, Db.UserStatus>>,
  Assert<Same<Shared.ReportTargetType, Db.ReportTargetType>>,
  Assert<Same<Shared.ReportReason, Db.ReportReason>>,
  Assert<Same<Shared.ReportStatus, Db.ReportStatus>>,
  Assert<Same<Shared.ChallengePeriod, Db.ChallengePeriod>>,
  Assert<Same<Shared.TestMode, Db.TestMode>>,
  Assert<Same<Shared.TestVariant, Db.TestVariant>>,
  Assert<Same<Shared.AttemptContext, Db.AttemptContext>>,
  Assert<Same<Shared.AttemptStatus, Db.AttemptStatus>>,
  Assert<Same<Shared.Difficulty, Db.Difficulty>>,
  Assert<Same<Shared.ExerciseType, Db.ExerciseType>>,
  Assert<Same<Shared.CourseCategory, Db.CourseCategory>>,
  Assert<Same<Shared.LessonKind, Db.LessonKind>>,
  Assert<Same<Shared.PassageKind, Db.PassageKind>>,
  Assert<Same<Shared.TextDirection, Db.TextDirection>>,
  Assert<Same<(typeof Shared.EXAM_ERROR_MODES)[number], Db.ExamErrorMode>>,
  Assert<Same<(typeof Shared.EXAM_SPEED_BASES)[number], Db.ExamSpeedBasis>>,
  Assert<Same<Shared.CompetitionType, Db.CompetitionType>>,
  Assert<Same<Shared.CompetitionStatus, Db.CompetitionStatus>>,
  Assert<Same<Shared.CompetitionVisibility, Db.CompetitionVisibility>>,
  Assert<Same<Shared.ParticipantStatus, Db.ParticipantStatus>>,
  Assert<Same<Shared.MatchmakingOutcome, Db.MatchmakingOutcome>>,
  Assert<Same<Shared.AchievementCategory, Db.AchievementCategory>>,
  Assert<Same<Shared.ThemePreference, Db.ThemePreference>>,
  Assert<Same<Shared.CaretStyle, Db.CaretStyle>>,
  Assert<Same<Shared.TextSize, Db.TextSize>>,
  Assert<Same<Shared.BoardMode, Db.BoardMode>>,
];
