# Rankings, achievements and social features

Phase 12 adds competitive progression: a skill rating for ranked races, leaderboards,
achievements, friends, blocking and reporting, and public profiles. This document explains
the rules and the reasons behind them.

| Area | Rules (pure, tested) | Server |
| --- | --- | --- |
| Rating | `packages/shared/src/rating/elo.ts` | `apps/server/src/modules/rating` |
| Race placings | `packages/shared/src/race/ranking.ts` | `modules/race` |
| Achievements | `packages/shared/src/achievements/catalogue.ts` | `modules/achievements/achievements.engine.ts` |
| Leaderboards | `packages/shared/src/contracts/leaderboards.ts` | `modules/leaderboard` |
| Social | `packages/shared/src/contracts/social.ts` | `modules/social`, `modules/users/users.overview.ts` |

## 1. Skill rating

### Which races are rated

Only **ranked** races are rated. A race is ranked when matchmaking created it during an
active season: quick match (`/race` → "Find a match") makes a `RANKED` competition linked
to that season. Private rooms and open public rooms are never rated, so nobody can farm
rating against friends or alternate accounts in a room they control. If no season is
active, matches are created as unrated `QUICK` races.

### The formula (multiplayer Elo)

A race of N players is scored as every pair of players playing one game against each
other. For player *i* with rating *Rᵢ*:

```
expected(i vs j) = 1 / (1 + 10^((Rj − Ri) / 400))
score(i vs j)    = 1 if i placed above j, 0.5 if level, 0 if below
change(i)        = K × Σⱼ (score − expected) / (N − 1)
```

Dividing by N − 1 keeps one race worth about one game, whatever the number of players.

| Setting | Value | Why |
| --- | --- | --- |
| Starting rating | 1500 | Conventional Elo midpoint |
| K, first 10 rated races | 40 | New players move quickly to their real level |
| K, afterwards | 24 | Established ratings are stable |
| Floor | 100 | A rating never goes to zero or below |
| Rounding | 0.1 | Stored and shown to one decimal |

### Wins, losses and draws

- **Win:** placing above an opponent scores 1 against them. Beating a stronger player gains
  more than beating a weaker one: two players at 1500 move ±20 with K = 40, but a 1500
  player who beats a 1700 player gains about 30.
- **Loss:** placing below an opponent scores 0 against them. Losing to a much stronger
  player costs little; losing to a much weaker one costs a lot.
- **Draw:** two players with exactly the same result (both finished at the same net wpm
  and accuracy, or both unfinished with the same correct characters and accuracy) share
  a place and score 0.5 against each other. A draw between equals changes nothing; a draw
  against a stronger player gains a little.
- **Left, did not finish, or unverified:** an unplaced player loses to everyone who
  placed. Two unplaced players are not compared. Leaving a race you are losing is
  therefore never better than finishing it.

### Exactly once

A race's rating update runs in one database transaction that first **claims** the race:

```sql
UPDATE competitions SET rated_at = now()
WHERE id = $1 AND status = 'COMPLETED' AND type = 'RANKED'
  AND rated_at IS NULL AND season_id IS NOT NULL
RETURNING season_id
```

Only one caller can set `rated_at`; any other caller (a retry, a duplicate event, a
second server process) gets no row back and changes nothing. In the same transaction the
players' season rating rows are locked (`SELECT … FOR UPDATE`, ordered by user id, so two
races finishing at once cannot deadlock or lose an update), the changes are applied, and
each participant's `rating_before` / `rating_after` is written. If anything fails the
whole transaction rolls back, including the claim, so the race can be rated later.

Players see their new rating and the change on the race results screen, in their race
history and on their profile. Tiers are derived from the rating, never stored: Bronze
(below 1200), Silver (1200), Gold (1400), Platinum (1600), Diamond (1800), Master (2000).

## 2. Leaderboards

| Board | Ranks by | Filters |
| --- | --- | --- |
| **Speed** (`GET /leaderboards/speed`) | Best verified net wpm per player; ties go to whoever reached it first | period, test mode (time/words) and length, language, scope |
| **Multiplayer** (`GET /leaderboards/races`) | Wins, then win rate, races, average wpm | period, competition type (all, ranked, quick, private), language, scope |
| **Rating** (`GET /leaderboards/rating`) | Season rating | season, scope |
| **Personal** (`GET /leaderboards/me`) | The viewer's rank on the main boards | — |

