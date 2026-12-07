import { SiteHeader } from "@/components/site-header";
import { ButtonLink } from "@/components/ui/button";
import { SystemStatus } from "@/features/system/components/system-status";
import { WordsPreview } from "@/features/typing/components/words-preview";

export default function HomePage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-6xl px-6 pt-16 pb-24">
        <section className="mx-auto max-w-2xl text-center">
          <h1 className="mt-6 text-5xl font-bold tracking-tight text-balance sm:text-6xl">
            Type with intent.
          </h1>
          <p className="mt-5 text-lg text-pretty text-fg-muted">
            TypingLab measures every keystroke, shows you exactly where you hesitate, and turns it
            into practice that makes you faster.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <ButtonLink href="/test" className="h-11 px-6">
              Start typing ↵
            </ButtonLink>
            <ButtonLink href="/signup" variant="secondary" className="h-11 px-6">
              Create an account
            </ButtonLink>
          </div>
          <p className="mt-3 text-xs text-fg-muted">
            Free · no sign-up needed · works with any keyboard layout
          </p>
        </section>

        <div className="mx-auto mt-14 grid max-w-4xl gap-5 md:grid-cols-[1.6fr_1fr]">
          <WordsPreview />
          <SystemStatus />
        </div>
      </main>
    </>
  );
}
