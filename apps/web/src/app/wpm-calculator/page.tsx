import { LandingPageView } from "@/features/seo/components/landing-page";
import { WpmCalculator } from "@/features/seo/components/wpm-calculator";
import { WPM_CALCULATOR } from "@/features/seo/landing-pages";
import { pageMetadata, webApplication } from "@/features/seo/metadata";
import { SITE_NAME } from "@/lib/site";

export const metadata = pageMetadata(WPM_CALCULATOR);

export default function WpmCalculatorPage() {
  return (
    <LandingPageView
      page={WPM_CALCULATOR}
      above={<WpmCalculator />}
      structuredData={webApplication(WPM_CALCULATOR, `${SITE_NAME} WPM calculator`)}
    />
  );
}
