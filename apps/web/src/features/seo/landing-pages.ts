import type { TestSetup } from "@typinglab/shared";

import { GUIDES } from "./guides";

/**
 * Content for the public landing pages (docs/SEO.md). Each page answers a different
 * question and opens a different test, so none is a keyword variant of another: the copy
 * explains what that test measures, how to read the result and how to improve.
 *
 * Content only: rendering lives in components/landing-page.tsx, routes in app/. Paragraphs
 * and points may hold links, written `[text](/path)` or `[text](https://…)`.
 */

/** The drawings a section can show (components/guide-figure.tsx). */
export type FigureId =
  | "speed-ranges"
  | "daily-session"
  | "mistake-patterns"
  | "weekly-keys"
  | "find-f-and-j"
  | "finger-chart"
  | "record-speeds"
  | "job-speeds"
  | "keypad-home"
  | "speed-by-age"
  | "grade-targets";

export interface LandingSection {
  heading: string;
  paragraphs: readonly string[];
  /** A drawing, after the paragraphs. */
  figure?: FigureId;
  points?: readonly string[];
  table?: { caption: string; head: readonly string[]; rows: readonly (readonly string[])[] };
}

export interface LandingPage {
  /** The page's path, also its canonical URL. */
  path: string;
  /** The <title> (the site name is appended by the root layout). */
  title: string;
  description: string;
  /** The visible page heading. */
  heading: string;
  intro: string;
  /** Short name used in links from other pages. */
  linkLabel: string;
  /**
   * The test the page opens with: a setup, null for the visitor's last setup, or omitted
   * for a page without a test.
   */
  preset?: Partial<TestSetup> | null;
  sections: readonly LandingSection[];
  /** Paths of related landing pages, linked at the end. */
  related: readonly string[];
  /** The day the page's content last changed (YYYY-MM-DD): the sitemap's `lastmod`. */
  updated: string;
  /** Guides only: the day it was first published. */
  published?: string;
}

/** Bump a page's `updated` by hand when its content changes, never on a rebuild. */
const REVISED = "2026-12-19";
/** Pages that gained links to the guides added that day. */
const REVISED_WITH_GUIDES = "2026-12-22";

const HUB = "/typing-test";

/** The typing test itself: the home page. Its variants keep their /typing-test/… paths. */
export const TYPING_TEST: LandingPage = {
  path: "/",
  title: "Free typing test: check your WPM speed and accuracy",
  description:
    "Take a free online typing test and get your words per minute, accuracy, consistency and the keys that slow you down. No sign-up needed.",
  heading: "Typing test",
  intro:
    "Start typing and the clock starts with you. When the time is up you get your speed, your accuracy and a key-by-key breakdown of where you lost time.",
  linkLabel: "Typing test",
  // No preset: the hub opens the visitor's last test setup (one minute of easy words
  // on a first visit), so it is also the everyday test page.
  preset: null,
  // The page is the test itself: no text below it.
  sections: [],
  related: [
    "/typing-test/1-minute",
    "/typing-test/5-minute",
    "/typing-test/numbers",
    "/typing-test/code",
    "/typing-practice",
  ],
  updated: "2026-12-23",
};

