import type { Metadata } from "next";

import { NotificationSettings } from "@/features/profile/components/notification-settings";

export const metadata: Metadata = { title: "Notifications" };

export default function Page() {
  return <NotificationSettings />;
}
