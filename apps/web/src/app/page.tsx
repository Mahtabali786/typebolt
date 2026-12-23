import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { TestAmbient } from "@/features/appearance/components/test-ambient";
import { JsonLd } from "@/features/seo/components/json-ld";
import { TYPING_TEST } from "@/features/seo/landing-pages";
import { pageMetadata, siteGraph, webApplication } from "@/features/seo/metadata";
import { PreviewText } from "@/features/typing/components/preview-text";
import { TypingTestClient } from "@/features/typing/components/typing-test-client";
import { SITE_NAME } from "@/lib/site";

// The root layout's title template doesn't reach a page in its own folder: name the site here.
export const metadata = {
  ...pageMetadata(TYPING_TEST),
  title: { absolute: `${TYPING_TEST.title} · ${SITE_NAME}` },
};

/**
 * The home page is the typing test, and nothing else on the first screen: the visitor's last
 * setup on the page's own quiet background, in the test's theme, with a fullscreen mode that
 * drops the header too. Only the footer, the way to every other page, is below that screen; it
 * fades out with the rest of the interface while typing.
 */
export default function HomePage() {
  return (
    <>
      <div className="flex min-h-dvh flex-col overflow-x-clip">
        <div className="tt-chrome">
          <SiteHeader />
        </div>
        <main className="mx-auto flex w-full max-w-page flex-1 flex-col page-x pt-8 pb-12 sm:pt-12 short:pt-9 short:pb-6">
          <h1 className="sr-only">{TYPING_TEST.heading}</h1>
          <TestAmbient />
          <TypingTestClient page>
            <PreviewText />
          </TypingTestClient>
        </main>
      </div>
      <div className="tt-chrome transition-opacity duration-300 typing:opacity-0">
        <SiteFooter />
      </div>
      <JsonLd data={siteGraph} />
      <JsonLd data={webApplication(TYPING_TEST, `${SITE_NAME} typing test`)} />
    </>
  );
}
