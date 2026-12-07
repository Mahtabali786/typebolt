import type { Metadata } from "next";

import { SettingsView } from "@/features/admin/components/settings-view";

export const metadata: Metadata = { title: "Platform settings" };

export default function AdminSettingsPage() {
  return <SettingsView />;
}
