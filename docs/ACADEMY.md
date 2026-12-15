# Typing Academy, examinations and content management

Phase 9 adds the structured curriculum at `/academy`, the examination simulator at `/exams` and an admin content manager at `/admin/content`. All lesson and exam content lives in the database. The web app renders whatever the API returns and hardcodes no lessons.

```
seed data (prisma/content/*.ts) ─┐
admin content manager ───────────┴─► courses · lessons · exercises · passages · word sets · exams
                                                     │ (validated by shared Zod schemas, audited)
                                                     ▼
                      public content API (cached 5 min, cleared on every admin write)
                                                     │
       exercise / exam start ─► server generates the text ─► issued test ─► POST /tests/:id/submit
                                                                     re-scored, integrity-checked,
                                                                     judged against frozen targets
```

## 1. Curriculum

| Course | Level | Lessons |
|---|---|---|
| Touch typing: from first key to fluent (`touch-typing`) | Beginner → advanced | Six levels, below |
| Programming code typing | Specialised | Brackets and symbols · TypeScript · Python · Go |
| Data-entry typing | Specialised | Codes and identifiers · Customer records · Invoices and logs |
| Numeric keypad training | Specialised | Keypad home row · Decimals and operations · Keypad speed run |
| Long-form typing | Specialised | Two multi-paragraph stories |
| Transcription practice | Specialised | Dictated memo · Meeting minutes · Interview transcript |
| Multilingual: Urdu typing | Specialised | Common letters · Common words · Paragraph (right to left) |

### The touch-typing course

The learning path is one visual course in six levels. Its content lives in `packages/shared/src/academy/course.ts` (levels, lessons, guided steps, practice stages and targets), with text generators in `course-text.ts`, finger assignment in `fingers.ts` and progress helpers in `course-progress.ts`.

| Level | Lessons |
|---|---|
| 1 Fundamentals | Welcome · Posture and hands · The keyboard layout · The home-row keys · Finger placement |
| 2 Home-row mastery | Left hand · Right hand · One finger at a time · G and H · Both hands · Home-row words · Home-row sentences (checkpoint) |
| 3 Upper row | E and I · R and U · T and Y · W and O · Q and P · Upper-row words · Review (checkpoint) |
| 4 Bottom row | C and comma · V and M · B and N · X and full stop · Z and slash · Bottom-row words · Review (checkpoint) |
| 5 Full keyboard | All three rows · Shift and capitals · Numbers 1–5 · Numbers 6–0 · Punctuation · Words · Sentences · Paragraphs (checkpoint) |
| 6 Speed and accuracy | Rhythm · Error reduction · WPM growth · Timed challenge · Real-world paragraphs · Final challenge (checkpoint) |

Each lesson runs **intro → demo → guided → practice → results**. The intro and demo show a large keyboard with two outline hands resting on the home row, each finger tinted in its keyboard colour (`features/academy/course/components/keyboard-hands.tsx`): the next key is lit and the finger that presses it reaches out and touches it (the hand follows a little), then returns home; for a capital the other hand's pinky holds Shift. Geometry is in `lib/hand-geometry.ts`. Guided steps (`f`, `ff`, `fjf`…) run in the browser on the typing engine with stop-on-error; a wrong key flashes and the right finger nudges. Practice stages are lesson exercises with `source: "course"` (below), so they are issued, re-scored and judged like any other exercise, and every stage must pass to complete the lesson. Practice text only ever uses keys the lesson has taught, and moves from keys to combinations, patterns, words, sentences and paragraphs.

The seed writes the course with one unit per level and one exercise per practice stage, and unpublishes the three level courses it replaced (`touch-typing-beginner`, `touch-typing-intermediate`, `typing-mastery`); their rows, results and progress are kept.

**Progress.** Signed in, lesson states come from the server and `GET /courses/touch-typing/journal` returns the last 200 verified runs and the per-key tally. The course page turns them into lessons done, the current level, speed and accuracy since the start, a speed chart, weak keys and fingers (with a link to practise them), the history and milestones. Visitors can take the whole course: the same text is generated in the browser, and their progress is kept on the device (`localStorage`). Keys missed in guided steps are kept on the device for everyone.

