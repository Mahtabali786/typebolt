import {
  CODE_LANGUAGES,
  CODE_SNIPPETS,
  ENGLISH_PARAGRAPHS,
  URDU_PARAGRAPHS,
} from "@typinglab/shared";

import type { Difficulty, PassageKind } from "../../src/generated/prisma/client.js";

/**
 * Seeded passages. All text is original. Built-in paragraphs and code snippets come from
 * @typinglab/shared so the typing test and the academy share them; the rest is academy
 * and examination material. Passages are upserted by slug.
 */
export interface SeedPassage {
  slug: string;
  languageCode: string;
  kind: PassageKind;
  title: string;
  content: string;
  attribution?: string;
  codeLanguage?: string;
  difficulty: Difficulty;
}

const LONG_FORM: SeedPassage[] = [
  {
    slug: "long-the-workshop",
    languageCode: "en",
    kind: "PARAGRAPH",
    title: "The workshop",
    difficulty: "INTERMEDIATE",
    content: `The workshop at the end of the lane had belonged to the same family for three generations, and it looked like it. Every wall was covered with tools hung on nails, each one outlined in paint so that an empty space told you at once what was missing. The bench along the window was scarred with a century of small accidents: burns from a soldering iron, a groove where a saw had slipped, a round stain where someone had always set down a mug of tea at four o'clock.

People brought things there that nobody else would look at. A clock that had stopped in the year the owner's mother died. A radio with a cracked case and one working speaker. A child's bicycle that had been left out in the rain for two winters. The woman who ran the place now would turn each object over slowly, ask where it had been and what it used to do, and then name a price that was always a little lower than you expected and a date that was always a little later.

She said that most repairs were not difficult, only patient. A stuck mechanism usually needed cleaning more than replacing. A wire that had worked loose could be found by following it carefully from one end to the other, without guessing. The real skill, she said, was resisting the urge to start fixing before you understood what was wrong, because a confident mistake could turn a small problem into a large one.

Her customers rarely saw the work itself. They saw the object return, wrapped in brown paper, with a short note in pencil describing what had been done. The clock ran again. The radio found its stations. The bicycle came back with new brakes and the old bell, polished, because the child had asked for the bell to stay. Those notes were often kept long after the object itself had been replaced, folded into drawers and books, a record of something that had been looked after properly.`,
  },
  {
    slug: "long-night-train",
    languageCode: "en",
    kind: "PARAGRAPH",
    title: "The night train",
    difficulty: "INTERMEDIATE",
    content: `The night train left the city a few minutes after eleven, and for the first hour it was hard to believe it was going anywhere. It crept past warehouses and sidings, paused at signals for no visible reason, and let the lights of the suburbs drift by so slowly that you could read the names of the shops. Then, somewhere past the last station, it seemed to make up its mind. The carriages straightened, the rhythm of the wheels settled into a steady beat, and the dark fields outside began to move.

In the small compartment there were four bunks, a folding table and a window that could be opened exactly five centimetres. A retired teacher in the lower bunk had brought a flask of soup and a thick novel, and she offered both to anyone who looked hungry or bored. A young engineer above her worked on a laptop until the battery died, then lay awake listening to music with his eyes closed. The third passenger, a farmer travelling home after selling his sheep at a market, fell asleep almost at once and snored with great dignity.

At two in the morning the train stopped at a station that seemed to exist only for itself. There was a single lamp, a bench, a clock that showed the wrong time, and a man in a uniform who walked the length of the platform, looked at nothing in particular, and blew a whistle. Nobody got on and nobody got off. A few minutes later the train moved again, and the lamp slid away behind it into the dark.

By dawn the land had changed completely. Flat fields had become hills, and the hills were covered with pine trees still holding a little snow. The teacher was awake first, standing at the window with her coat over her shoulders, watching a river run alongside the track. When the others woke she poured the last of the soup into three cups and said that this was the best part of the journey, the part you could never photograph properly, so you had to remember it instead.`,
  },
  {
    slug: "long-learning-curve",
    languageCode: "en",
    kind: "PARAGRAPH",
    title: "On learning slowly",
    difficulty: "ADVANCED",
    content: `There is a particular frustration that comes in the second week of learning any new skill. The first week is exciting because everything is new and progress is obvious: yesterday you could not do something at all, and today you can do it badly. By the second week the novelty has gone, the mistakes are familiar, and the improvement has become too small to notice from one day to the next. This is the point where most people quietly decide that they are not the kind of person who can learn this particular thing.

The decision is usually wrong. What feels like a plateau is often the period in which a skill moves from conscious effort to habit. A beginner at the keyboard looks for every key; an intermediate typist knows where the keys are but still thinks about them; an experienced typist thinks only about the words. The middle stage is uncomfortable precisely because two systems are competing: the slow, careful one you have been using, and the faster, automatic one that is not yet reliable. For a while, both are worse than either will eventually be.

Several practical habits make this stage shorter. Practise often rather than for long: twenty focused minutes a day will do more than a three-hour session at the weekend. Practise accurately before you practise quickly, because the patterns you repeat are the patterns you keep, mistakes included. Keep a simple record of your results, not to judge yourself but to notice the trend that daily experience hides. And choose material that is slightly too difficult, so that every session asks something of you without overwhelming you.

Above all, measure progress in months rather than days. A typist who gains one word per minute each week will not feel the difference on any single morning, but will be twenty words per minute faster by the end of the season. The improvement was happening the whole time; it simply was not visible from close up. Learning slowly is still learning, and it is usually the kind that lasts.`,
  },
];

