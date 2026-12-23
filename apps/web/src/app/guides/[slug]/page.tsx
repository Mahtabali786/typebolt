import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { LandingPageView } from "@/features/seo/components/landing-page";
import { guide, GUIDE_SLUGS } from "@/features/seo/guides";
import { article, pageMetadata } from "@/features/seo/metadata";

/** Only the guides defined in guides.ts exist; anything else is a 404. */
export const dynamicParams = false;

export function generateStaticParams() {
  return GUIDE_SLUGS.map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps<"/guides/[slug]">): Promise<Metadata> {
  const page = guide((await params).slug);
  return page ? pageMetadata(page) : {};
}

export default async function GuidePage({ params }: PageProps<"/guides/[slug]">) {
  const page = guide((await params).slug);
  if (!page) notFound();
  return (
    <LandingPageView
      page={page}
      parents={[{ name: "Typing guides", path: "/guides" }]}
      structuredData={article(page)}
    />
  );
}
