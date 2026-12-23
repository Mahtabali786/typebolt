# Typing performance and feel

How the typing test stays fast, what used to slow it down, how to measure it properly,
and which settings give the smoothest typing. Read this before changing anything on the
keystroke path (`typing-surface.tsx`, `use-typing-session.ts`, `typing-session.ts`, the
engine in `packages/shared/src/engine`).

## The budget

A keystroke should reach the screen in the next frame: under **8 ms** of work at 120 Hz,
**16 ms** at 60 Hz. Measured in the production build (December 2026):

| Keystroke               | Work before the frame                        |
| ----------------------- | -------------------------------------------- |
| A letter                | ~0.8 ms (p50)                                |
| Space (same line)       | ~1–2 ms, worst ~4 ms                         |
| The first key of a test | ~8–10 ms                                     |
| Space onto a new line   | ~5–13 ms (full render, then the line scroll) |

## How a keystroke travels

1. **Input.** `beforeinput` on the hidden textarea → `use-typing-input` → `session.handle`.
2. **Engine.** `TypingEngine.apply` records the key; `snapshot()` reuses the view of every
   word that typing didn't touch, so a snapshot creates almost nothing new.
3. **Fast path.** `useDeferredText` asks the surface's `patch()` to show the change
   directly on the DOM: letter colours, the wavy underline of a wrong word, the caret mark
   and the caret's position. It covers letters, a word's last letter and **Space to the next
   word on the same line**. The browser paints that in the next frame. Space onto a new
   line renders at once, so the caret and the line scroll move together.
4. **React, after the paint.** The same state renders a frame later (it matches what the
   fast path drew). Anything the fast path can't draw (a new
   line, extra letters, backspace into the previous word) renders at once instead.
5. **Stats.** WPM, accuracy and the progress bar render after the paint too
   (`useDeferredLiveSnapshot`), never before a letter.
6. **Caret.** A CSS transform transition on its own layer (`caret-glide.ts`): an even
   100 ms linear glide to each letter, which reads as one continuous movement while you
   type. On a gap between words it keeps the letters' height (`letterBox`), so it never
   twitches or jumps at word ends. Keep the glide as it is: shortening it, tying it to the
   typing speed, or easing it each made the caret feel worse, and were reverted.

## What used to slow it down (fixed)

| Problem                                                                          | Effect                                            | Fix                                           |
| -------------------------------------------------------------------------------- | ------------------------------------------------- | --------------------------------------------- |
| The sound engine opened the audio device (`new AudioContext()`) on the first key | ~350–400 ms freeze on the first key of every test | Opened while the page is idle (`warmAudio`)   |
| Shift, Tab, Esc, Caps Lock and arrow sounds were built on first use              | 15–25 ms on those keys (Shift: every capital)     | Built one by one while idle (`preloadSounds`) |
| Space and a word's last letter waited for a full React render                    | ~5–19 ms on every word, the "stuck" Space         | Both on the fast path                         |
| Every snapshot rebuilt every word, ten times a second                            | Garbage and comparisons on every key and tick     | Word views cached in the engine               |
| The background pattern repainted with the text                                   | Paint cost on every key                           | Its own compositor layer (`contain: strict`)  |
| The text box's layout touched the page                                           | New words relaid out the whole page               | `contain: layout style`                       |
| Live stats rendered before the letter                                            | Their render on the critical path                 | Rendered after the paint                      |
| Settings opened over a blurred page                                              | Stuttering open animation                         | Plain dim, no blur                            |
| The default font wasn't preloaded                                                | The text jumped when Roboto Mono arrived          | Preloaded                                     |
| The results chart tooltip moved with `left`                                      | Layout shifts on hover                            | Moved with `transform`                        |
| Word spacing never reached the test text                                         | The setting did nothing                           | The gap box takes `--tl-word-gap`             |

## Measuring it properly

- **Use the production build.** `next dev` runs React several times slower and adds dev
  tooling to every event. Build and run `next build` + `next start` before judging the
  feel or reading the numbers.
