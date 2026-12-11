import { SiteHeader } from "@/components/site-header";
import { TestAmbient } from "@/features/appearance/components/test-ambient";
import { JsonLd } from "@/features/seo/components/json-ld";
import { TYPING_TEST } from "@/features/seo/landing-pages";
import { landingMetadata } from "@/features/seo/metadata";
import { TypingTestClient } from "@/features/typing/components/typing-test-client";
import { absoluteUrl, SITE_NAME } from "@/lib/site";

// The root layout's title template doesn't reach a page in its own folder: name the site here.
export const metadata = {
  ...landingMetadata(TYPING_TEST),
  title: { absolute: `${TYPING_TEST.title} · ${SITE_NAME}` },
};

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

/**
 * The home page is the typing test, and nothing else: the visitor's last setup on the page's own quiet
 * background, in the test's theme, with a fullscreen mode that drops the header too.
 */
export default function HomePage() {
  return (
    <div className="flex min-h-dvh flex-col overflow-x-clip">
      <div className="tt-chrome">
        <SiteHeader />
      </div>
      <main className="mx-auto flex w-full max-w-page flex-1 flex-col justify-center px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
        <h1 className="sr-only">{TYPING_TEST.heading}</h1>
        <TestAmbient />
        <TypingTestClient page />
      </main>
      <JsonLd data={application} />
    </div>
  );
}
