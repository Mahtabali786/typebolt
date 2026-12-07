# Personalised practice and the typing coach

Phase 8 turns a user's saved results into practice. Detecting weaknesses, generating drills, adapting difficulty and judging drills is all **deterministic code** in `@typinglab/shared` (`src/practice/`). The optional AI coach only writes words around those facts. It never computes or changes a score.

```
verified results ──► performance profile ──► drills (text + targets) ──► verdicts ──► levels
        │                (analysis.ts)          (drills.ts)              (server)   (drills.ts)
        └──► coach summary (aggregates only) ──► rules coach  ─┐
                                              └─► AI provider ─┴─► advice (validated schema)
```

## 1. Performance profile (`analyzePerformance`)

Input, all verified data (flagged runs never count):

| Input | Source |
|---|---|
| Per-key and per-letter-pair presses, errors, latency | `key_performance`, last 30 days |
| Last 20 regular tests (wpm, accuracy, consistency, duration) | `typing_attempts` + `typing_results` |
| Letter swaps and repeatedly mistyped words | last 300 word mistakes |

Each finding has a kind, a severity (high / medium / low), the practice mode that targets it, and a plain-language detail. Thresholds live in `ANALYSIS_THRESHOLDS`:

| Finding | Rule |
|---|---|
| Weak keys | A letter (merged across case, ≥ 15 presses) whose accuracy is 2.5 points below the user's own letter average or under 92%, or whose average time is over 1.35× the median key time |
| Weak letter pairs | ≥ 8 presses and 5 points below average accuracy, or over 1.5× the median pair time |
| Declining accuracy | The last up-to-5 tests average ≥ 1.5 points below the 5 before (needs 6+ tests) |
| Low accuracy | Recent average below 94% |
| Inconsistent speed | Average consistency below 70%, or test-to-test wpm variation above 15% (5+ tests) |
| Capitals / punctuation / numbers | That character class (≥ 12 presses) is 4+ points below letter accuracy |
| Difficult words | Words mistyped at least twice |
| Stamina | Tests of 55 s or more average under 92% of the speed of shorter tests (2+ of each) |
| Ready for speed | Nothing above low severity, and accuracy at least 96% |

Findings are sorted by severity, then importance. The first three distinct modes become the recommendations.

## 2. Drills (`buildDrill`)

A drill is a server-generated text, played as a **custom-text typing test** with `context = PRACTICE`. It reuses the engine, the integrity checks and server re-scoring unchanged: the client submits it to `POST /tests/:id/submit` like any test.

| Mode | Text |
|---|---|
| Weak keys | Dictionary words dense in the weak keys, mixed with common words |
| Difficult words | The user's own repeatedly mistyped words, **only if they are dictionary words**, so private custom text never reappears in a drill, mixed with hard words |
| Finger coordination | Words containing the weak or slow pairs; alternating-hand words from level 2 |
| Punctuation / numbers / capitalisation | Common words with that feature, denser at higher levels (numbers include prices, dates and percentages) |
| Speed | Short familiar words |
| Accuracy | Weak-key words mixed with common words. Stop-on-error from level 4 |
| Stamina | 120–280 words, punctuated from level 3 |
| Daily | One of the recommended modes, chosen per user per day (the same drill all day) |

Word length grows with the level (`4 + 2 × level` letters at most), and so does the share of focus words.

**Targets** come from the user's own baseline (recent average wpm and accuracy):

| Mode | Accuracy target | Speed target |
|---|---|---|
| Speed | 90% | baseline × (1 + 0.04 × level) |
| Accuracy | 94% + level (max 99%) | baseline × 0.7 |
| Stamina | 91% + level (max 97%) | baseline × (0.85 + 0.03 × level) |
| Others | a little above the user's own accuracy, 90–98% | baseline × (0.75 + 0.05 × level) |

Without a baseline there is no speed target (`wpm: null`).

## 3. Verdicts and levels

Targets are stored on `exercise_attempts` when the drill is issued. On submission the server judges the re-scored result: **passed** means the run was verified and met both targets. Flagged drills are recorded but ignored by levels and progress.

Levels run from 1 to 5 per mode. Two passes in a row at the current level move up one level; two failures in a row move down one; otherwise the level stays.

## 4. Before and after

`GET /practice/progress` compares **regular, verified tests** in the 30 days before the first drill (within 90 days) with tests since. It also compares the accuracy of the most-drilled letters in ordinary typing. Custom-mode statistics are excluded, which leaves out the drills themselves.

Drills never feed the speed analytics (overview, timeline, Typing DNA). Their targets are deliberately off-pace, so they would distort trends. Their keystrokes do count in key statistics.

## 5. The coach

### Input: the coach summary (privacy)

`buildCoachSummary` (server) is the only input any coach receives:

- **Included:** test count, averages, wpm/week trend, findings (kind, severity, mode, detail), weak keys and letter pairs (single characters), the most common letter swaps, error-kind counts, practice pass rates and levels.
- **Never included:** name, username, email, ids, dates, typed text, or **words**. A mistyped word could come from a user's private custom text, so the difficult-words finding is reduced to a count.

### Output: validated advice

Every coach returns `coachAdviceSchema` (Zod): assessment, weaknesses, recommendations, a 1–7 day plan, exercises and encouragement, each with length limits. There is deliberately **no field for scores**. The verified numbers shown beside the advice come from the server's summary, not from the model. Plan days and exercises name practice modes; the server generates the actual drills. Model output that fails validation is discarded.

### Providers

- **Rules coach** (`coach.rules.ts`): deterministic, always available, and the fallback for every failure.
- **AI providers** implement `CoachProvider` (`coach.provider.ts`). The Anthropic adapter calls the Messages API with structured outputs (`betaZodOutputFormat(coachAdviceSchema)`) and server-side refusal fallbacks. The prompt tells the model to treat the numbers as final and never to calculate scores or competition results. Adding a provider means implementing the interface and adding a case to `createCoachProvider`.

### Configuration (server only)

| Variable | Default | |
|---|---|---|
| `AI_COACH_PROVIDER` | `none` | `none` or `anthropic`. With `none` the platform works fully on the rules coach |
| `ANTHROPIC_API_KEY` | — | Server-side only; never sent to the browser. Locally, `ant auth login` also works |
| `AI_COACH_MODEL` | `claude-opus-5-5` | |
| `AI_COACH_TIMEOUT_MS` | `45000` | One retry |
| `AI_COACH_DAILY_LIMIT` | `3` | AI reports per user per rolling 24 hours |

### Limits

- `GET /coach` **never** calls a provider. It returns the latest report while its summary is current, or else fresh rules advice.
- Only `POST /coach/refresh` may call a provider, and only if all of these hold:
  - the user has at least 3 tests;
  - a provider is configured;
  - the summary changed since the last AI report (unchanged data reuses it, notice `unchanged`);
  - the daily allowance is not used up.
- Concurrent refreshes for one user share one provider call.
- `POST /coach/refresh` is also limited to 5 requests a minute per client.
- Provider errors, timeouts, refusals and invalid output are logged without user data, and the rules coach answers instead (notice `ai-unavailable`).

Reports are stored in `coach_reports` with the summary hash, the provider, the model and token counts. They are deleted with the account.