- **DevTools' Interactions panel** reports the whole time until the next frame is shown,
  including waiting for a 60 Hz refresh. 16–40 ms there is normal; what matters is the
  _processing_ time (expand an entry). A **keyboard** entry on **body** is a shortcut (Tab,
  Esc, Enter on results), not typing; typing shows on the textarea.
- **Open DevTools slows the page itself**, especially with the Performance panel recording
  or React DevTools installed. Feel the speed with DevTools closed.
- **Browser extensions** that read every page (grammar checkers, password managers,
  translators) listen to the same key events. Test in a profile without them.
- **Layout shifts** of 0.001–0.01 are invisible. Hover over the results chart used to add
  some; it no longer does.

## Settings for the smoothest typing

Most of the effects are cheap, but these make the biggest difference on a slow machine.
All are in the test's Settings (Esc) unless noted.

| Setting                                         | Smoothest choice                  | Why                                                        |
| ----------------------------------------------- | --------------------------------- | ---------------------------------------------------------- |
| Theme                                           | **Light**, **Dark** or **Simple** | Flat colours; nothing to blend                             |
| Background pattern                              | Off, or low strength              | One fewer full-screen layer                                |
| Animation (motion)                              | **Minimal** (the default)         | Letters only change colour                                 |
| Caret effect                                    | None                              | Flames and energy effects animate every frame              |
| Particles / background effect                   | Off / None                        | Continuous animation behind the text                       |
| Smooth caret                                    | On                                | Glides evenly on the compositor                            |
| Show keyboard                                   | Off                               | One fewer thing redrawn per key                            |
| Pace caret                                      | Off if you don't use it           | A timer per character                                      |
| Sound on keypress                               | Fine either way                   | Prepared ahead; costs nothing per key now                  |
| Light mode (Settings → Appearance)              | Auto, or On for old laptops       | Turns every effect into its light version when frames drop |
| Hide interface while typing (Settings → Typing) | On                                | Less on screen while you type                              |

## Font, size and spacing

The defaults are tuned for speed reading the next words:

- **Font: Roboto Mono** (or JetBrains Mono, Fira Code, Geist Mono). Monospace keeps every
  letter the same width, so the caret moves the same distance each key and words never
  reflow as you type. Ligatures are turned off in the test text, so `==` or `fi` never merge.
- **Size: 28 px** on a laptop or desktop (range 24–32). Smaller lets your eyes take in more
  words ahead; larger is easier at a distance. Phones scale it down automatically.
- **Line height: 1.6.** Lower crowds the lines; higher spreads them so the eye travels more.
- **Letter spacing: 0.02 em** (a touch of air between letters) and **word spacing:
  0.15 em** on top of the one-character gap, so words stay clearly apart when you read
  ahead. Both are in Settings → Font; raise word spacing if words still run together.
- **Visible lines: 3–4.** Enough to read ahead without moving your eyes far.

Settings → Typing and Settings → Keyboard each end with **Restore defaults**, which puts
back this setup (keeping your language and keyboard layout).

## Your computer and browser

- Keep **hardware acceleration** on (Chrome: Settings → System).
- A **120 Hz or faster display** halves the wait between a key and the frame that shows it.
- Plug in a laptop or use its balanced or performance power mode: battery saver
  throttles the browser.
- Close heavy tabs (video, other web apps) while testing.

## Rules for future changes

- Never add work that runs on every animation frame while typing; use CSS transitions on
  `transform`/`opacity`, or the compositor.
- Anything read on a keystroke must be cheap: no `getComputedStyle` loops, no new objects
  per word, no layout reads after DOM writes.
- New keystroke behaviour should extend the fast path (`patch`/`revert` in
  `typing-surface.tsx`), with `revert` restoring every element `patch` touched.
- Don't block the first key: anything heavy that a test needs (audio, fonts, data) must
  load while the page is idle.
- Move floating things (tooltips, markers) with `transform`, not `left`/`top`.
