import type { TestSetup } from "@typinglab/shared";

/**
 * Content for the public landing pages (docs/SEO.md). Each page answers a different
 * question and opens a different test, so none is a keyword variant of another: the copy
 * explains what that test measures, how to read the result and how to improve.
 *
 * Content only: rendering lives in components/landing-page.tsx, routes in app/.
 */

export interface LandingSection {
  heading: string;
  paragraphs: readonly string[];
  points?: readonly string[];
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
}

const HUB = "/typing-test";

/** The typing test itself: the home page. Its variants keep their /typing-test/… paths. */
export const TYPING_TEST: LandingPage = {
  path: "/",
  title: "Free typing test: check your WPM and accuracy",
  description:
    "Take a free online typing test and get your words per minute, accuracy, consistency and the keys that slow you down. No sign-up needed.",
  heading: "Typing test",
  intro:
    "Start typing and the clock starts with you. When the time is up you get your speed, your accuracy and a key-by-key breakdown of where you lost time.",
  linkLabel: "Typing test",
  // No preset: the hub opens the visitor's last test setup (30 seconds of common words
  // on a first visit), so it is also the everyday test page.
  preset: null,
  sections: [
    {
      heading: "What the result means",
      paragraphs: [
        "Speed is reported in words per minute (wpm), where a word is any five characters including spaces. Using a fixed word length means a test full of short words and a test full of long words are scored on the same scale.",
        "Net wpm counts only correctly typed characters; raw wpm counts every keystroke. A large gap between the two means mistakes, not slowness, are what holds you back.",
      ],
      points: [
        "Accuracy: the share of keystrokes that were right the first time.",
        "Consistency: how steady your pace was from second to second.",
        "Problem keys: letters you mistype or hesitate on, shown on the keyboard map.",
      ],
    },
    {
      heading: "How to get a fair score",
      paragraphs: [
        "Sit square to the keyboard, keep your fingers resting on the home row and look at the screen rather than your hands. Take two or three tests before you judge your speed: the first is usually a warm-up.",
        "Aim for accuracy above 95% before you push for speed. Each mistake costs the error, the correction and the hesitation after it, so cleaner typing is almost always faster typing.",
      ],
    },
    {
      heading: "Choose a test",
      paragraphs: [
        "The short test above is a quick check. Longer tests show your sustained speed, and the specialised tests measure skills a word test can't: numbers, the keypad, source code and other scripts.",
      ],
    },
  ],
  related: [
    "/typing-test/1-minute",
    "/typing-test/5-minute",
    "/typing-test/numbers",
    "/typing-test/code",
    "/typing-practice",
    "/typing-lessons",
  ],
};

