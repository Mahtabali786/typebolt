import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { LandingPageView } from "@/features/seo/components/landing-page";
import { TEST_VARIANT_SLUGS, testVariant } from "@/features/seo/landing-pages";
import { pageMetadata } from "@/features/seo/metadata";

/** Only the variants defined in landing-pages.ts exist; anything else is a 404. */
export const dynamicParams = false;

export function generateStaticParams() {
  return TEST_VARIANT_SLUGS.map((variant) => ({ variant }));
}

export async function generateMetadata({
  params,
}: PageProps<"/typing-test/[variant]">): Promise<Metadata> {
  const page = testVariant((await params).variant);
  return page ? pageMetadata(page) : {};
}

export default async function TestVariantPage({ params }: PageProps<"/typing-test/[variant]">) {
  const page = testVariant((await params).variant);
  if (!page) notFound();
  return <LandingPageView page={page} />;
}