const TRANSCRIPTION: SeedPassage[] = [
  {
    slug: "transcription-office-memo",
    languageCode: "en",
    kind: "TRANSCRIPTION",
    title: "Dictated memo",
    difficulty: "BEGINNER",
    content: `To: All staff
From: Facilities Office
Subject: Building maintenance on Saturday

Please note that the main building will be closed on Saturday from 8:00 a.m. until 4:00 p.m. while the heating system is serviced. The car park will remain open, but the north entrance will be locked for the whole day.

If you need to collect anything from your desk, please do so before 6:00 p.m. on Friday. Any questions can be sent to the facilities desk on extension 2214.

Thank you for your patience.`,
  },
  {
    slug: "transcription-meeting-minutes",
    languageCode: "en",
    kind: "TRANSCRIPTION",
    title: "Meeting minutes",
    difficulty: "INTERMEDIATE",
    content: `Minutes of the planning committee, 14 March

Present: A. Rahman (chair), J. Okafor, L. Moreau, S. Tanaka
Apologies: P. Novak

1. The minutes of the previous meeting were approved without changes.
2. Budget: J. Okafor reported that spending is 4% below plan for the quarter. The committee agreed to move the unspent amount to the training budget.
3. New premises: L. Moreau presented three options. The committee asked for a cost comparison, including transport, before the next meeting.
4. Any other business: S. Tanaka reminded members that annual reports are due on 30 April.

The meeting closed at 11:45. Next meeting: 11 April, 10:00, room 3B.`,
  },
  {
    slug: "transcription-interview",
    languageCode: "en",
    kind: "TRANSCRIPTION",
    title: "Interview transcript",
    difficulty: "ADVANCED",
    content: `INTERVIEWER: Thank you for coming in today. Could you start by telling us how you got into restoration work?

GUEST: Of course. I trained as a carpenter, actually, and for the first few years I was building kitchens. Then a client asked me to repair an old staircase, about 1890 I think, and I realised I enjoyed that far more than anything new.

INTERVIEWER: What makes the old work different?

GUEST: You can't just replace things. You have to understand why someone made a decision a hundred years ago, with the tools they had. Sometimes the "mistake" you want to fix is the reason it's still standing.

INTERVIEWER: And what advice would you give someone starting out?

GUEST: Go slowly, take photographs of everything before you touch it, and never throw away a piece until the job is finished. You'll be surprised how often you need it.`,
  },
];

