import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { ChallengesView } from "@/features/challenges/components/challenges-view";
import { PageSections } from "@/features/seo/components/page-sections";
import { pageMetadata } from "@/features/seo/metadata";

export const metadata = pageMetadata({
  path: "/challenges",
  title: "Typing challenge: a new one every day and every week",
  description:
    "Take today's typing challenge: a set text with a speed and accuracy goal. A new one starts every day and every week, and you can retry as often as you like.",
});

const ABOUT_CHALLENGES = [
  {
    heading: "How the typing challenges work",
    paragraphs: [
      "Each challenge sets a text and a goal: an accuracy to reach, usually together with a speed. The daily one changes at midnight UTC and the weekly one lasts seven days. Everyone gets the same challenge, and only a verified result counts.",
      "Reaching the goal earns XP once. After that you can keep playing to beat your own result.",
    ],
  },
  {
    heading: "If the goal is out of reach",
    paragraphs: [
      "Look at what stopped you. If it was mistakes, spend a few minutes on the [accuracy test](/typing-test/accuracy). If it was speed, read [how to type faster](/guides/how-to-type-faster) and come back tomorrow. For a challenge against people instead of a goal, try a [typing race](/race).",
    ],
  },
];

export default function ChallengesPage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-page page-x pt-10 pb-24">
        <div className="mx-auto w-full max-w-content">
          <ChallengesView />
          <div className="mt-16 grid gap-x-12 gap-y-10 border-t border-border pt-10 md:grid-cols-2">
            <PageSections sections={ABOUT_CHALLENGES} />
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