The seed (`apps/server/prisma/content/`) writes this curriculum and upserts by slug. Re-running it restores seeded items but never removes content that admins added. Every passage is original text.

### Lessons

A lesson has teaching text (`instructions`, plain text with blank lines between paragraphs), `tips`, `newKeys`, `focusKeys`, targets (`targetWpm`, `targetAccuracy`), an optional `timeLimitSeconds`, and one or more ordered **exercises**.

**Unlocking.** Within a course, the first lesson is open. Each later lesson opens when the one before it is **completed**. A lesson that has been started stays open. Visitors can read every lesson but must sign in to play one. The server checks the lock again when an exercise starts and answers 403 if the lesson is locked.

**Completion.** A lesson is completed once every active exercise has a **verified pass**: the run was not flagged, and it met the exercise's targets. Completion is never undone. `lesson_progress.best_result_id` points at the fastest passing run.

### Exercises

`practice_exercises.config` holds a JSON config validated by `lessonExerciseConfigSchema` (`packages/shared/src/academy/exercises.ts`). `buildExerciseSetup(config, content, seed)` turns it into a test setup. The same seed always gives the same text.

| `source` | Text |
|---|---|
| `keys` | Real words made only of the given keys where there are enough of them, plus short letter groups (`fjf`, `dkd`). Used for row drills |
| `words` | Words from a word set (`wordSet` slug), with optional punctuation, numbers and capitalisation |
| `passage` | The exercise's passage (`passageId`). Line breaks are kept, so code, records and transcripts are typed line by line |
| `text` | A fixed text |
| `course` | A practice stage of the touch-typing course (`lesson`, `stage`), generated from the seed |
| `setup` | A built-in generator configured like the typing test (numeric keypad) |

Common options: `stopOnError` (a wrong key doesn't advance), `noBackspace`, `timeLimitSeconds`, `targetWpm`, `targetAccuracy` (these override the lesson's targets).

Exercises run as custom-text tests with `context = LESSON` and an `exercise_attempts` row that holds the targets. The client plays and submits them like any test. The submission response carries `lesson: { exerciseId, targets, passed, lessonCompleted, status }`. Like practice drills, lesson runs never feed the speed analytics, but their keystrokes count in key statistics.

## 2. Examination simulator

An **exam template** (`exam_templates`) configures:

| Setting | |
|---|---|
| Duration | 30–3600 s. The time starts with the first keystroke |
| Passage | A fixed passage, **or** a random active passage of a kind (prose, code, data entry, transcription). The random pick prefers passages long enough for 60 wpm over the whole duration |
| Minimum speed | Net wpm (correct characters) or gross wpm (every keystroke) |
| Minimum accuracy | Percent of correct keystrokes |
| Error limit | Uncorrected errors (incorrect + extra + missed characters), or every wrong keystroke |
| Completion | Optionally, the whole passage must be typed before time runs out |
| Rules | Backspace allowed or not; live statistics shown or hidden; attempts per day |

At least one criterion must be set (schema and CHECK constraint).

**Sitting an exam.** `POST /exams/:slug/start` checks the daily limit and picks the passage. It issues a custom test whose `timeLimitSeconds` puts the engine in time mode, so the sitting ends when time runs out or the passage is finished. The template's criteria are **copied onto the sitting** (`exam_attempts.criteria`), so editing a template never changes an earlier verdict.

**Judging.** `judgeExam(criteria, result)` (`packages/shared/src/academy/exams.ts`) returns one check per configured criterion, each with the required value, the achieved value and a verdict. The exam passes when every check passes. A flagged sitting never passes. "Completed" means the engine finished before the time limit. The verdict and the checks are stored with the sitting.

**Report.** `GET /exams/attempts/:attemptId` is visible to its owner only and returns:

