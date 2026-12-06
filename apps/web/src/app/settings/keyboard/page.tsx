import type { Metadata } from "next";

import { KeyboardSettings } from "@/features/profile/components/keyboard-settings";

export const metadata: Metadata = { title: "Keyboard" };

export default function Page() {
  return <KeyboardSettings />;
}
