import type { Metadata } from "next";

import { PrivacySettings } from "@/features/profile/components/privacy-settings";

export const metadata: Metadata = { title: "Privacy" };

export default function Page() {
  return <PrivacySettings />;
}