export const TEST_VARIANTS: readonly LandingPage[] = [
  {
    path: `${HUB}/1-minute`,
    title: "1-minute typing test: the standard WPM benchmark",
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
          "Very short tests reward a lucky burst: a fast first sentence can add ten words per minute to a 15-second score. Over a full minute, bursts and stumbles even out, so two results a day apart are comparable.",
          "Because the length is so widely used, a one-minute result is also the easiest to compare with friends, with leaderboards and with the figures quoted in job adverts.",
        ],
      },
      {
        heading: "Typical speeds",
        paragraphs: [
          "These ranges are rough guides for typing everyday English words with good accuracy:",
        ],
        points: [
          "Under 30 wpm: still looking at the keys, or using a few fingers.",
          "30 to 50 wpm: a typical everyday typist.",
          "50 to 70 wpm: fluent touch typing, comfortable for most office work.",
          "Over 80 wpm: fast; few people sustain this for long texts.",
        ],
      },
      {
        heading: "Improving your minute",
        paragraphs: [
          "Look at the problem keys after each test rather than taking the next one straight away. Two or three letters usually account for most of the lost time, and a few minutes of targeted practice on them is worth more than ten more tests.",
        ],
      },
    ],
    related: [`${HUB}/5-minute`, `${HUB}/english`, "/typing-practice", "/typing-lessons"],
  },
  {
    path: `${HUB}/5-minute`,
    title: "5-minute typing test: measure sustained speed",
    description:
      "A five-minute typing test that measures the speed you can hold, not just your best burst. Useful for job applications and tracking real progress.",
    heading: "5-minute typing test",
    intro:
      "Five minutes shows the speed you can keep up, which is the speed that matters for real work. Expect a result a few words per minute below your one-minute score.",
    linkLabel: "5-minute test",
    preset: { mode: "time", seconds: 300, wordSet: "common", difficulty: "medium", language: "en" },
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
          "Many employers test typing over three to five minutes, because a short test overstates the speed someone can sustain at work. If you are preparing for one, practise at this length and keep your accuracy above 95%.",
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
    preset: { mode: "time", seconds: 600, wordSet: "common", difficulty: "medium", language: "en" },
    sections: [
      {
        heading: "When to take a long test",
        paragraphs: [
          "Take it when you're fresh, and not as your first test of the day. Use it occasionally, for example once a week, to track your sustained speed; shorter tests are better for daily practice.",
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
    related: [`${HUB}/5-minute`, `${HUB}/1-minute`, `${HUB}/job`, "/typing-lessons"],
  },
  {
    path: `${HUB}/english`,
    title: "English typing test with real sentences and punctuation",
    description:
      "Type real English paragraphs with capital letters and punctuation. A closer match to everyday writing than a test of random lowercase words.",
    heading: "English typing test",
    intro:
      "Word tests use lowercase words without punctuation. This test gives you real English sentences instead, with capitals, commas and full stops, so the result reflects how you type when you write.",
    linkLabel: "English paragraphs",
    preset: { mode: "paragraph", paragraphLength: "medium", language: "en" },
    sections: [
      {
        heading: "Why punctuation changes your speed",
        paragraphs: [
          "Each capital letter needs Shift, and each comma or apostrophe takes a reach away from the home row. Most people type real text 10 to 20% slower than random words, so expect a lower score here.",
          "Use the Shift key on the opposite hand to the letter: right Shift for letters typed with the left hand and the reverse. It keeps both hands in position.",
        ],
      },
      {
        heading: "Exact text",
        paragraphs: [
          "A paragraph has to be typed exactly. The test ends at the last character, so your time depends on finishing it cleanly rather than on how many words fit into a minute.",
        ],
      },
      {
        heading: "Other ways to practise English",
        paragraphs: [
          "From the test settings you can also add punctuation, numbers or capitals to a word test, choose short or long paragraphs, or paste your own text.",
        ],
      },
    ],
    related: [`${HUB}/1-minute`, `${HUB}/job`, `${HUB}/urdu`, "/typing-lessons"],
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
          "For numbers mixed into text, the top row is faster because your hands never leave the letters. For long columns of figures, such as invoices or data entry, the numeric keypad is faster: try the keypad test for that.",
        ],
      },
    ],
    related: [`${HUB}/numeric-keypad`, `${HUB}/job`, `${HUB}/code`, "/typing-practice"],
  },
  {
    path: `${HUB}/numeric-keypad`,
    title: "Numeric keypad typing test (10-key) for data entry",
    description:
      "A 10-key numeric keypad test with numbers, decimals and operators. Measures keypad speed and accuracy for data-entry and accounting work.",
    heading: "Numeric keypad test",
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
          "Keypad speed is often measured in keystrokes per hour. Data-entry roles commonly ask for accuracy above 98%, because a wrong digit is far more costly than a typo in a word.",
          "Check that Num Lock is on before you start. Laptops without a keypad can't take this test; use the number test instead.",
        ],
      },
      {
        heading: "Practising on the keypad",
        paragraphs: [
          "Keep your eyes on the figures you are copying, not on the keypad: in real data entry they are on paper or another screen. Say each number to yourself in groups of two or three digits rather than one digit at a time.",
          "The Numeric keypad training course in the lessons builds this up key by key, from the home position to decimals and operators.",
        ],
      },
    ],
    related: [`${HUB}/numbers`, `${HUB}/job`, "/typing-lessons", "/typing-practice"],
  },
  {
    path: `${HUB}/code`,
    title: "Code typing test for programmers: TypeScript, Python and Go",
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
    ],
    related: [`${HUB}/numbers`, `${HUB}/english`, "/typing-lessons", "/typing-practice"],
  },
  {
    path: `${HUB}/job`,
    title: "Typing test for jobs: prepare for an employment typing test",
    description:
      "Practise for an employment typing test: five minutes of punctuated text, net speed and accuracy as employers measure them, and links to timed exam simulations.",
    heading: "Typing test for job applications",
    intro:
      "Employers usually test typing over several minutes, on text with capitals and punctuation, and look at net speed and accuracy together. This test is set up the same way.",
    linkLabel: "Job typing test",
    preset: {
      mode: "time",
      seconds: 300,
      wordSet: "common",
      difficulty: "medium",
      punctuation: true,
      capitalization: true,
      language: "en",
    },
    sections: [
      {
        heading: "What employers usually look for",
        paragraphs: [
          "Requirements vary by role and employer, so check the advert or ask. As a rough guide:",
        ],
        points: [
          "General office and administrative roles: around 30 to 40 wpm.",
          "Typist, transcription and secretarial roles: often 50 wpm or more.",
          "Data entry: high accuracy (often 98% or better), with keypad speed for numeric work.",
        ],
      },
      {
        heading: "Net speed and accuracy",
        paragraphs: [
          "Most employment tests report net speed, which deducts errors, or set a minimum accuracy. Some don't allow corrections at all. A fast, careless result can fail where a slower, accurate one passes.",
          "Practise with corrections switched off now and then (the No Backspace challenge in the test settings): it trains you to slow down just enough not to make the mistake.",
        ],
      },
      {
        heading: "Simulate the real thing",
        paragraphs: [
          "The examination simulator runs timed tests with fixed pass criteria, like those used for clerical, typist and data-entry posts, and gives you a pass or fail report.",
        ],
      },
    ],
    related: [`${HUB}/5-minute`, `${HUB}/numeric-keypad`, `${HUB}/english`, "/typing-lessons"],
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
          "For any other language, choose custom text in the test settings and paste a passage. Your speed and accuracy are measured in the same way.",
          "To learn Urdu touch typing from the start, the Urdu course in the lessons starts with the most frequent letters, then moves on to common words and a short paragraph.",
        ],
      },
    ],
    related: [`${HUB}/english`, `${HUB}/1-minute`, "/typing-practice", "/typing-lessons"],
  },
];

