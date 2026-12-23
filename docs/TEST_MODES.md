# TypingLab — Test modes and their rules

Every test is described by one `TestSetup`, defined and validated in [`packages/shared/src/text/setup.ts`](../packages/shared/src/text/setup.ts). `buildTest(setup, seed)` ([`text/build.ts`](../packages/shared/src/text/build.ts)) turns it into:

- an **engine configuration**, where all scoring rules are enforced; and
- **display options**, which control presentation only.

There is one engine and one interface; modes only change the inputs to them. Text is generated from a seed, so the same setup and seed always produce the same text. This is what makes "retry same text" and server-side re-scoring possible.

Scoring formulas (WPM, accuracy, consistency and so on) are specified in [TYPING_ENGINE.md](TYPING_ENGINE.md).

## 1. Modes (what ends the test)

| Mode | Rule | Ends |
|---|---|---|
| **Time** | Type as much as you can. Words keep coming (generated in batches of 40 ahead of the cursor). Presets: 15 s, 30 s, 1 min, 3 min, 5 min, 10 min; **custom**: any whole number of seconds from 5 to 3600. | Exactly at the duration |
| **Words** | A fixed number of words. Presets: 10, 25, 50, 100; **custom**: 1–500. | On the last word |
| **Paragraph** | Original punctuated paragraphs, typed exactly. **Short** is one paragraph from the shorter half; **Medium** is any one paragraph; **Long** is three consecutive paragraphs. English or Urdu. | On the last word |
| **Code** | An original snippet in TypeScript, Python or Go. **Enter** at each line end, **indentation is automatic** (never typed). Brackets, operators and symbols are typed literally. | On the last word |
| **Custom** | Your own text (up to 5,000 characters, any language). Direction is detected from the first strongly directional character: Arabic or Hebrew script gives right-to-left. | On the last word |

## 2. Word sets (time and word tests)

| Set | Rule |
|---|---|
| **Random words** | The language's common-word list. In English, **difficulty** mixes in the difficult-word list: Easy 0%, Medium about 25%, Hard about 60%. |
| **Long words** (long-word challenge) | Every word has at least **10 letters**. English only. |
| **Alternating hands** | Every word alternates hands on **every** letter, using the standard US QWERTY touch-typing assignment (e.g. "rich": L R L R). The pool is filtered by `alternatesHands`, so no word can break the rule. English only. |
| **Numeric keypad** | Integers (1–5 digits), decimals (`12.34`) and short operations (`48+7`), **one per line**. Typed on the keypad and ended with the keypad's **Enter**. The main number row, period, minus, equals, slash and main Enter are **blocked** (with a notice), so the keypad must be used. Modifiers and the reverse challenge are not available. On phones the decimal keypad opens. |

Consecutive identical words are avoided.

## 3. Modifiers (time and word tests; not for the numeric keypad)

| Modifier | Rule |
|---|---|
| **Punctuation** | Sentences of 4–12 words end in `.` (most often), `?` or `!`. About 12% of other words take a comma, about 3% a `;` or `:`, and about 4% are wrapped in quotes or brackets (English). Sentence starts are capitalised in English. Urdu uses `،` `۔` `؟` `؛`. The text always ends with a full stop. |
| **Numbers** | About 15% of words are replaced by numbers of 1–4 digits; about 10% of those are years (1900–2030). |
| **Capitals** | About 20% of words are Capitalised and about 3% of short words are in CAPITALS. Not available for scripts without letter case (Urdu). |
| **Lowercase** | The whole text in small letters; punctuation and numbers stay. Also for **paragraphs, custom text and typing lessons** (not code). Turns Capitals off, and the reverse. Not available for scripts without letter case. Where it changes the text it has its own personal records, and it never counts for the standard speed leaderboards. |

## 4. Challenges

| Challenge | Rule | Enforced by |
|---|---|---|
| **Standard** | Mistakes can be corrected with Backspace. | — |
| **No backspace** | Backspace and word-delete are **rejected by the engine** (`allowBackspace: false`), so every mistake stays in the text. A notice explains why a backspace did nothing. | **Engine** |
| **Blind** | Typed characters appear in one neutral colour: no correct/incorrect colours, no error underline, no live accuracy. The full result appears at the end. Scoring is unchanged. | Display |
| **Memory** | The text is shown for **2 s + 0.3 s per word** (between 4 and 20 s), with a countdown and "Start now". Then every untyped character is hidden; typed characters reappear with their colours. The Grid Board is off, so it cannot reveal letters. Only for fixed texts: word tests of at most 50 words, paragraphs, or custom text. | Display (input is ignored during the preview) |
| **Reverse** | Type each word **backwards**, starting with its last letter. Words are displayed normally and the states are mirrored onto them. Not for code or the numeric keypad. | **Engine** (`reverseWords`) |

**Stop on error** is a separate setting rather than a challenge. A wrong key (including a wrong or early separator) counts as an error but does not advance. It is enforced by the engine (`stopOnError`).

