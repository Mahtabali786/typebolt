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
| Single key | One key at a time: repeated, then moving to and from the keys the fingers rest on |
| Key combinations | The letter pairs each key is most often in, then words that use them |
| Weak keys (words) | Dictionary words dense in the weak keys, mixed with common words |
| Sentences | Whole sentences rich in the keys (`KEY_SENTENCES`; other languages get punctuated words) |
| Mixed keys | Each key in turn, with words that join several of them |
| Difficult words | The user's own repeatedly mistyped words, **only if they are dictionary words**, so private custom text never reappears in a drill, mixed with hard words |
| Finger coordination | Words containing the weak or slow pairs; alternating-hand words from level 2 |
| Punctuation / numbers / capitalisation | Common words with that feature, denser at higher levels (numbers include prices, dates and percentages) |
| Speed | Short familiar words; with chosen keys, half of them use those keys |
| Accuracy | Weak-key words mixed with common words. Stop-on-error from level 4 |
| Stamina | 120–280 words, punctuated from level 3 |
| Daily | One of the recommended modes, chosen per user per day (the same drill all day) |

A drill can be asked for by `minutes` (1–5): it then has enough text for that long at the user's own average speed. `keys` replaces the weak keys of the profile for every drill built around keys.

To add a drill: a mode in `PRACTICE_MODES` with its info, a case in `generate` and, if it targets keys, a line in `KEYED_DESCRIPTION`. Rotating it into plans means adding it to `LADDER` (`key-plan.ts`).

Word length grows with the level (`4 + 2 × level` letters at most), and so does the share of focus words.

**Targets** come from the user's own baseline (recent average wpm and accuracy):

| Mode | Accuracy target | Speed target |
|---|---|---|
| Speed | 90% | baseline × (1 + 0.04 × level) |
| Accuracy | 94% + level (max 99%) | baseline × 0.7 |
| Stamina | 91% + level (max 97%) | baseline × (0.85 + 0.03 × level) |
| Single key, key combinations | 91% + level (max 97%) | baseline × (0.5 + 0.05 × level): these are not words |
| Others | a little above the user's own accuracy, 90–98% | baseline × (0.75 + 0.05 × level) |

Without a baseline there is no speed target (`wpm: null`).

## 3. Verdicts and levels

Targets are stored on `exercise_attempts` when the drill is issued. On submission the server judges the re-scored result: **passed** means the run was verified and met both targets. Flagged drills are recorded but ignored by levels and progress.

Levels run from 1 to 5 per mode. Two passes in a row at the current level move up one level; two failures in a row move down one; otherwise the level stays.

## 4. Keys against a typing speed

`GET /practice/keys?language=` (`buildKeyReport`) measures each letter, digit and mark; a visitor's browser builds the same report from its kept tests.

- **What counts:** the last 100 verified regular tests in 90 days, in one language (the latest test's by default). Code, keypad, blind and reverse tests are left out. Drills are reported beside a key, never mixed in: repeating a key makes it easier.
- **Now and before:** a key's latest tests are added up until it has 80 presses; the 80 before that are its "before". Under 15 presses a key is not rated.
- **Errors** are wrong presses plus characters skipped by finishing the word early.
- **Response time** is the average time since the previous key or correction.
- **Consistency** is 100% minus the coefficient of variation of the press times, each capped at three times the test's median so one stop doesn't decide it. **Hesitations** are presses over twice the median. Both are measured from results saved since they were added.

### Benchmarks (`benchmarks.ts`)

The speed to measure against is the user's average (latest 10 tests), a target of 20–160 wpm, or a standard level. What that speed asks of a key comes from Dhakal et al., *Observations on Typing from 136 Million Keystrokes* (CHI 2018, tables 3 and 4), read as straight lines between its groups:

| Typing speed | Time per key | Right first time | One step (time / accuracy) |
|---|---|---|---|
| 21 wpm (slowest tenth) | 481 ms | 89.2% | 123 ms / 3.4 points |
| 52 wpm (everyone) | about 219 ms | 92.5% | about 41 ms / 2.2 points |
| 90 wpm (fastest tenth) | 122 ms | 95.9% | 12 ms / 1.0 points |

- *Right first time* is 100% minus the study's correction and uncorrected-error rates.
- *One step* of time is the standard deviation between people of that speed. For accuracy it is half of it, because a mistake costs three presses. The study gives no figure for time spread at average speed, so that one is interpolated.
- The study has no figures per letter, so every key has the same benchmark. Beyond 90 wpm the spreads and accuracy stay at the fastest group's.

| Rating | Rule (the worse of time and accuracy) |
|---|---|
| Excellent | Meets the benchmark |
| Good | Up to one step below |
| Needs improvement | Up to two steps below |
| Weak | Further; for accuracy, at least 3 errors |

### The plan (`key-plan.ts`)

The three weakest letters that miss the benchmark, and three drills: two from the ladder single key → combinations → words → sentences → mixed, then one for the priority. The ladder starts at the first rung for a weak key, the second for "needs improvement" and the third for "good". Two passes in a row on those keys move the start up a rung; two misses move it down. The priority is accuracy or speed, whichever is further below, and consistency once every key is good. A session under way keeps its drills. The quick test at its end is what re-rates the keys.

The chosen benchmark is kept on the device (`benchmark-store.ts`).

## 5. Before and after

`GET /practice/progress` compares **regular, verified tests** in the 30 days before the first drill (within 90 days) with tests since. It also compares the accuracy of the most-drilled letters in ordinary typing. Custom-mode statistics are excluded, which leaves out the drills themselves.

Drills never feed the speed analytics (overview, timeline, Typing DNA). Their targets are deliberately off-pace, so they would distort trends. Their keystrokes do count in key statistics.

## 6. The coach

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
