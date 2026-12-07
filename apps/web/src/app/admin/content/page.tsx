import type { Metadata } from "next";

import { ContentManager } from "@/features/content/components/content-manager";

export const metadata: Metadata = { title: "Content" };

export default function AdminContentPage() {
  return <ContentManager />;
}
