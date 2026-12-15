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

## 3. Achievements, rewards and progression

The catalogue is code (`ACHIEVEMENT_CATALOGUE` in `@typinglab/shared`) and is copied into
the `achievements` table by the seed and at server start. Each entry has a rule, a target
and its artwork: a **kind** (badge, trophy, medal, or the one crown), a **rarity** (common,
uncommon, rare, epic, legendary, mythic), a trophy **metal** (bronze, silver, gold,
platinum, diamond, legendary), a symbol and a short engraving. The web draws every reward
from these in SVG (`features/achievements/components/reward-art.tsx`); no two look alike.

| Group | Rewards |
| --- | --- |
| Speed (trophies) | 30, 50, 75, 100, 125 wpm; 150 and 200 wpm are secret |
| Accuracy (badges) | 95%, 98%, 100% (100+ characters), Flawless (100% over 300+) |
| Consistency (badges) | 80% for 30 s, 90% and 95% for 60 s |
| Daily practice (medals) | Streaks of 3, 7, 21, 30, 100 and 365 days |
| Milestones | First test; 10 to 2,500 tests (trophies); 1 to 100 hours typed (badges) |
| Personal records (medals) | First, 10 and 50 personal bests |
| Challenges (medals) | First pass; 10 and 50 daily; 4 and 25 weekly challenges |
| Competition | Races, wins and podiums (medals); rating 1200–2000 in any season (trophies) |
| Academy (badges) | 1, 10 and 40 lessons completed |
| Ranks (badges) | Reaching Intermediate, Advanced, Expert, Master, Grandmaster |
| Ultimate | **The Keymaster**: Century, Clean sheet, Metronome, Hundred days, Thousand strong, Champion, Daily legend and Grandmaster |

- **Only verified results count.** Flagged tests and unverified race results never
  progress an achievement or earn XP.
- **Streaks** count calendar days in the user's own time zone (their preference) with at
  least one verified test. A streak survives until a whole day is missed.
- **A race win** needs at least one other player who placed; a podium needs three or more
  players.
- **Unlocked once.** Progress is written with `INSERT … ON CONFLICT`. An achievement unlocks
  with a conditional `UPDATE … WHERE unlocked_at IS NULL AND progress >= target`, and its XP
  is added only when that update changed a row. Challenge, lesson, rating, level and
  collection rules *set* progress from fresh counts, so they can't drift.
- **New counted achievements start from history.** When the server adds one at start-up,
  progress is copied from an older achievement counting the same thing (time typed is
  summed from verified results). The unlock and its XP come with the player's next event.

### XP, levels and ranks

`UserProfile.xp` is a running total; level, rank and unlocked collectibles are derived from
it (`levelInfo`), never stored. XP comes from:

- **Every verified test** (`testXp`): about 10 per minute typed (capped at 5 minutes),
  ×1.5 at 98%+ accuracy, ×1.25 at 95%+, ×0.5 under 90%, up to +30% on a streak, +10 for a
  personal best. Never less than 2.
- **Every verified race** (`raceXp`): 8, +5 for a podium, +12 for a win.
- **Achievements** (their `xpReward`) and **challenges** (their reward, first pass only).

Six ranks of five levels each: Beginner, Intermediate, Advanced, Expert, Master and
Grandmaster (I–V). Each level costs about 17% more XP than the last: Intermediate starts at
695 XP, Grandmaster at 29,210 (a few months of steady daily practice).

### Collectibles and the showcase

Titles, avatar frames, emblem avatars and profile banners (`COSMETICS`) unlock at levels or
with achievements. A player wears one of each and features up to six achievements on their
profile; the choice is stored in `user_profiles.showcase` and checked against what's
unlocked both when it is saved and when it is shown.

### Where it shows

- `/achievements` (open to guests as a preview): level, XP bar, next reward, the rank
  ladder, the gallery by discipline with type and rarity filters, collectibles, and this
  period's challenges.
- After a test or race: the XP gained, the level bar and the new rewards; a level-up or a
  rare-or-better reward also opens a short celebration.
- Public profiles: banner, frame, avatar, title, rank insignia, featured rewards and every
  unlocked reward's artwork.
- API: `GET /achievements/progression`, `PUT /achievements/showcase` (signed in).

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
