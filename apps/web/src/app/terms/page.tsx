import { LandingPageView } from "@/features/seo/components/landing-page";
import { PageContents } from "@/features/seo/components/page-contents";
import { pageMetadata } from "@/features/seo/metadata";
import { TERMS } from "@/features/seo/site-pages";

export const metadata = pageMetadata(TERMS);

export default function TermsPage() {
  return <LandingPageView page={TERMS} above={<PageContents page={TERMS} />} />;
}
