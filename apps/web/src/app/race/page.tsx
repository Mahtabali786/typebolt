import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { RaceLobby } from "@/features/multiplayer/components/race-lobby";
import { PageSections } from "@/features/seo/components/page-sections";
import { pageMetadata } from "@/features/seo/metadata";

export const metadata = pageMetadata({
  path: "/race",
  title: "Typing race: free multiplayer races, live or with friends",
  description:
    "Race other typists live on the same text. Join an open typing race in seconds, start a private room and invite friends, or play ranked against your own level.",
});

const ABOUT_RACES = [
  {
    heading: "How a typing race works",
    paragraphs: [
      "Everyone in the room gets the same text and starts on the same countdown. You see each player's progress as you type, and a word has to be right before you can move on. The first to finish the text cleanly wins.",
      "Quick Join puts you in the next open race. You can play as a guest; an account keeps your results and opens ranked races.",
    ],
  },
  {
    heading: "Race your friends",
    paragraphs: [
      "Create a room, choose “Link only” and send the link. Friends open it in a browser, with nothing to install. You choose the language and the kind of text.",
      "If you can't all be online together, start a [typing competition](/competitions) instead: everybody types the same text whenever they like during the day.",
    ],
  },
  {
    heading: "Typing battles at your own level",
    paragraphs: [
      "Ranked quick match looks for someone close to your speed, so a race is decided by a few words rather than half a page. Your rating moves with every result.",
      "Nobody around? Race a ghost: your own best run, or another player's, replayed beside you as you type.",
    ],
  },
  {
    heading: "Getting ready to race",
    paragraphs: [
      "Because wrong words hold you up, accuracy wins more races than raw speed. Warm up with a [1-minute typing test](/typing-test/1-minute), or work on the [keys that slow you down](/typing-practice).",
    ],
  },
];

export default function RacePage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-page page-x pt-10 pb-24">
        <RaceLobby />
        <div className="mx-auto mt-16 grid w-full max-w-content gap-x-12 gap-y-10 border-t border-border pt-10 md:grid-cols-2">
          <PageSections sections={ABOUT_RACES} />
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
