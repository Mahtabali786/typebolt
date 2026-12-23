import { buildTest, DEFAULT_TEST_SETUP, normalizeSetup, type TestSetup } from "@typinglab/shared";

/**
 * The words of a first visit, shown before the test's code has loaded. The server puts a few
 * texts in the page, an inline script picks one and draws it before the first paint
 * (components/preview-text.tsx), and the test then starts from the same seed: what was
 * already on screen is what gets typed. Returning visitors have their own setup and look, and
 * the code in their cache, so they wait the short moment as before.
 */

/** Random words: texts to pick from, per page. Passages and code start with a set one. */
const VARIANTS = 24;
/** More than the visible lines hold on the widest screen; the test brings the rest. */
const PREVIEW_CHARS = 320;

declare global {
  interface Window {
    __tlPreviewSeed?: number | undefined;
  }
}

export const previewSetup = (preset?: Partial<TestSetup>): TestSetup =>
  normalizeSetup({ ...DEFAULT_TEST_SETUP, ...preset });

export interface PreviewVariant {
  seed: number;
  text: string;
}

/** Spread out, so neighbouring texts don't start alike. */
export const previewSeedAt = (index: number) => (index + 1) * 48_271_013;

/** The texts for a page's test, exactly as the test will build them from the same seeds. */
export function previewVariants(setup: TestSetup): PreviewVariant[] {
  const seen = new Set<string>();
  const variants: PreviewVariant[] = [];
  // Passages and code differ in length, and the word count beside the text must match it.
  const count = setup.mode === "time" || setup.mode === "words" ? VARIANTS : 1;
  for (let index = 0; index < count; index++) {
    const seed = previewSeedAt(index);
    const { engine, display } = buildTest(setup, seed);
    const text =
      display.layout === "code"
        ? // The test skips empty lines.
          engine.text.replace(/\n\s*\n/g, "\n")
        : engine.text.length <= PREVIEW_CHARS
          ? engine.text
          : engine.text.slice(0, engine.text.lastIndexOf(" ", PREVIEW_CHARS));
    if (seen.has(text)) continue;
    seen.add(text);
    variants.push({ seed, text });
  }
  return variants;
}

/** The seed of the words on screen while the test takes over from them; null otherwise. */
export const previewSeed = (): number | null => window.__tlPreviewSeed ?? null;

/** Once the test has settled in, later tests are ordinary ones. */
export function forgetPreview(): () => void {
  const timer = setTimeout(() => {
    window.__tlPreviewSeed = undefined;
  }, 500);
  return () => {
    clearTimeout(timer);
  };
}
