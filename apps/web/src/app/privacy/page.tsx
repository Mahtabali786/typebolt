import { LandingPageView } from "@/features/seo/components/landing-page";
import { PageContents } from "@/features/seo/components/page-contents";
import { pageMetadata } from "@/features/seo/metadata";
import { PRIVACY } from "@/features/seo/site-pages";

export const metadata = pageMetadata(PRIVACY);

export default function PrivacyPage() {
  return <LandingPageView page={PRIVACY} above={<PageContents page={PRIVACY} />} />;
}
