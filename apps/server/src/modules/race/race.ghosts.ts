import { GHOST_LIST_MAX, type LanguageCode, type RaceGhost } from "@typinglab/shared";

import { Prisma } from "../../generated/prisma/client.js";
import { prisma } from "../../services/database.js";
import { friendIds } from "../social/social.repository.js";
import { NOT_IMPORTED } from "../tests/tests.repository.js";

/**
 * Runs that can be raced as a ghost: verified races, and standard tests long enough to say
 * how someone types (a 15-second burst doesn't). A player's best race is used when they have
 * one, otherwise their best test.
 */
const replayable = (language: LanguageCode) => Prisma.sql`
  a.status = 'COMPLETED' AND a.integrity_status = 'VERIFIED' AND ${NOT_IMPORTED}
  AND t.language_code = ${language}
  AND jsonb_array_length(r.speed_samples::jsonb) > 0
  AND (
    a.context = 'COMPETITION'
    OR (
      a.context = 'TEST' AND t.variant = 'STANDARD' AND NOT t.punctuation AND NOT t.numbers
      AND ((t.mode = 'TIME' AND t.duration_seconds >= 30) OR (t.mode = 'WORDS' AND t.word_count >= 25))
    )
  )`;

const best = Prisma.sql`
  FROM typing_attempts a
  JOIN typing_tests t ON t.id = a.test_id
  JOIN typing_results r ON r.attempt_id = a.id`;
const bestFirst = Prisma.sql`(a.context = 'COMPETITION') DESC, r.wpm DESC, a.completed_at ASC`;

/** The attempt behind a player's ghost in the language; null when they have none yet. */
export async function ghostAttemptOf(
  userId: string,
  language: LanguageCode,
): Promise<string | null> {
  const rows = await prisma.$queryRaw<{ id: string }[]>`
    SELECT a.id ${best}
    WHERE a.user_id = ${userId}::uuid AND ${replayable(language)}
    ORDER BY ${bestFirst} LIMIT 1`;
  return rows[0]?.id ?? null;
}

interface GhostRow {
  username: string;
  display_name: string;
  avatar_url: string | null;
  wpm: number;
  friend: boolean;
}

/**
 * Ghosts to pick from: the player's friends first, then the fastest typists in the language.
 * Follows each player's settings: profiles must be visible to the viewer, and only friends
 * are listed when someone stays off the leaderboards. Blocks (either way) hide a player.
 */
export async function listGhosts(
  viewerId: string | undefined,
  language: LanguageCode,
): Promise<RaceGhost[]> {
  const friends = viewerId ? await friendIds(viewerId) : [];
  const isFriend = Prisma.sql`x.user_id = ANY(${friends}::uuid[])`;
  const others = viewerId
    ? Prisma.sql`AND x.user_id <> ${viewerId}::uuid AND NOT EXISTS (
        SELECT 1 FROM friendships f WHERE f.status = 'BLOCKED'
          AND f.user_low_id = LEAST(x.user_id, ${viewerId}::uuid)
          AND f.user_high_id = GREATEST(x.user_id, ${viewerId}::uuid))`
    : Prisma.empty;
  const rows = await prisma.$queryRaw<GhostRow[]>`
    WITH x AS (
      SELECT DISTINCT ON (a.user_id) a.user_id, r.wpm ${best}
      WHERE ${replayable(language)}
      ORDER BY a.user_id, ${bestFirst}
    )
    SELECT u.username, p.display_name, p.avatar_url, x.wpm::float8 AS wpm, ${isFriend} AS friend
    FROM x
    JOIN users u ON u.id = x.user_id AND u.status = 'ACTIVE' AND NOT u.is_guest
    JOIN user_profiles p ON p.user_id = x.user_id
    LEFT JOIN user_preferences s ON s.user_id = x.user_id
    WHERE (
        (${isFriend} AND p.visibility <> 'PRIVATE')
        OR (p.visibility = 'PUBLIC' AND COALESCE(s.show_on_leaderboards, true))
      ) ${others}
    ORDER BY friend DESC, x.wpm DESC, u.username
    LIMIT ${GHOST_LIST_MAX}`;
  return rows.map((row) => ({
    username: row.username,
    displayName: row.display_name,
    avatarUrl: row.avatar_url,
    wpm: Math.round(row.wpm),
    friend: row.friend,
  }));
}