Combinations the rules do not allow are disabled in the interface with the reason, and repaired by `normalizeSetup` when a stored setup is loaded.

## 5. Languages

| Language | Content | Notes |
|---|---|---|
| English | 200 common words, difficult and long-word lists, 12 original paragraphs | Grid Board guide for six layouts |
| Urdu (اردو) | 125 common words, 5 original paragraphs | Right-to-left; Urdu punctuation; no capitals; the Latin Grid Board is hidden |

## 6. Interface

| Feature | Behaviour |
|---|---|
| Shortcuts | **Tab** new test (when "quick restart" is on, or on the result screen), **Shift+Tab** retry the same text, **Esc** settings, any letter focuses the test |
| Live stats | Time left (time mode) or words done, net WPM and accuracy while typing |
| Hide interface | While typing, the header, toolbar and hints fade out (setting) |
| Grid Board | Guide (next key, finger and the opposite-hand Shift), Heat (error rate per key), Minimal, Off. Layouts: QWERTY US/UK, QWERTZ, AZERTY, Dvorak, Colemak. A numeric-keypad variant is used in keypad tests |
| Caret | Bar, block, underline or off; smooth glide; blink speed |
| Look | Theme (site default, ocean, sunset, forest, mono, night, high contrast), accent colour, background pattern, font (9), text size 16–40 px, line height, visible lines, text width |
| Motion | Presets: Smooth, Playful (default), Calm, Energetic, Retro (stepped, pixel-like eases), Minimal, Cyber (glitches, scan lines), Float, Off. Each sets the GSAP timings (`lib/motion.ts`) and a full set of animation choices plus its typing effects (`MOTION_PRESET_SETTINGS` in the shared contract); choosing a preset resets the choices to its own. **Customise animations** (collapsible) overrides each one: correct character (fade, pop, slide, float, dissolve), incorrect character (shake, glitch, bounce, flash), word completion (fade, slide, pop, none), caret (smooth glide, blink, pulse, static), streak (glow, pop, confetti every 25, none), progress bar (smooth, spring, instant), errors (word shake, text flash, subtle nudge, none), race movement (smooth, bounce, sprint, instant; minimal in Race) and background (rising particles, ambient glow, none; Cyber adds scan lines). Intensity low/medium/high scales distances, never timings. **Reduced motion** (also forced by the device's setting): nothing moves, typing effects become soft fades. **Particle effects** off removes particles everywhere (typing effects, confetti, race dust, finish celebration, background). Preset cards preview on hover and the customise panel has a self-typing preview with a mistake and the progress bar, both running the test's own animation code (`lib/char-motion.ts`). Animations change only transforms, opacity, filters and colours, so the caret and line scroll keep their layout positions. Documents saved before a choice existed take it from their saved preset (a Calm player stays calm) |
| Typing effects | A correctly typed character leaves with an effect: particle dissolve, mini explosion, smoke fade, glitch, liquid splash, shrink & fade, fold & collapse, speed fly away, magnetic pull (into the caret), rotation fade or vertical drop, or random (a different one per character, chosen from its position). Keystroke motion on the typed character: pop, key press bounce, wave (through the next letters), glow pulse, impact (squash and a ring) or none. Speed 50–200%, intensity 10–100%, particle density 0–100%, presets (Subtle, Balanced = default, Showtime, Surprise me), reset to default. Settings → Typing, the quick settings (Effects tab) and the race gear show the style grid (each style previews on hover) and a line that types itself with the current settings. **Gentle effects** (reduced motion): characters fade in place in the accent colour, with no movement, particles or keystroke motion; always used when the device asks for reduced motion. Effects stop with motion off and never play in blind mode (they would reveal correctness) |
| Effects engine | `lib/typing-effects.ts`: one canvas over the text, outside its layout. The keystroke only queues the character's element; on the next animation frame the engine reads its position once and draws the copy and its particles, and the typed character fades back in underneath (Web Animations, opacity only). Nothing reads or changes the text, the caret, the engine's state, wpm or accuracy. The loop runs only while effects are alive, particles and glyphs are capped (500/90, oldest first), particles use no blur filters, and per-glyph randomness is seeded so glitches don't flicker |
| Live stats | Timer, wpm, accuracy, streak, progress bar and keyboard finger colours, each on or off |
| Sound | Off/on (account setting), plus style (click, soft, typewriter), volume and error tone (stored on this device). Synthesised with Web Audio |
| Settings storage | Signed in: account settings (synced). Signed out: this browser. The last test setup is remembered in this browser |
| Result | WPM, accuracy, raw, consistency, characters, time; speed chart (wpm and raw on one axis, errors, tooltip, table view); keyboard heatmap; keys costing the most (or the slowest keys after an error-free test); copy result |
| Mobile | Responsive toolbar, three-line text window, Grid Board hidden; tapping the text opens the keyboard; decimal keypad for numeric tests |
