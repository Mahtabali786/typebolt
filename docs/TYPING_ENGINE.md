# TypingLab — Typing engine specification

The engine lives in [`packages/shared/src/engine/`](../packages/shared/src/engine/). It is pure TypeScript with no DOM or React. The web app drives it live, and the server will replay the recorded events to re-score a submission with the **same code**. Everything below is normative: the unit tests check these exact rules.

## 1. Units: what a "character" is

| Concept | Definition |
|---|---|
| **Character** | One **extended grapheme cluster** (`Intl.Segmenter`, granularity `grapheme`): what a reader sees as one character. `"بِ"` (beh + kasra), `"é"`, `"👩‍💻"` and `"क्षि"` are each **one** character, however many UTF-16 code units or code points they use. JavaScript string indices are never used to count or compare characters. |
| **Normalisation** | Target text and input are normalised to **NFC** before comparison, so `"e" + U+0301` equals `"é"`. Whether a partly typed character is on track is compared in **NFD**. |
| **Equality** | Exact match after NFC. **Capitalisation, punctuation, digits and symbols all count.** `"A" ≠ "a"`, `"," ≠ "،"`. |
| **Word** | Target text is split into words on ASCII spaces, tabs and line breaks (`tokenizeText`). Runs of whitespace collapse and leading/trailing whitespace is dropped. Other spaces, such as NBSP, are ordinary characters inside a word. Text without spaces (e.g. Chinese) is therefore one long word, which still scores correctly. |
| **Separator** | What is typed between two words: **Enter** (`\n`) when the gap in the target contains a line break, otherwise **space**. Either one ends a word, but it is a correct keystroke only when it is the expected one **and the word before it is entirely correct**: ending a wrong word is a mistake, as in common typing tests. The separator is a real character: it counts toward `correctChars` when it is right after a correct word, toward `incorrectChars` when the other one was typed, and toward keystrokes. |
| **Indentation** | Whitespace after a line break becomes the next word's `indent`. It is shown but never typed (auto-indent), so code is typed line by line with Enter. |
| **Standard word** | **5 characters**, including separators (the industry convention; `WORD_LENGTH`). It applies to every script, so speeds are comparable across languages. |

## 2. Input model

The engine consumes **edit actions**, not raw key codes. The browser adapter translates `beforeinput` and composition events into these actions.

| Action | Effect |
|---|---|
| `insert(text, at)` | Text is split into characters and processed one by one. An IME commit such as `"你好"` or a whole word from an Android keyboard arrives as one `insert`. |
| `deleteBackward(at)` | Removes the last **code point** if the last character ends in a combining mark (`\p{M}`), so that deleting a diacritic keeps its base letter (`"بِ"` → `"ب"`). Otherwise it removes the whole character (an emoji ZWJ sequence goes at once). |
| `deleteWordBackward(at)` | Clears the current word. At the start of a word it behaves like `deleteBackward` and goes back into the previous word, clearing it. |
| `pause(at)` / `resume(at)` | Only when `allowPause` is set. Input while paused resumes automatically. |

**Combining input.** A diacritic typed as a separate keystroke joins the previous character, because the word's typed string is re-segmented after every insert. While a typed character is a strict code-point **prefix** of the target character (for example `"ب"` typed where `"بِ"` is expected), it is **pending**: neither correct nor incorrect yet. Starting the next character while one is still pending abandons it: that keystroke is incorrect, the abandoned character is scored as incorrect, and stop-on-error refuses the keystroke.

**Separator rules** (space and Enter)

- A separator at the start of a word, with nothing typed yet, is **ignored** and is not a keystroke. This prevents accidental double spaces from skipping words.
- Otherwise a separator commits the word and moves to the next one. Characters of the target word that were never typed become **missed**.
- A separator on the last word finishes the test.
- Text appended in time mode continues the current line, unless it starts with a line break (numeric-keypad tests).

