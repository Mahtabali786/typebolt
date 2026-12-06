import type { Metadata } from "next";

import { TypingSettings } from "@/features/profile/components/typing-settings";

export const metadata: Metadata = { title: "Typing" };

export default function Page() {
  return <TypingSettings />;
}