const DATA_ENTRY: SeedPassage[] = [
  {
    slug: "data-customer-records",
    languageCode: "en",
    kind: "DATA_ENTRY",
    title: "Customer records",
    difficulty: "BEGINNER",
    content: `C-10482, Maria Lopez, 22 Elm Street, Leeds, LS6 2AB, 0113 496 0721
C-10483, David Chen, 5 Harbour View, Bristol, BS1 4QT, 0117 496 0384
C-10484, Aisha Khan, 117 Park Road, Manchester, M14 5RT, 0161 496 0912
C-10485, Tom O'Brien, Flat 3, 48 Mill Lane, Cardiff, CF10 1FX, 029 2018 0455
C-10486, Ewa Nowak, 9 Station Approach, York, YO24 1AB, 01904 496 213`,
  },
  {
    slug: "data-invoice-lines",
    languageCode: "en",
    kind: "DATA_ENTRY",
    title: "Invoice lines",
    difficulty: "INTERMEDIATE",
    content: `INV-2026-0418 | 2026-11-03 | Desk lamp (LED, 9W) | qty 4 | 18.50 | 74.00
INV-2026-0418 | 2026-11-03 | A4 paper, 80gsm (box of 5) | qty 2 | 21.99 | 43.98
INV-2026-0419 | 2026-11-04 | Office chair, model KX-220 | qty 1 | 149.00 | 149.00
INV-2026-0420 | 2026-11-05 | USB-C cable, 2 m | qty 10 | 6.25 | 62.50
INV-2026-0420 | 2026-11-05 | Whiteboard markers (pack of 12) | qty 3 | 8.40 | 25.20
Subtotal: 354.68 | VAT 20%: 70.94 | Total: 425.62`,
  },
  {
    slug: "data-shipment-log",
    languageCode: "en",
    kind: "DATA_ENTRY",
    title: "Shipment log",
    difficulty: "ADVANCED",
    content: `SHP-77120; 2026-10-28 09:14; Rotterdam -> Hamburg; 12 pallets; 8,450 kg; ref PO-55031
SHP-77121; 2026-10-28 11:02; Antwerp -> Lyon; 3 pallets; 1,120.5 kg; ref PO-55037/B
SHP-77122; 2026-10-29 07:45; Felixstowe -> Dublin; 20 pallets; 14,980 kg; ref PO-55040
SHP-77123; 2026-10-29 16:30; Gdansk -> Prague; 7 pallets; 5,604.25 kg; ref PO-55044-X
SHP-77124; 2026-10-30 13:18; Valencia -> Milan; 9 pallets; 6,875 kg; ref PO-55052 (urgent)`,
  },
];

const builtIn: SeedPassage[] = [
  ...ENGLISH_PARAGRAPHS.map((content, index) => ({
    slug: `en-paragraph-${index + 1}`,
    languageCode: "en",
    kind: "PARAGRAPH" as const,
    title: `Paragraph ${index + 1}`,
    content,
    difficulty: "BEGINNER" as const,
  })),
  ...URDU_PARAGRAPHS.map((content, index) => ({
    slug: `ur-paragraph-${index + 1}`,
    languageCode: "ur",
    kind: "PARAGRAPH" as const,
    title: `اقتباس ${index + 1}`,
    content,
    difficulty: "BEGINNER" as const,
  })),
  ...CODE_LANGUAGES.flatMap((language) =>
    CODE_SNIPPETS[language].map((content, index) => ({
      slug: `code-${language}-${index + 1}`,
      languageCode: "en",
      kind: "CODE" as const,
      title: `${language} snippet ${index + 1}`,
      content,
      codeLanguage: language,
      difficulty: "INTERMEDIATE" as const,
    })),
  ),
];

export const SEED_PASSAGES: readonly SeedPassage[] = [
  ...builtIn,
  ...LONG_FORM,
  ...TRANSCRIPTION,
  ...DATA_ENTRY,
];
