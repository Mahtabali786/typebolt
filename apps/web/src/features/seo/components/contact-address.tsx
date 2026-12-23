import { CONTACT_EMAIL } from "@/lib/site";

/** The address to write to, or an honest line while none is set (NEXT_PUBLIC_CONTACT_EMAIL). */
export function ContactAddress() {
  return (
    <div className="rounded-2xl border border-border bg-surface p-5 sm:p-6">
      <h2 className="text-sm font-semibold">Email</h2>
      {CONTACT_EMAIL ? (
        <a
          href={`mailto:${CONTACT_EMAIL}`}
          className="mt-1 inline-block text-lg font-medium break-all text-accent hover:underline"
        >
          {CONTACT_EMAIL}
        </a>
      ) : (
        <p className="mt-1 text-fg-muted">Our email address will be published here soon.</p>
      )}
    </div>
  );
}