export const TEST_VARIANTS: readonly LandingPage[] = [
  {
    path: `${HUB}/1-minute`,
    title: "1-minute typing test: check your WPM in 60 seconds",
    description:
      "A one-minute typing test with everyday English words. The most common way to compare typing speed, with accuracy and a per-key breakdown.",
    heading: "1-minute typing test",
    intro:
      "Sixty seconds of everyday words: long enough for a stable score, short enough to repeat. This is the length most people mean when they quote their typing speed.",
    linkLabel: "1-minute test",
    preset: { mode: "time", seconds: 60, wordSet: "common", difficulty: "easy", language: "en" },
    sections: [
      {
        heading: "Why one minute is the common benchmark",
        paragraphs: [
          "Very short tests reward a lucky burst: a fast first sentence can add ten words per minute to a 15-second score. Over a full minute, bursts and stumbles even out, so two results a day apart are comparable. That is also why [the fastest speeds ever recorded](/guides/fastest-typing-speed) last only 15 seconds.",
          "Because the length is so widely used, a one-minute result is also the easiest to compare with friends and with the [leaderboards](/leaderboards).",
        ],
      },
      {
        heading: "What to compare your score with",
        paragraphs: [
          "In a [study of 168,000 volunteers](https://userinterfaces.aalto.fi/136Mkeystrokes/), the average was about 52 wpm. A one-minute score in the 40s or 50s is ordinary, and 70 or more is clearly above average. The guide to [good typing speeds](/guides/good-typing-speed) goes through each range, and another covers [average speed by age](/guides/typing-speed-by-age).",
        ],
      },
      {
        heading: "Improving your minute",
        paragraphs: [
          "Look at the problem keys after each test rather than taking the next one straight away. Two or three letters usually account for most of the lost time, and a few minutes of targeted practice on them is worth more than ten more tests.",
        ],
      },
    ],
    related: [`${HUB}/5-minute`, `${HUB}/english`, "/typing-practice"],
    updated: REVISED_WITH_GUIDES,
  },
  {
    path: `${HUB}/5-minute`,
    title: "5-minute typing test: measure your sustained speed",
    description:
      "A five-minute typing test that measures the speed you can hold, not just your best burst. Useful for job applications and tracking real progress.",
    heading: "5-minute typing test",
    intro:
      "Five minutes shows the speed you can keep up, which is the speed that matters for real work. Expect a result a few words per minute below your one-minute score.",
    linkLabel: "5-minute test",
    preset: { mode: "time", seconds: 300, wordSet: "common", difficulty: "easy", language: "en" },
    sections: [
      {
        heading: "What a longer test reveals",
        paragraphs: [
          "Over five minutes, concentration dips, hands tire and small habits add up. The consistency figure in your result shows how much your pace varied, and the speed chart shows where it fell away.",
          "If your speed drops steadily, build stamina with regular longer tests. If it drops in bursts, look at the mistakes just before each dip: one error often leads to several.",
        ],
      },
      {
        heading: "Five minutes and job applications",
        paragraphs: [
          "A short test can overstate the speed someone holds at work, which is why longer tests are used for hiring. If you are preparing for one, practise at the length the employer names. The [typing test for jobs](/typing-test/job) adds the punctuation and capitals that real documents have.",
        ],
      },
      {
        heading: "Pacing",
        paragraphs: [
          "Start at a speed you can hold rather than your fastest. A steady pace with few errors beats a fast start followed by corrections.",
        ],
      },
    ],
    related: [`${HUB}/1-minute`, `${HUB}/10-minute`, `${HUB}/job`, "/typing-practice"],
    updated: REVISED,
  },
  {
    path: `${HUB}/10-minute`,
    title: "10-minute typing test: endurance and consistency",
    description:
      "A ten-minute typing endurance test. See how your speed and accuracy hold up over a long session, with a minute-by-minute view of your pace.",
    heading: "10-minute typing test",
    intro:
      "Ten minutes is an endurance test. It tells you how your typing holds up over the kind of stretch you'd spend writing an email or a report.",
    linkLabel: "10-minute test",
    preset: { mode: "time", seconds: 600, wordSet: "common", difficulty: "easy", language: "en" },
    sections: [
      {
        heading: "When to take a long test",
        paragraphs: [
          "Take it when you're fresh, and not as your first test of the day. Use it occasionally, for example once a week, to track your sustained speed; shorter tests are better for daily practice. If ten minutes feels comfortable, move up to the [15-minute test](/typing-test/15-minute).",
        ],
      },
      {
        heading: "Reading the result",
        paragraphs: [
          "Over ten minutes the speed chart matters more than the headline number. A flat line means you paced yourself well. A line that sinks in the second half points to fatigue: check your posture, relax your shoulders and keep your wrists off the desk while typing.",
          "Accuracy usually falls before speed does. If your error rate rises towards the end, slow down slightly and see whether your net speed actually improves.",
        ],
      },
      {
        heading: "Comfort",
        paragraphs: [
          "Long sessions are where poor ergonomics show. Keep the keyboard at elbow height, your forearms roughly level, and take a short break if your hands feel tense.",
        ],
      },
    ],
    related: [`${HUB}/5-minute`, `${HUB}/1-minute`, `${HUB}/job`],
    updated: REVISED,
  },
  {
    path: `${HUB}/15-minute`,
    title: "15-minute typing test: stamina over a long text",
    description:
      "A fifteen-minute typing test for long exams and long working sessions. See whether your speed and accuracy in the last five minutes match the first five.",
    heading: "15-minute typing test",
    intro:
      "Fifteen minutes is the longest of our set tests. Nobody sprints through it: the score shows your working pace, and whether it lasts.",
    linkLabel: "15-minute test",
    preset: { mode: "time", seconds: 900, wordSet: "common", difficulty: "easy", language: "en" },
    sections: [
      {
        heading: "Think of it as three tests",
        paragraphs: [
          "Split the test into three five-minute parts. In the first, hold back slightly. In the second, settle into an even rhythm. In the third, protect your accuracy, because that is where tired fingers start landing between keys.",
          "Afterwards, compare the three parts on the speed chart. If the last third is as high as the first, your pace was right. If it sags, start slower next time.",
        ],
      },
      {
        heading: "Who needs fifteen minutes",
        paragraphs: [
          "Take this test if an exam or employer has told you the test is this long, or if you type for hours and want to know your real working speed. For anything else, the [5-minute test](/typing-test/5-minute) tells you nearly as much in a third of the time.",
          "Build up to it. Be comfortable at [ten minutes](/typing-test/10-minute) first, then try fifteen once or twice a week.",
        ],
      },
      {
        heading: "Before you start",
        points: [
          "Set the chair and keyboard so your forearms are roughly level.",
          "Silence notifications: one interruption ruins a long run.",
          "Let the test finish even if it goes badly. The end is the part you are measuring.",
          "Stop if your hands hurt. Tiredness is normal, pain isn't.",
        ],
        paragraphs: ["A long test punishes small discomforts, so spend a minute on the setup:"],
      },
    ],
    related: [`${HUB}/10-minute`, `${HUB}/5-minute`, `${HUB}/job`],
    updated: REVISED,
  },
  {
    path: `${HUB}/english`,
    title: "English typing test: easy words or full paragraphs",
    description:
      "A free English typing test: start with one minute of easy, everyday words, then switch to real paragraphs with capital letters and punctuation.",
    heading: "English typing test",
    intro:
      "The test above starts with one minute of easy, everyday English words. For real sentences with capitals, commas and full stops, choose Paragraph in the bar above the text: the result then reflects how you type when you write.",
    linkLabel: "English typing test",
    preset: { mode: "time", seconds: 60, wordSet: "common", difficulty: "easy", language: "en" },
    sections: [
      {
        heading: "Why punctuation changes your speed",
        paragraphs: [
          "Each capital letter needs Shift, and each comma or apostrophe takes a reach away from the home row. Expect a lower score on a paragraph than on plain words; to see the difference, take the one-minute word test first and a paragraph straight after.",
          "Use the Shift key on the opposite hand to the letter: right Shift for letters typed with the left hand and the reverse. It keeps both hands in position.",
        ],
      },
      {
        heading: "How a paragraph is scored",
        paragraphs: [
          "A paragraph has to be typed exactly. The test ends at the last character, so your time depends on finishing it cleanly rather than on how many words fit into a minute.",
        ],
      },
      {
        heading: "Other ways to practise English",
        paragraphs: [
          "From the bar above the text you can also add punctuation, numbers or capitals to a word test, choose short or long paragraphs, or [paste your own text](/typing-test/custom-text).",
        ],
      },
    ],
    related: [`${HUB}/1-minute`, `${HUB}/job`, `${HUB}/urdu`],
    updated: REVISED_WITH_GUIDES,
  },
  {
    path: `${HUB}/no-punctuation`,
    title: "Typing test with no punctuation and no timer",
    description:
      "Type 50 everyday words in lowercase: no punctuation, no capitals, no numbers and no countdown. The simplest way to check your speed or start practising.",
    heading: "Typing test without punctuation",
    intro:
      "Fifty common words, all lowercase, with nothing but letters and spaces. There is no countdown either: the test ends when you type the last word.",
    linkLabel: "No punctuation",
    preset: { mode: "words", wordCount: 50, wordSet: "common", difficulty: "easy", language: "en" },
    sections: [
      {
        heading: "Why leave punctuation out",
        paragraphs: [
          "Commas, apostrophes and capitals need Shift and longer reaches, so they slow you down in ways that have little to do with how well you know the letters. Without them, the test measures one thing: how quickly you type plain words.",
          "That makes it a good starting point for beginners, and a good check after a break from typing. It isn't a good guide to how fast you write emails. For that, use the [English paragraph test](/typing-test/english).",
        ],
      },
      {
        heading: "Typing without a timer",
        paragraphs: [
          "Your speed is still measured, from the first keystroke to the last, but no clock is counting down. You can slow down on a hard word without feeling that time is running out, which makes it easier to type accurately.",
          "Choose 10, 25, 50 or 100 words above the text, or set your own number. Pausing lowers your score, so finish the words before you stop.",
        ],
      },
      {
        heading: "Adding punctuation back",
        paragraphs: [
          "Once the plain test feels easy, switch on punctuation in the bar above the text and compare the two scores. A big drop means the Shift key and the little fingers are what need practice, not the letters.",
        ],
      },
    ],
    related: [`${HUB}/english`, `${HUB}/accuracy`, `${HUB}/1-minute`, "/typing-practice"],
    updated: REVISED,
  },
  {
    path: `${HUB}/accuracy`,
    title: "Typing accuracy test: one minute without Backspace",
    description:
      "A typing accuracy test with Backspace switched off. Every mistake stays in the text, so the result shows how accurately you type the first time.",
    heading: "Typing accuracy test",
    intro:
      "Backspace is switched off for this test. Every mistake stays where you made it, so your accuracy is exactly what your fingers did the first time.",
    linkLabel: "Accuracy test",
    preset: {
      mode: "time",
      seconds: 60,
      wordSet: "common",
      difficulty: "easy",
      language: "en",
      challenge: "no-backspace",
    },
    sections: [
      {
        heading: "How accuracy is calculated",
        paragraphs: [
          "Accuracy is the share of your keystrokes that were right: correct keystrokes divided by all keystrokes. If you press 300 keys and 12 are wrong, your accuracy is 96%.",
          "On TypeBolt a mistake counts even if you correct it. Some tests only count the errors left at the end, so the same typing can score higher there.",
        ],
      },
      {
        heading: "What the score tells you",
        points: [
          "99% or more: about one slip in a hundred keys. You have room to go faster.",
          "96 to 98%: usable for most writing, with a slip every five to ten words.",
          "90 to 95%: corrections are eating your time. Slow down a little.",
          "Below 90%: more than one key in ten is wrong. Forget speed for now.",
        ],
        paragraphs: [
          "Small percentages matter more than they look. Counting a word as five characters, 95% means one mistake every four words.",
        ],
      },
      {
        heading: "Using the test to improve",
        paragraphs: [
          "Type at the speed where you stop making mistakes, however slow that feels, and repeat the test there a few times. Then look at which letters went wrong: a few keys usually cause most of the errors. The guide to [improving typing accuracy](/guides/improve-typing-accuracy) covers what to do about them.",
        ],
      },
    ],
    related: ["/guides/improve-typing-accuracy", `${HUB}/no-punctuation`, "/typing-practice"],
    updated: REVISED,
  },
  {
    path: `${HUB}/custom-text`,
    title: "Custom typing test: practise with your own text",
    description:
      "Paste any text and take a typing test on it: speeches, study notes, vocabulary or code, in any language. Get your WPM, accuracy and problem keys.",
    heading: "Custom typing test",
    intro:
      "Paste or type your own text into the box, then type it. You get the same speed, accuracy and problem-key results as on every other test.",
    linkLabel: "Your own text",
    preset: { mode: "custom", language: "en" },
    sections: [
      {
        heading: "How it works",
        paragraphs: [
          "Put your text in the box above the test. The test starts with your first keystroke and ends at the last character. It has to be typed exactly, including capitals, punctuation and accents.",
        ],
      },
      {
        heading: "What to use it for",
        points: [
          "Study notes or a speech you want to remember: typing it slowly is another way of going over it.",
          "Names, product codes and technical terms that you type at work.",
          "Vocabulary in a language you are learning.",
          "A passage with many of the letters you find hard.",
        ],
        paragraphs: [
          "Practising the words you really type pays off sooner than practising random ones. Good material includes:",
        ],
      },
      {
        heading: "Choosing a good text",
        paragraphs: [
          "A paragraph or two is enough. Plain text works best: text copied from a document can carry curly quotes, long dashes or other characters that your keyboard can't type directly, so replace those first.",
          "Leave out passwords and confidential material. If you would rather type ready-made passages, the [English paragraph test](/typing-test/english) has them.",
        ],
      },
    ],
    related: [`${HUB}/english`, `${HUB}/code`, "/typing-practice"],
    updated: REVISED,
  },
  {
    path: `${HUB}/numbers`,
    title: "Number typing test: practise the number row",
    description:
      "A typing test that mixes numbers into everyday words, so you practise reaching for the top row without looking down.",
    heading: "Number typing test",
    intro:
      "Numbers on the top row are the keys most touch typists still look for. This test mixes figures into ordinary words, the way they appear in emails, addresses and reports.",
    linkLabel: "Numbers",
    preset: { mode: "time", seconds: 60, wordSet: "common", numbers: true, language: "en" },
    sections: [
      {
        heading: "Which finger for which number",
        paragraphs: [
          "Each number belongs to the finger that types the letter below it: 1 and 2 to the left little and ring fingers, 3 to the left middle, 4 and 5 to the left index, 6 and 7 to the right index, 8 to the right middle, 9 to the right ring and 0 to the right little finger.",
          "Reach up from the home row and return straight away. Keeping the other fingers anchored is what lets you find the next key without looking.",
        ],
      },
      {
        heading: "Top row or keypad",
        paragraphs: [
          "For numbers mixed into text, the top row suits better because your hands never leave the letters. For long columns of figures, such as invoices or data entry, the keypad is the better tool: try the [10-key test](/typing-test/numeric-keypad) for that.",
        ],
      },
    ],
    related: [`${HUB}/numeric-keypad`, `${HUB}/job`, `${HUB}/code`, "/typing-practice"],
    updated: REVISED,
  },
  {
    path: `${HUB}/numeric-keypad`,
    title: "10-key typing test: numeric keypad speed and accuracy",
    description:
      "A 10-key numeric keypad test with numbers, decimals and operators. Measures keypad speed and accuracy for data-entry and accounting work.",
    heading: "10-key typing test (numeric keypad)",
    intro:
      "Use the keypad on the right of a full-size keyboard, and its Enter key, to type numbers, decimals and operators. The number row is blocked, so the result measures keypad skill alone.",
    linkLabel: "Numeric keypad",
    preset: { mode: "time", seconds: 60, wordSet: "numpad", language: "en" },
    sections: [
      {
        heading: "Home position on the keypad",
        paragraphs: [
          "Rest your right index finger on 4, middle finger on 5 (it usually has a raised dot) and ring finger on 6. The index finger also covers 1 and 7, the middle finger 2, 8 and the divide key, and the ring finger 3, 9 and the decimal point. Use your thumb for 0 and your little finger for Enter, plus and minus.",
        ],
      },
      {
        heading: "Keypad speed and data entry",
        paragraphs: [
          "Data-entry work often states speed in keystrokes per hour (KPH) rather than words per minute. The [WPM to KPH table](/wpm-calculator) converts one to the other, and the [data entry guide](/guides/data-entry-typing-speed) lists speeds employers ask for. Accuracy matters more here than in prose: a typo in a word is obvious, but a wrong digit looks like any other number.",
          "Check that Num Lock is on before you start. Laptops without a keypad can't take this test; use the [number test](/typing-test/numbers) instead.",
        ],
      },
      {
        heading: "Practising on the keypad",
        paragraphs: [
          "Keep your eyes on the figures you are copying, not on the keypad: in real data entry they are on paper or another screen. Say each number to yourself in groups of two or three digits rather than one digit at a time.",
          "For practice, take the test several times in a row at a pace where you make no mistakes, and only then speed up. Short sessions on several days work better than one long one.",
        ],
      },
    ],
    related: [`${HUB}/numbers`, `${HUB}/job`, "/typing-practice"],
    updated: REVISED_WITH_GUIDES,
  },
  {
    path: `${HUB}/code`,
    title: "Code typing test and practice for programmers",
    description:
      "Type real code snippets with brackets, operators and indentation. A typing test for programmers, in TypeScript, Python or Go.",
    heading: "Code typing test",
    intro:
      "Code is full of symbols that word tests never use: brackets, operators, quotes and semicolons. This test gives you real snippets to type exactly, line by line.",
    linkLabel: "Code",
    preset: { mode: "code", codeLanguage: "typescript" },
    sections: [
      {
        heading: "How the code test works",
        paragraphs: [
          "Press Enter at the end of each line; the indentation of the next line is filled in for you, as in an editor. Everything else has to match exactly, including spaces around operators.",
          "Switch between TypeScript, Python and Go in the test settings. Each has its own symbols: TypeScript leans on braces and arrows, Python on colons and indentation, Go on := and braces.",
        ],
      },
      {
        heading: "Why symbol speed matters",
        paragraphs: [
          "Most programmers type prose comfortably but slow down sharply on symbols, because they need Shift and reaches to the corners of the keyboard. Your problem-key map after the test shows which ones cost you most.",
        ],
        points: [
          "Brackets and braces: right little finger, with Shift for { and }.",
          "Quotes and semicolons: right little finger on the home row.",
          "Operators such as =, + and -: right little finger on the top row.",
        ],
      },
      {
        heading: "Coding typing practice that sticks",
        paragraphs: [
          "Practise in the language you write most, because each one repeats its own symbol patterns. Type the snippet slowly enough to read it, and say the symbol in your head as you press it.",
          "To practise on your own codebase, copy a function into the [custom typing test](/typing-test/custom-text). Avoid pasting anything confidential into any website, this one included.",
        ],
      },
    ],
    related: [`${HUB}/numbers`, `${HUB}/english`, "/typing-practice"],
    updated: REVISED,
  },
  {
    path: `${HUB}/job`,
    title: "Typing test for jobs: practise for an employment test",
    description:
      "Practise for an employment typing test: five minutes of text with punctuation and capitals, with your net speed, accuracy and the keys that slow you down.",
    heading: "Typing test for job applications",
    intro:
      "A hiring test usually looks at speed and accuracy together, on text that resembles real documents. This one runs for five minutes with capitals and punctuation, so nothing about the real test feels new.",
    linkLabel: "Job typing test",
    preset: {
      mode: "time",
      seconds: 300,
      wordSet: "common",
      difficulty: "easy",
      punctuation: true,
      capitalization: true,
      language: "en",
    },
    sections: [
      {
        heading: "What employers usually look for",
        paragraphs: [
          "There is no common standard: the required speed, accuracy and length depend on the role and the employer. Before you practise, find out from the advert or the recruiter:",
        ],
        points: [
          "The minimum speed, and whether it is net (after errors) or gross.",
          "The minimum accuracy, and whether you may use Backspace.",
          "How long the test lasts, and whether you copy text, numbers or audio.",
          "For data entry, whether the target is in keystrokes per hour: see [typing speed for data entry](/guides/data-entry-typing-speed).",
        ],
      },
      {
        heading: "Net speed and accuracy",
        paragraphs: [
          "If a test sets a minimum accuracy, a fast, careless result can fail where a slower, accurate one passes.",
          "Practise with corrections switched off now and then, in the [typing accuracy test](/typing-test/accuracy): it trains you to slow down just enough not to make the mistake.",
        ],
      },
      {
        heading: "How to prepare",
        paragraphs: [
          "Match the real conditions: the same length, the same kind of keyboard, and no warm-up beyond what you will get on the day. Aim to beat the requirement with some room to spare, in case nerves slow you down.",
          "TypeBolt shows your result on screen and doesn't issue certificates. If an employer asks for one, ask which provider they accept.",
        ],
      },
    ],
    related: [`${HUB}/5-minute`, `${HUB}/numeric-keypad`, `${HUB}/english`],
    updated: REVISED_WITH_GUIDES,
  },
  {
    path: `${HUB}/urdu`,
    title: "Urdu typing test (اردو ٹائپنگ ٹیسٹ)",
    description:
      "An Urdu typing test with common Urdu words, typed right to left. Measure your speed and accuracy in Urdu script with your own keyboard layout.",
    heading: "Urdu typing test",
    intro:
      "Type common Urdu words right to left with the Urdu keyboard layout you already use. The result uses the same measures as the English tests, so you can compare the two.",
    linkLabel: "Urdu",
    preset: { mode: "time", seconds: 60, language: "ur" },
    sections: [
      {
        heading: "Before you start",
        paragraphs: [
          "Switch your computer's input language to Urdu (for example the phonetic or the standard Urdu layout). The test reads the characters you produce, so any Urdu layout works.",
          "Text runs right to left. Letters join to their neighbours as you type, exactly as in Urdu writing.",
        ],
      },
      {
        heading: "Comparing Urdu and English speeds",
        paragraphs: [
          "Speed is counted in five-character words in both languages. Urdu words are often shorter, and joined letters can make text look shorter than it is, so compare your Urdu results with each other over time rather than directly with an English score.",
        ],
      },
      {
        heading: "Other languages and scripts",
        paragraphs: [
          "The language menu above the text has 60 languages, including Arabic, Persian, Hindi and Bengali. For anything else, paste a passage into the [custom typing test](/typing-test/custom-text). Your speed and accuracy are measured in the same way.",
        ],
      },
    ],
    related: [`${HUB}/english`, `${HUB}/1-minute`, "/typing-practice"],
    updated: REVISED,
  },
];

