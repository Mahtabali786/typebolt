import { absoluteUrl, SITE_NAME } from "@/lib/site";
import { LandingPageView } from "@/features/seo/components/landing-page";
import { TEST_VARIANTS, TYPING_TEST } from "@/features/seo/landing-pages";
import { landingMetadata } from "@/features/seo/metadata";
import Link from "next/link";

export const metadata = landingMetadata(TYPING_TEST);

const application = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: `${SITE_NAME} typing test`,
  url: absoluteUrl(TYPING_TEST.path),
  description: TYPING_TEST.description,
  applicationCategory: "EducationalApplication",
  operatingSystem: "Any",
  browserRequirements: "Requires JavaScript",
  offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
};

/** The main typing test: the visitor's last setup, plus the guide to every other test. */
export default function TypingTestPage() {
  return (
    <LandingPageView page={TYPING_TEST} structuredData={application}>
      <section>
        <h2 className="text-xl font-semibold tracking-tight">All typing tests</h2>
        <ul className="mt-3 grid gap-2 sm:grid-cols-2">
          {TEST_VARIANTS.map((variant) => (
            <li key={variant.path}>
              <Link href={variant.path} className="text-accent hover:underline">
                {variant.heading}
              </Link>
              <span className="block text-sm text-fg-muted">{variant.intro.split(". ")[0]}.</span>
            </li>
          ))}
        </ul>
      </section>
    </LandingPageView>
  );
}
