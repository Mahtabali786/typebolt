import type { Metadata } from "next";

import { SiteHeader } from "@/components/site-header";
import { ProfileView } from "@/features/social/components/profile-view";

export async function generateMetadata({ params }: PageProps<"/u/[username]">): Promise<Metadata> {
  const { username } = await params;
  // Profiles are user-generated and personal: reachable by link, not listed in search.
  return { title: `@${decodeURIComponent(username)}`, robots: { index: false, follow: false } };
}

export default async function ProfilePage({ params }: PageProps<"/u/[username]">) {
  const { username } = await params;
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-page page-x pt-10 pb-24">
        <div className="mx-auto w-full max-w-content">
          <ProfileView username={decodeURIComponent(username).toLowerCase()} />
        </div>
      </main>
    </>
  );
}