export const TYPING_PRACTICE: LandingPage = {
  path: "/typing-practice",
  title: "Free typing practice that targets your weak keys",
  description:
    "Free typing practice that adapts to you: drills built from the keys and letter pairs you miss most, a keyboard map of your mistakes, and progress over time.",
  heading: "Typing practice",
  intro:
    "Repeating tests makes you a little faster. Practising the exact keys you get wrong makes you a lot faster. Start with the warm-up above, then let TypeBolt build drills from your results.",
  linkLabel: "Typing practice",
  preset: { mode: "time", seconds: 60, wordSet: "common", difficulty: "easy", language: "en" },
  sections: [
    {
      heading: "How practice works",
      paragraphs: [
        "Every test you take records how long each key and each pair of letters took, and how often you missed it. The keyboard map on your result shows this at a glance: the darker the key, the more time it costs you.",
        "With a free account, the [practice plan](/practice) turns that history into short drills that concentrate on your slowest keys and letter pairs, and checks whether they improve. You can try the drills without an account too; they just aren't saved.",
      ],
    },
    {
      heading: "If you are a beginner",
      paragraphs: [
        "Rest your index fingers on F and J, the two keys with a small ridge, and let the other fingers fall on the keys beside them. Give each key to one finger and always use the same one. Start with easy words and no clock, as in the [test without punctuation](/typing-test/no-punctuation), and don't look at the speed for the first week. For a full course, follow the [four-week touch typing plan](/guides/learn-touch-typing).",
      ],
    },
    {
      heading: "If you have typed for years",
      paragraphs: [
        "Adults who taught themselves rarely need to start again. In [a motion-capture study of everyday typists](https://userinterfaces.aalto.fi/how-we-type/), self-taught people were about as fast as those who had learned touch typing. What helped was using the same finger for the same key and keeping the hands still. Work on those two habits and on your worst few keys.",
      ],
    },
    {
      heading: "A routine that works",
      paragraphs: ["Ten to fifteen minutes a day beats an hour once a week. A simple routine:"],
      points: [
        "Warm up with one short test.",
        "Do one or two drills on your weakest keys.",
        "Finish with a test of the length you care about and compare it with last week.",
      ],
    },
    {
      heading: "Accuracy first",
      paragraphs: [
        "Slow down until you make almost no mistakes, then speed up gradually. Habits formed while making errors are hard to unlearn; correct movements become fast on their own.",
      ],
    },
  ],
  related: ["/", `${HUB}/1-minute`, `${HUB}/numbers`],
  updated: REVISED_WITH_GUIDES,
};