- **Periods** are UTC calendar periods: today, this week (from Monday), this month, or all
  time. Weekly and monthly boards are the speed and race boards filtered by period.
- **Scope:** global, or friends (the viewer and their friends; ranks are recounted within
  the group).
- **Speed boards** only count verified results from standard tests (no punctuation,
  numbers or challenge variants), so everyone on a board took the same kind of test.
- **Who appears:** active accounts that haven't turned off "show me on leaderboards".
  Players with no results in the period simply aren't on the board.

### Consistent and efficient

Each board's full ranking is computed by **one SQL query** with an explicit, total order
(every tiebreak down to the user id), then cached in memory for 60 seconds per filter
combination. Every page of a board, the viewer's own row ("your rank") and the friends view
are all read from that one snapshot, so a page and "your rank" can never disagree, and paging
never skips or repeats a player. Boards are at most a minute old (the response says when
it was computed).

The queries use indexes added for them: `typing_attempts (context, integrity_status,
status, completed_at)` for the speed board, `competitions (status, ended_at)` for race
boards, and the existing `competition_ratings (season_id, rating)` for ratings. At much
larger scale the snapshot moves to Redis sorted sets or the existing
`leaderboard_snapshots` tables, without changing the API.

## 3. Achievements

The catalogue is code (`ACHIEVEMENT_CATALOGUE` in `@typinglab/shared`) and is copied into
the `achievements` table by the seed and at server start. Each achievement has a rule and
a target:

| Group | Achievements |
| --- | --- |
| Firsts | First steps (first test), Off the line (first race), New record (first personal best) |
| Speed | Fifty, Seventy-five, Century (50/75/100 wpm in a test of 15 s or more), and one secret |
| Accuracy | Sharp (95%), Precise (98%), Clean sheet (100%), each with a minimum of correct characters |
| Consistency | Steady hands (80% for 30 s), Metronome (90% for 60 s) |
| Streaks | Warming up, One week, Three weeks (3, 7, 21 days in a row) |
| Volume | Hundred club (100 tests) |
| Competition | First win, Ten wins, Podium ×5 |

- **Only verified results count.** Flagged tests and unverified race results never
  progress an achievement.
- **Streaks** count calendar days in the user's own time zone (their preference) with at
  least one verified test. A streak survives until a whole day is missed.
- **A race win** needs at least one other player who placed; a podium needs three or more
  players.
- **Unlocked once.** Progress is written with `INSERT … ON CONFLICT`. An achievement unlocks
  with a conditional `UPDATE … WHERE unlocked_at IS NULL AND progress >= target`, and XP is
  added only when that update changed a row. Repeating an event can never unlock twice or
  award XP twice. Race achievements run once per race, after its results are stored.
- Unlocks are returned with the test result, shown on the result screen, on
  `/achievements` and on the public profile.

## 4. Social features

### Friends

- One row per pair of users (`friendships`, keyed by the two ids in a fixed order), so two
  people can never hold two conflicting relationships.
- Sending a request to someone who has already sent you one accepts theirs.
- Requests respect the recipient's "allow friend requests" preference.
- Requests are rate limited per client (60 an hour).

### Blocking

A block replaces any friendship or pending request between the two users. Afterwards:

- neither can see the other's profile or race history, and errors say "not found", so a
  blocked user can't tell they were blocked;
- neither can send the other a friend request;
- they are never matched together, and neither can join a room the other is in
  (a quick public race also skips a room that holds someone either of them blocked);
- only the person who placed the block can lift it.

### Reports

`POST /reports` sends a user, or one of their results or races, to the moderation queue
(`reported_content`). The result or race must belong to the reported user. A reporter has
at most one open report per target; repeating it is accepted without creating another.
Reports are rate limited (10 an hour per client).

### Public profiles

`/u/:username` shows the public identity, stats from verified results only, season rating
and tier, personal bests, unlocked achievements, shared result cards and competition
history. Profile visibility (public, friends only, private) and blocks apply to every part
of it. Shareable result cards are the existing `/r/:id` pages: a player chooses which
results to share.

### No chat

There is deliberately no chat. Races, friends and profiles work without it, and chat would
need moderation, rate limiting and abuse handling to be safe. If chat is added later it
must come with those controls, and blocks must apply to it.
