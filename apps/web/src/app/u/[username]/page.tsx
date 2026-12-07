import type { Metadata } from "next";

import { SiteHeader } from "@/components/site-header";
import { ProfileView } from "@/features/social/components/profile-view";

export async function generateMetadata({ params }: PageProps<"/u/[username]">): Promise<Metadata> {
  const { username } = await params;
  return { title: `@${decodeURIComponent(username)}` };
}

export default async function ProfilePage({ params }: PageProps<"/u/[username]">) {
  const { username } = await params;
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-5xl px-6 pt-8 pb-24">
        <ProfileView username={decodeURIComponent(username).toLowerCase()} />
      </main>
    </>
  );
}