/** A small tool with its own route: the form is rendered as the page's children. */
export const WPM_CALCULATOR: LandingPage = {
  path: "/wpm-calculator",
  title: "WPM calculator: work out words per minute and KPH",
  description:
    "Calculate typing speed from the characters or words you typed and the time it took. Includes the WPM formula, net and raw speed, and a WPM to KPH table.",
  heading: "WPM calculator",
  intro:
    "Enter how much you typed and how long it took to get your speed in words per minute, characters per minute and keystrokes per hour.",
  linkLabel: "WPM calculator",
  sections: [
    {
      heading: "What WPM means",
      paragraphs: [
        "WPM stands for words per minute. In typing, a “word” isn't a dictionary word: it is [any five characters, counting spaces and punctuation](https://www.yorku.ca/mack/RN-TextEntrySpeed.html). That way a text full of long words and a text full of short ones can be compared.",
      ],
    },
    {
      heading: "How to calculate WPM",
      paragraphs: [
        "Divide the number of characters by five, then divide by the minutes it took. If you type 1,200 characters in 4 minutes: 1,200 ÷ 5 = 240 words, and 240 ÷ 4 = 60 wpm.",
        "If you only know the number of real words, use that instead and treat the answer as an estimate, because your words may be longer or shorter than five characters.",
      ],
    },
    {
      heading: "Net WPM and raw WPM",
      paragraphs: [
        "Raw (or gross) WPM counts everything you typed. Net WPM allows for mistakes. Sites do this in different ways: some subtract one word for each error left in the text, while [TypeBolt's typing test](/) counts only the characters you typed correctly. That is why the same typing can score differently on two sites, and why it's best to compare results from the same one.",
      ],
    },
    {
      heading: "WPM to KPH",
      paragraphs: [
        "Data-entry work often uses keystrokes per hour (KPH). One word per minute is five keystrokes a minute, or 300 an hour, so multiply WPM by 300. To go from KPH to WPM, divide by 300.",
      ],
      table: {
        caption: "Words per minute, characters per minute and keystrokes per hour",
        head: ["WPM", "CPM", "KPH"],
        rows: [30, 40, 50, 60, 70, 80, 100].map((wpm) => [
          String(wpm),
          (wpm * 5).toLocaleString("en"),
          (wpm * 300).toLocaleString("en"),
        ]),
      },
    },
    {
      heading: "Measure it instead",
      paragraphs: [
        "You don't have to count characters yourself: a [1-minute typing test](/typing-test/1-minute) measures your speed and accuracy together, and the [10-key test](/typing-test/numeric-keypad) does it for the numeric keypad. To judge the number you get, see [what counts as a good typing speed](/guides/good-typing-speed).",
      ],
    },
  ],
  related: ["/guides/good-typing-speed", `${HUB}/1-minute`, `${HUB}/numeric-keypad`],
  updated: REVISED,
};

export const LANDING_PAGES: readonly LandingPage[] = [
  TYPING_TEST,
  ...TEST_VARIANTS,
  TYPING_PRACTICE,
  WPM_CALCULATOR,
  ...GUIDES,
];

const BY_PATH = new Map(LANDING_PAGES.map((page) => [page.path, page]));

export function landingPage(path: string): LandingPage | undefined {
  return BY_PATH.get(path);
}

/** The variant for a /typing-test/<slug> path. */
export function testVariant(slug: string): LandingPage | undefined {
  return BY_PATH.get(`${HUB}/${slug}`);
}

export const TEST_VARIANT_SLUGS = TEST_VARIANTS.map((page) => page.path.slice(HUB.length + 1));
