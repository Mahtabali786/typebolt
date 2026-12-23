import { ButtonLink } from "@/components/ui/button";
import { LandingPageView } from "@/features/seo/components/landing-page";
import { TYPING_PRACTICE } from "@/features/seo/landing-pages";
import { pageMetadata } from "@/features/seo/metadata";

export const metadata = pageMetadata(TYPING_PRACTICE);

export default function TypingPracticePage() {
  return (
    <LandingPageView page={TYPING_PRACTICE}>
      <div className="flex flex-wrap gap-3">
        <ButtonLink href="/practice">Open your practice plan</ButtonLink>
        <ButtonLink href="/signup" variant="secondary">
          Create a free account
        </ButtonLink>
      </div>
    </LandingPageView>
  );
}
