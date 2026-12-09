# Appearance & experience

Site-wide themes, background scenes, visual effects, typing ambience and race effects
(Settings → Appearance). One global system: no page draws its own.

## Where things live

| Part | File |
|---|---|
| Settings contract, modes, repair | `packages/shared/src/contracts/appearance.ts` (stored as `display.appearance` in the typing display document, so it syncs with the account, or this browser for visitors) |
| Runtime store (one source, selected by slice) | `apps/web/src/stores/appearance-store.ts` |
| Sync settings → store → `<html>` (accent, `--fx-*` variables, low-power check, page visibility) | `features/appearance/components/appearance-sync.tsx` |
| Light/dark and `data-app-theme`, pre-paint script (no flash of the wrong theme) | `providers/theme-sync.tsx` |
| Theme tokens, scene and effect styles | `app/appearance.css` |
| The global layer (background, effects; mounted once in `AppProviders`) | `features/appearance/components/appearance-layer.tsx` |
| Scenes: CSS (most), canvas (digital rain, neon trails) and pointer canvases (particle connections, interactive waves), lazy-loaded | `features/appearance/scenes/*`, `components/scene-view.tsx` |
| Canvas loop (≤1.5× pixels, fps cap, paused when hidden, one still frame) and shared pointer | `features/appearance/lib/canvas-loop.ts` |
| Settings page | `features/appearance/components/experience-settings.tsx` |

## Themes

TypingLab (the default; follows Light/Dark/System), Midnight Pro, Deep Ocean, Obsidian, Forest,
Warm Espresso, Paper White, Soft Sage and Cyber Arena. Each overrides every design token
(background, surfaces, borders, text, muted text, accent and its ink and soft tint, a second
accent, status colours, chart colour, shadow and a faint page backdrop) on `<html>` or on any
element with `data-app-theme` (the settings previews). Named themes decide light or dark
themselves. Body text is at least 14.5:1 against the background in every theme, muted text at
least 5.8:1, and text on the accent at least 5.1:1. A custom accent replaces the theme's and
picks black or white ink for contrast. Typing test themes (Settings → Typing → Theme) still
recolour the test area only; their "app" choice follows the site theme.

## Background scenes and effects

29 scenes (snowfall, particles, aurora, liquid waves, starfield with shooting stars, fireflies,
rainfall, engineering/perspective grids, dot matrix, hexagons, wireframe mesh, topographic
lines, concentric rings, circuit board, glass, gradient orbs, mesh gradient, bokeh, film grain,
holographic, spotlight, neon trails, digital rain, retro pixels, smoke, energy field, floating
geometry, galaxy) and 11 effects (cursor glow, spotlight, parallax, grid pulse, particle
connections, breathing, light sweep, shimmer, ripples, edge glow, interactive waves), chosen
independently of the theme. Scenes take their colours from the theme's tokens. Element
positions come from a seeded random, so a scene renders the same every time.

Controls: background opacity, animation intensity, speed and particle density, and the modes
Performance (nothing moves), Balanced (default: the site as it was, with quiet race touches),
Immersive and Focus. Changing anything by hand makes the mode Custom; Reset to defaults.

## Typing and racing

Typing ambience: the active line lit behind the text, a trail under what's typed on the line,
and light at the bottom of the page following the live speed (`--fx-speed-light`). The
settings page also offers character exit (particles, fade), keystroke feedback and the caret
look, all mapped onto the typing settings, not duplicated.

Race effects: a racing grid in the lanes while racing, avatar glow in each racer's colour, a
cinematic countdown (letterbox bars and a vignette that open at GO), finish lights in the
medal colour, the victory celebration, and the results easing in. Trails and speed lines are
the Race settings' own.

## The typing test page

`/typing-test` is the test and nothing else: the header, the test on the page's background
(no panel), and a fullscreen button that hides the header too (the browser's fullscreen, or
the page-only version where that is refused). While it is open the whole page takes the test's
theme from Settings → Typing → Theme (`testPage`/`testTheme` in the appearance store; ThemeSync
puts `data-typing-theme` on `<html>`, AppearanceSync the test's accent), so the page, header,
background and test always match and change together. The pre-paint script does the same on
that path, so there is no flash of the site theme. With no background scene chosen the page
shows its own quiet one (`TestAmbient`: a fading grid and two slow accent glows), except in
the Performance and Focus modes. The other test pages (`/typing-test/<variant>`) keep their
explanatory content.

## Performance and accessibility

Everything animates transform and opacity only, with gradients instead of blur filters, behind
the content (ripples and edge glow are in front but click-through). CSS animations pause while
the tab is hidden (`data-page-hidden`); canvas loops stop. Reduced motion (the system, or the
setting) and low-powered devices (≤2 cores, ≤2 GB, or Save-Data) hold everything still:
scenes show a still frame, pointer effects are off, canvas scenes use their CSS versions.
Typing never re-renders the layer: it reads only the store, and typing effects write CSS
variables directly.