**Reverse typing** (`reverseWords`): each word's target is its characters in reverse order. The snapshot reports characters in typing order, and the interface mirrors them so the word reads normally.

**Backspace rules**

- `allowBackspace: false` (the no-backspace challenge) rejects every delete.
- At the start of a word, backspace moves back into the previous word only if `allowReturnToPreviousWord` is set (the default) **and** that word is not entirely correct. Correct words are locked.

**Stop on error.** With `stopOnError`, an insert that would be incorrect (including an early space) is recorded as a keystroke error but **not applied**. The cursor stays until the right character is typed.

## 3. Timing

- **Clock.** Every action carries a timestamp from a **monotonic** clock: `performance.now()` or `event.timeStamp`, which share the same time origin. Wall-clock time (`Date.now()`) is never used, because it can jump. A timestamp earlier than the previous one is raised to the previous value.
- **Start.** The clock starts at the **first insert** keystroke, even if stop-on-error rejects it.
- **Elapsed time:** `elapsed(at) = at − startedAt − totalPausedTime`.
- **Time mode:**
  - The test finishes when `elapsed ≥ durationMs`, checked on every action and on `tick(now)`. It ends **exactly** at the boundary, so a late tick never stretches the test; inputs stamped after the end are rejected.
  - `remaining = max(0, durationMs − elapsed)`.
  - The text can be extended with `appendText()`. If the user types to the end of the text anyway, the test ends early.
- **Words, quote and custom modes:**
  - The test finishes when the last word reaches its full length (correct or not), unless the last character is still pending, or when a space is typed on the last word.
  - The duration is the elapsed time at the finishing keystroke.
- **Pause** is only possible with `allowPause` (practice and lessons). Paused time is excluded from every metric and from the speed history.

## 4. Counts

Counts come from the **final text state**: what the user actually left on screen.

| Count | Definition |
|---|---|
| `correctChars` | Characters equal to the target at their position, **plus one per right separator after an entirely correct word** |
| *speed characters* | What speed is scored from: every **entirely correct** committed word with its right separator, plus the word being typed while it has no mistake (all of it when the test ends on it). Right letters inside a wrong word count for `correctChars`, never for speed |
| `incorrectChars` | Characters at a target position that differ from the target (substitutions) |
| `extraChars` | Characters typed beyond a word's length |
| `missedChars` | Target characters never typed in a word that was committed early |
| *pending* | A trailing partial character in the current word. Counted nowhere |

Keystroke counts are kept **per keystroke**, at the moment of typing:

| Count | Definition |
|---|---|
| `keystrokes` | Characters inserted (each character of an `insert`, including separators and inserts stop-on-error rejected, excluding ignored leading spaces). Deletes are not keystrokes. |
| `correctKeystrokes` | Keystrokes that matched what was expected at that moment. A space is correct when the word has reached its full length. A character is correct when the character it produces equals, or is a prefix of, the target. |
| `errors` | `keystrokes − correctKeystrokes`: every mistake made, **whether or not it was later corrected** |
| `backspaces` | Accepted delete actions |

## 5. Formulas

With `minutes = durationMs / 60 000` and `W = 5`:

| Metric | Formula | Corrected mistakes | Uncorrected mistakes |
|---|---|---|---|
| **WPM** (net, the headline) | `(speed characters / W) / minutes` | Not counted, but the time spent fixing them lowers WPM | The whole word contributes 0 |
| **Raw WPM** | `(keystrokes / W) / minutes` | **Counted** (every character typed, including deleted ones) | Counted |
| **CPM** | `speed characters / minutes` | As WPM | As WPM |
| **Raw CPM** | `keystrokes / minutes` | As raw | As raw |
| **Accuracy** | `100 × correctKeystrokes / keystrokes` (0 when there are no keystrokes) | **Counted as errors** | Counted as errors |
| **Error count** | `errors` | Counted | Counted |
| **Words completed** | Words committed (or finished last) that are **entirely** correct | Counted once fixed | Not counted |

