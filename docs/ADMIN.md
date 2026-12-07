# Admin dashboard and platform management

The admin area (`/admin`) is where staff run the platform. It is a separate part of the web
app with its own frame and navigation, and every action behind it is authorized, validated
and audited on the server.

| Part | Where |
| --- | --- |
| Roles and permissions | `packages/shared/src/admin/permissions.ts` |
| Contracts | `packages/shared/src/contracts/admin.ts`, `admin-manage.ts` |
| Authorization middleware | `apps/server/src/middleware/authorize.ts` |
| Admin API | `apps/server/src/modules/admin` (one file per area) |
| Platform settings | `apps/server/src/modules/platform` |
| Web | `apps/web/src/app/admin`, `apps/web/src/features/admin` |

## 1. Security model

- **Server-side authorization on every route.** The web app hides sections a role can't
  use, but that is only presentation: each admin endpoint checks the caller's permission,
  and an unauthorized request gets `403` whatever the page shows.
- **The role comes from the database, not the token.** `requireStaff` re-reads the
  account's role and status on every admin request. A demoted or suspended staff member
  loses access immediately, not when their access token expires, and a token claiming a
  role the account doesn't have is refused.
- **Input validation.** Every body, query and parameter is validated by a shared Zod
  schema; unknown fields are rejected.
- **Audit logging.** Every change writes an `admin_audit_logs` entry (who, what, which
  target, the reason and before/after values) in the same transaction as the change, so a
  change can't happen without its record. Entries can't be edited through the API.
- **Safe destructive actions.** Suspending a user, changing a role and cancelling a live
  room need a written reason, and the username or room code typed again. Nobody can act
  on their own account, and the last active administrator can't be demoted or suspended.
  Challenges that players have attempted can't be deleted or have their test changed.
  Reported results are invalidated, never deleted.
- **No sensitive data.** Admin responses never contain email addresses, password hashes,
  sessions, IP addresses, keystroke logs or private settings. The dashboard returns
  aggregates only. User search matches usernames and display names, not email addresses.
- **No caching and rate limits.** Admin responses are sent with `Cache-Control: no-store`.
  Admin writes are limited to 60 a minute per client.
- **Not indexed.** Admin pages are marked `noindex`, and `/admin` is behind the sign-in
  redirect.

## 2. Roles and permissions

| Permission | Moderator | Admin |
| --- | :-: | :-: |
| `dashboard.view`: the overview | ✓ | ✓ |
| `users.view`: find users, see account details | ✓ | ✓ |
| `users.moderate`: suspend and reactivate players | ✓ | ✓ |
| `users.roles`: change roles, act on staff accounts | | ✓ |
| `reports.view`, `reports.resolve`: the report queue | ✓ | ✓ |
| `competitions.view`, `competitions.manage`: live rooms, cancel a room | ✓ | ✓ |
| `content.manage`: lessons, courses, exams, passages, word sets, languages | | ✓ |
| `achievements.manage` | | ✓ |
| `challenges.manage`: daily and weekly challenges | | ✓ |
| `settings.manage`: platform settings | | ✓ |
| `audit.view`: the audit log | | ✓ |

Players (`USER`) have no permissions. The same map drives the server checks and the web
menu, so they can't disagree.

## 3. Dashboard

Totals, activity and popular modes, computed by aggregate SQL and cached for a minute
(live room counts are always current):

- **Registered users:** accounts not deleted; suspended accounts are counted separately.
- **Active users:** distinct users with a completed test, drill, lesson or race in the last
  30 days, and in the last 24 hours.
- **Tests completed:** completed attempts in the test context (drills, lessons and races
  are not "tests").
- **Multiplayer competitions:** completed races. **Live rooms:** open or running rooms on
  this server, with the players in them.
- **Daily activity** (30 days) and **monthly activity** (12 months), in UTC, including empty
  periods: active users, tests, races and sign-ups.
- **Popular test modes:** completed tests in the last 30 days, grouped by mode, length and
  language.

## 4. Management modules

### 4.1 Users

Search by username or display name, filter by role and status, and sort by join date,
username or last activity. The detail page shows the account's role and status, whether its
email is verified (not the address), activity counts, reports against it, and every staff
action on it.

- **Suspend** (moderators: players only; admins: anyone except themselves): the account is
  signed out everywhere (all refresh sessions revoked) and can't sign in. Results are kept.
- **Reactivate:** the account can sign in again.
- **Change role** (admins only).

### 4.2 Reports

Player reports (users, results, races), the open queue first. Each shows what was
reported (a username, a result's speed and integrity status, a race's type and date), who
reported it, and how many other reports concern the same thing. Reports carry the user
they concern (`subject_user_id`), so a user's page can count every report about them.

Staff can start a review, resolve or dismiss a report with a note. For a result report they
can also **invalidate the result**: the attempt becomes `INVALIDATED` (out of
leaderboards, statistics and achievement checks), and if it was a personal record, the
record moves to the player's next-best valid result for that setup, or is removed.

### 4.3 Competitions

Live rooms (code, state, players and whether they are connected, idle time), refreshed
every few seconds, with a **cancel** action that shows the players that a moderator
cancelled the room. Below that, the stored race history, filterable by status, type and
player.

### 4.4 Content

The Phase 9 content manager, now inside the admin area: courses, lessons, passages, word
sets, examination templates and languages, with search and filters, validation, and an
audit entry for every change ([ACADEMY.md](ACADEMY.md) §5).

### 4.5 Achievements

Achievement **rules** are code (they need evaluation logic; see [RANKINGS.md](RANKINGS.md)
§3). Staff manage the rest: name, description, XP reward, order, whether it is secret, and
whether it is **active**. A retired achievement stops progressing and is hidden from players
who haven't earned it; unlocks and XP already earned are kept. The catalogue sync at
startup only updates rules, so staff edits are never overwritten.

### 4.6 Daily challenges

Schedule one daily challenge per UTC day and one weekly challenge per week (starting on a
Monday): a title, a description, the test (any generated mode, not custom text), pass
criteria (minimum wpm and accuracy) and an XP reward. Once anyone has attempted a
challenge its test can't change and it can't be deleted.

Players see the running challenges on the home page and take them on `/challenges`
(`GET /challenges/current`, `POST /challenges/:id/start`, see [API.md](API.md)). A
challenge runs from `startsOn` (00:00 UTC) for one day, or seven for a weekly one, and can
only be started while it runs. Each start creates a challenge attempt; "attempts" in the
list counts these, including tests that were started but never submitted. On submission
the result is judged against the challenge's criteria as they are at that moment (so
editing the criteria later never changes a stored verdict); flagged results never pass.
The XP reward is paid once per player and challenge, on the first pass, in the same
transaction as the verdict; players may retry as often as they like.

## 5. Platform settings

Stored in `platform_settings` (one row per key), read through a five-second cache,
validated by the shared schema, with defaults if a row is missing or invalid. Every change
needs a reason and is audited with its old and new values.

| Setting | Enforced by |
| --- | --- |
| `registrationOpen` | `POST /auth/register` returns 403 while closed |
| `matchmakingEnabled` | `queue:join` (quick match) is refused while paused |
| `announcement` | Shown at the top of every player page (`GET /platform`) |

## 6. Timestamps

Every database session runs in UTC (`services/database.ts`). The Postgres driver sends
JavaScript dates as UTC wall-clock text without an offset; under any other session time
zone they would be read as local time and stored shifted. A test (`database.test.ts`)
guards this. Databases written before this fix may hold timestamps shifted by the server's
former time-zone offset.
