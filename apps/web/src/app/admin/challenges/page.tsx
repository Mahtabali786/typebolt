import type { Metadata } from "next";

import { ChallengesView } from "@/features/admin/components/challenges-view";

export const metadata: Metadata = { title: "Daily challenges" };

export default function AdminChallengesPage() {
  return <ChallengesView />;
}