export const TYPING_PRACTICE: LandingPage = {
  path: "/typing-practice",
  title: "Typing practice that targets your weak keys",
  description:
    "Free typing practice that adapts to you: drills built from the keys and letter pairs you miss most, a keyboard map of your mistakes, and progress over time.",
  heading: "Typing practice",
  intro:
    "Repeating tests makes you a little faster. Practising the exact keys you get wrong makes you a lot faster. Start with the warm-up below, then let TypeBolt build drills from your results.",
  linkLabel: "Typing practice",
  preset: { mode: "words", wordCount: 50, wordSet: "common", difficulty: "medium", language: "en" },
  sections: [
    {
      heading: "How practice works",
      paragraphs: [
        "Every test you take records how long each key and each pair of letters took, and how often you missed it. The keyboard map on your result shows this at a glance: the darker the key, the more time it costs you.",
        "With a free account, the practice area turns that history into short drills that concentrate on your slowest keys and letter pairs, and checks whether they improve.",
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
  related: ["/typing-lessons", "/", `${HUB}/1-minute`, `${HUB}/numbers`],
};

export const TYPING_LESSONS: LandingPage = {
  path: "/typing-lessons",
  title: "Free touch typing lessons, from the home row up",
  description:
    "Learn to touch type with structured lessons: finger placement, the home row, every row of the keyboard, then speed, numbers and code. Free, at your own pace.",
  heading: "Typing lessons",
  intro:
    "Touch typing means typing without looking at the keys, every finger responsible for its own keys. The lessons teach it one step at a time, and each step must be passed before the next opens.",
  linkLabel: "Typing lessons",
  sections: [
    {
      heading: "How the lessons are organised",
      paragraphs: [
        "The beginner course starts with where your fingers rest and adds one row of the keyboard at a time. Each lesson has a short exercise with a target speed and accuracy, so you only move on when the previous keys feel natural.",
        "Later courses build speed and accuracy and cover specialised skills such as numbers, the keypad and code.",
      ],
    },
    {
      heading: "How long it takes",
      paragraphs: [
        "Most people need a few weeks of short daily sessions to touch type every letter, and a few months to overtake their old speed. Expect to be slower at first: it is a sign you have stopped looking at the keys.",
      ],
    },
    {
      heading: "Tips for learning",
      paragraphs: [],
      points: [
        "Keep your eyes on the screen, even when it feels slow.",
        "Return each finger to the home row after every reach.",
        "Short daily sessions are better than long occasional ones.",
        "Don't race the lessons: accuracy targets are there for a reason.",
      ],
    },
  ],
  related: ["/typing-practice", "/", `${HUB}/1-minute`, `${HUB}/code`],
};

export const LANDING_PAGES: readonly LandingPage[] = [
  TYPING_TEST,
  ...TEST_VARIANTS,
  TYPING_PRACTICE,
  TYPING_LESSONS,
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
