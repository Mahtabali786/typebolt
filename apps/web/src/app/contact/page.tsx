import { ContactAddress } from "@/features/seo/components/contact-address";
import { LandingPageView } from "@/features/seo/components/landing-page";
import { pageMetadata } from "@/features/seo/metadata";
import { CONTACT } from "@/features/seo/site-pages";

export const metadata = pageMetadata(CONTACT);

export default function ContactPage() {
  return <LandingPageView page={CONTACT} above={<ContactAddress />} />;
}