- the verdict and each criterion;
- net and gross speed, accuracy, consistency, characters and uncorrected errors;
- the share of the passage typed;
- the speed chart;
- the keys with the most errors and the mistyped words;
- the passage and its attribution.

The page can be printed.

### Seeded exams

| Exam | Duration | Passes with |
|---|---|---|
| Quick assessment | 1 min | 20 wpm, 90% (live stats shown) |
| Office typist | 5 min | 30 net wpm, 92%, ≤ 10 uncorrected errors, 3 attempts a day |
| Senior typist (no corrections) | 10 min | 40 gross wpm, ≤ 25 wrong keystrokes, Backspace disabled, 2 attempts a day |
| Data-entry operator | 3 min | 20 wpm, 97%, ≤ 5 uncorrected errors |
| Transcriptionist | 4 min | 95% and the whole document |
| Developer typing | 2 min | 25 wpm, 92% on source code |

## 3. Content management

Admin-only endpoints live under `/api/v1/admin/content` (the admin router requires the `ADMIN` role). The page at `/admin/content` edits:

| Resource | Notes |
|---|---|
| `languages` | Keyed by ISO code; direction LTR/RTL. Text generation supports `en` and `ur`; content in other languages is typed as plain custom text |
| `word-sets` | Slug, language, difficulty, words (no spaces; duplicates removed) |
| `passages` | Kind, language, difficulty, text (≤ 5000 characters, line breaks kept), attribution, code language |
| `courses` | Slug, category, level, language, position, published |
| `lessons` | Course, unit/position, kind, instructions, tips, keys, targets, time limit, published, and the **ordered exercise list**. Exercises are saved with the lesson: listed ones are updated, new ones created, and removed ones deleted, or deactivated if they have results |
| `exams` | Every exam setting above, plus published and position |

Every endpoint has `GET` (paginated list with `q` search and filters), `POST`, `GET /:id`, `PATCH /:id` and `DELETE /:id`.

- **Validation.** Bodies are validated by the shared schemas in `contracts/content.ts`. A PATCH is merged into the stored item and the result is validated with the full schema, so cross-field rules still hold (one passage source and at least one criterion for exams; a passage for passage exercises). Database CHECK constraints back these rules up.
- **Errors.** A duplicate slug answers 409. Deleting an item that is still referenced answers 409 ("still in use"): a passage used by an exam, a lesson whose exercises have results, an exam with sittings. Unpublish or deactivate such items instead.
- **Audit.** Each write and its `admin_audit_logs` entry (`content.<resource>.<create|update|delete>`, target id, and a label such as the slug) commit in one transaction.
- **Caching.** Public course, lesson and exam reads are cached in process for 5 minutes (`utils/cache.ts`), and every admin write clears that cache. Per-user progress is never cached. The web app keeps content queries fresh for 5 minutes and refetches everything after an admin save.

## 4. API

| Endpoint | Auth | |
|---|---|---|
| `GET /courses` | optional | Published courses (`language`, `category`, `level`), with `progress` when signed in |
| `GET /courses/:slug` | optional | A course and its lessons, each with `status` (LOCKED, AVAILABLE, IN_PROGRESS or COMPLETED) |
| `GET /courses/:slug/lessons/:lesson` | optional | Instructions, tips, exercises (targets, rules, the user's best run), previous and next lesson |
| `GET /courses/:slug/journal` | required | My last 200 verified runs in the course and my per-key presses and errors |
| `POST /courses/exercises/:exerciseId/start` | required | → 201 issued test plus `exercise { id, title, targets }`. 403 if the lesson is locked |
| `GET /exams` | — | Published exams with their criteria |
| `GET /exams/:slug` | optional | One exam, plus today's attempts and recent sittings when signed in |
| `POST /exams/:slug/start` | required | → 201 issued sitting. 409 when the daily limit is used. 10 a minute per client |
| `GET /exams/attempts` | required | My last 50 sittings |
| `GET /exams/attempts/:attemptId` | required | The result report (owner only, otherwise 404) |
| `/admin/content/...` | ADMIN | See §3 |
