import type { Metadata } from "next";
import Link from "next/link";

import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { ButtonLink } from "@/components/ui/button";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex max-w-md flex-col items-center px-6 pt-32 pb-24 text-center">
        <p className="text-sm text-accent">404</p>
        <h1 className="mt-3 text-3xl font-bold tracking-tight">This key isn’t mapped.</h1>
        <p className="mt-3 text-fg-muted">
          The page you’re looking for doesn’t exist, or it has moved. Every page we have is listed
          below.
        </p>
        <ButtonLink href="/" className="mt-8">
          Take a typing test
        </ButtonLink>
        <p className="mt-4 text-sm text-fg-muted">
          or{" "}
          <Link href="/race" className="underline underline-offset-4 hover:text-fg">
            join a race
          </Link>
        </p>
      </main>
      <SiteFooter />
    </>
  );
}
