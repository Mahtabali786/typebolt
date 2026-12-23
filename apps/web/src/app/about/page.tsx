import { LandingPageView } from "@/features/seo/components/landing-page";
import { pageMetadata } from "@/features/seo/metadata";
import { ABOUT } from "@/features/seo/site-pages";

export const metadata = pageMetadata(ABOUT);

export default function AboutPage() {
  return <LandingPageView page={ABOUT} />;
}
