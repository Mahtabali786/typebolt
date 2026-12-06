import { SiteHeader } from "@/components/site-header";
import { ButtonLink } from "@/components/ui/button";

export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex max-w-md flex-col items-center px-6 pt-32 text-center">
        <p className="font-mono text-sm text-accent">404</p>
        <h1 className="mt-3 text-3xl font-bold tracking-tight">This key isn’t mapped.</h1>
        <p className="mt-3 text-fg-muted">The page you’re looking for doesn’t exist.</p>
        <ButtonLink href="/" className="mt-8">
          Back home
        </ButtonLink>
      </main>
    </>
  );
}