**Consistency** comes from the per-second raw speeds `r₁ … rₙ` in the speed history (§6):

```
μ = mean(r)
σ = population standard deviation(r)
c = σ / μ                                   (coefficient of variation)
consistency = 100 × (1 − tanh(c + c³/3 + c⁵/5))
```

- `c = 0` gives exactly 100, and the score falls smoothly towards 0 as speed varies more.
- It is 0 when there are no samples or `μ = 0`, and 100 for a single sample.

## 6. Speed history

- The history has one sample per **active** second (paused time excluded), `k = 1 … n`. The final partial second is included only if it lasted at least 500 ms; its rates use its real length.
- Windows are half-open, `[start, end)`, so a keystroke exactly on a boundary belongs to the next second. Only a window that ends exactly at the end of the test includes that final instant.
- `wpm_k`: **cumulative** net WPM at the end of second `k`, which is the speed characters at that instant over the elapsed time. This is the line on the result chart.
- `raw_k`: raw WPM **within** second `k` only: keystrokes in that second ÷ 5 ÷ the length of the second in minutes. It drives consistency.
- `errors_k`: incorrect keystrokes in second `k` (the red dots on the chart).

## 7. Per-key statistics

For every keystroke where a target character was expected, statistics are kept per **expected** character: `presses`, `errors` and `totalLatencyMs`. Latency is the time since the previous keystroke, or since the last correction if one came between (backspacing is not charged to the key typed next), and is not recorded for the first keystroke. A finished result adds, per key: `missed` (its word was finished without it), `hesitations` (presses over twice the test's median press) and the capped sums behind the evenness figure (docs/PRACTICE.md). These feed the result-page heatmap and, later, the daily `KeyPerformance` aggregates.

Ending a wrong word is an incorrect keystroke (§3), but the mistake was not space's: in the per-key statistics a separator is an error only when it was the wrong one, or when extra letters were typed where it was due.

### 7.1 What each key cost

A finished result also says what each key cost. Every moment of a test belongs to at most one of these, so nothing is counted twice:

| Field | Meaning |
| --- | --- |
| `wrongMs` | Time lost to mistakes on the key: presses that were deleted again (right letters typed after the mistake included), the deletes and the pause before them, and presses refused by stop on error. Deletes in a row are one correction, charged to the first wrong press in the word. Deleting when nothing is wrong is charged to no key. |
| `lostChars` | Characters typed in words that were left wrong, which earn no speed. Charged to the first mistake in the word. |
| `slowMs`, `slow` | Right presses that stayed and took over 1.5 usual presses: how many, and their time over a usual press (each counted up to 3 usual presses, so one long stop doesn't look like a slow key). |
| `wrong` | Wrong presses where the key was due; a letter too many counts for the space that was due. |

A usual press is the test's median right press, taken separately for the first letter of a word (naturally slower) and the rest; with fewer than 8 presses to go by, nothing is called slow. The slow press just after a correction is part of that correction. `slow` is present on every key, even at 0, which tells measured results from older ones.

`wpmImpact` (`engine/impact.ts`) turns this into speed. With `C` speed characters in time `D`, and `c` characters and `t` milliseconds lost, the speed without the losses is `(C + c) / (D − t)`; the gain is `(c + t·C/D) / (D − t)`, a plain sum over the keys, so the keys' shares add up to the whole. It is an estimate: it assumes no mistakes and every slow press at the typist's usual pace. The result page shows it for one test, `GET /analytics/keys` for the period's latest 200 measured tests.

## 8. Determinism and re-scoring

The engine records every accepted action in an event log: inserts, deletes, pause, resume and appended text. `scoreEvents(config, events)` replays a log through a fresh engine and returns the same result as the live session; the tests check this. The server will use it to compute the official score from a submitted log, as described in ARCHITECTURE.md §8.1.
