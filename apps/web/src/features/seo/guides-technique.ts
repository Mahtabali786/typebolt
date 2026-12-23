import type { LandingPage } from "./landing-pages";

/**
 * Guides about how to type: touch typing, not looking down, and which finger goes where.
 * The finger table matches the on-screen keyboard (`FINGER_COLUMNS` in the shared package).
 */

const PATH = "/guides";
const PUBLISHED = "2026-12-22";

export const TECHNIQUE_GUIDES: readonly LandingPage[] = [
  {
    path: `${PATH}/learn-touch-typing`,
    title: "How to learn touch typing: a four-week plan",
    description:
      "What touch typing is, whether it is worth learning, how long it takes, and a free four-week plan for beginners at 15 minutes a day.",
    heading: "How to learn touch typing",
    intro:
      "Learn the home row first, add one row at a time, and don't chase speed until your fingers find the keys by themselves. Fifteen minutes a day is enough.",
    linkLabel: "How to learn touch typing",
    sections: [
      {
        heading: "What is touch typing?",
        paragraphs: [
          "Touch typing means finding the keys by feel instead of by sight. Each finger looks after its own few keys and returns to the same resting place, so your eyes can stay on the screen or on the page you are copying.",
          "It is a skill of position, not of speed. People who touch type can be slow, and people who don't can be fast. What it gives you is a consistent way to reach every key.",
        ],
      },
      {
        heading: "Is it worth learning?",
        paragraphs: [
          "The honest answer is that the gain in speed is modest. In [a study of 168,000 people](https://userinterfaces.aalto.fi/136Mkeystrokes/), those who had taken a typing course were about 5 wpm faster on average than those who hadn't.",
          "It is most useful if you are new to keyboards, if you look down for most keys, or if you copy from paper. If you already type quickly in your own way, you will probably gain more from the habits in [how to type faster](/guides/how-to-type-faster).",
        ],
      },
      {
        heading: "Set up before you start",
        points: [
          "Put your left fingers on A, S, D and F, and your right fingers on J, K, L and the semicolon. F and J have a small ridge you can feel.",
          "Rest both thumbs lightly on the space bar.",
          "Sit so that your forearms are about level with the keyboard and your wrists are straight.",
          "Have the [finger placement chart](/guides/finger-placement) open for the first week.",
        ],
        paragraphs: [
          "In the test's settings, turn on Show keyboard. It puts a keyboard on the screen that points to the next key, so you have somewhere to look other than your hands. Then get into position:",
        ],
      },
      {
        heading: "The four-week plan",
        figure: "weekly-keys",
        paragraphs: [
          "Fifteen minutes a day, five days a week, comes to five hours in total. Stay on a week for longer if you still look down for its keys.",
        ],
        table: {
          caption: "A four-week touch typing plan for beginners",
          head: ["Week", "What to learn", "What to type", "Move on when"],
          rows: [
            [
              "1",
              "The home row: A to L",
              "Short words such as sad, ask, fall, glass, flask, half",
              "You can type them without looking",
            ],
            [
              "2",
              "The top row: Q to P",
              "Words that mix both rows: tree, water, quiet, people",
              "Your fingers return home by themselves",
            ],
            [
              "3",
              "The bottom row: Z to M",
              "Any common words, with no time limit",
              "You reach 95% accuracy, at any speed",
            ],
            [
              "4",
              "Capitals and punctuation",
              "Real sentences",
              "You finish a paragraph without looking down",
            ],
          ],
        },
      },
      {
        heading: "Where to practise for free",
        points: [
          "Weeks 1 and 2: paste your own list of words into the [custom typing test](/typing-test/custom-text).",
          "Week 3: use the [test without punctuation](/typing-test/no-punctuation), which has no countdown.",
          "Week 4: copy whole paragraphs: choose Paragraph on the [English typing test](/typing-test/english).",
          "From then on: let [typing practice](/typing-practice) build drills from the keys you miss most.",
        ],
        paragraphs: ["You don't need an account or any software for these:"],
      },
      {
        heading: "How long does it take to learn touch typing?",
        paragraphs: [
          "We haven't found a reliable study that gives one number, so be careful with anyone who promises one. It depends on how much you type now, how often you practise, and what you count as finished.",
          "Learning where the keys are is the short part. Getting back to your old speed takes longer, and most people are slower at first. That dip is normal: you are replacing a habit that had years of practice.",
        ],
      },
      {
        heading: "What to do about the slow weeks",
        paragraphs: [
          "Switching back to your old way for every urgent email keeps both habits alive. If you can, choose one kind of typing, such as messages or notes, and always do that one the new way. Add more as it gets easier.",
          "Judge the first month by accuracy and by how rarely you look down, not by words per minute. When you stop needing to look, [typing without looking at the keyboard](/guides/type-without-looking) has exercises for the last stubborn keys.",
        ],
      },
    ],
    related: [`${PATH}/finger-placement`, `${PATH}/type-without-looking`, "/typing-practice"],
    published: PUBLISHED,
    updated: PUBLISHED,
  },
  {
    path: `${PATH}/type-without-looking`,
    title: "How to type without looking at the keyboard",
    description:
      "Learn to type without looking at the keyboard: find F and J by feel, keep your eyes on the screen, and use five short exercises for the keys you still check.",
    heading: "How to type without looking at the keyboard",
    intro:
      "Find F and J by touch, keep your eyes on the screen, and accept a slower speed for a while. You probably know more of the keyboard than you think.",
    linkLabel: "Type without looking at the keyboard",
    sections: [
      {
        heading: "Why you look down",
        paragraphs: [
          "If you have used a keyboard for years, your fingers already know most of it. Looking is often a check, not a search: you glance down to be sure. The way to stop is to make the check unnecessary, by always starting from the same place.",
          "It is worth the trouble. While you look at your hands you can't see mistakes as they happen, and you can't read ahead to the next word.",
        ],
      },
      {
        heading: "Find your place by feel",
        figure: "find-f-and-j",
        paragraphs: [
          "Slide your index fingers along the middle row until you feel the ridges on F and J. Let your other fingers fall on the keys beside them. That is your starting point, and every key is a fixed reach from it.",
          "Do this again after every pause, every time you use the mouse, and whenever a word comes out as nonsense. If a whole word is wrong by one key, one of your hands has moved.",
        ],
      },
      {
        heading: "Five exercises",
        paragraphs: [
          "Do one or two a day, for about five minutes each. Go slowly enough to get the keys right.",
        ],
        points: [
          "Lift and return: take your hands off the keyboard, put them back and find F and J with your eyes closed. Ten times.",
          "Say, then press: say a letter, press it without looking, then check the screen. Work through the alphabet.",
          "Look only at the screen: type a [short test with no countdown](/typing-test/no-punctuation) and don't look down once, whatever happens to the score.",
          "One stubborn key: choose a key you always check and type words that contain it for two minutes.",
          "No Backspace: take the [accuracy test](/typing-test/accuracy). With nothing to repair, there is less reason to look down.",
        ],
      },
      {
        heading: "Should you cover the keyboard?",
        paragraphs: [
          "A cloth over your hands or a keyboard with blank keys does stop you looking, but it doesn't teach you where anything is. If you don't yet know which finger presses which key, start with the [finger placement chart](/guides/finger-placement), or you will practise guessing.",
          "An on-screen keyboard is a gentler step. Turn on Show keyboard in the test's settings: it shows the next key, and your eyes stay on the screen.",
        ],
      },
      {
        heading: "The keys people check most",
        paragraphs: [
          "Letters usually come first. Numbers, symbols and the bottom corners take longer, because they are used less and are further from the home row.",
          "Learn those separately. The [number typing test](/typing-test/numbers) covers the top row, and it is fine to glance down for a rare symbol: the aim is to stop looking for the keys you use all the time.",
        ],
      },
      {
        heading: "How to type faster without looking",
        paragraphs: [
          "Expect to slow down at first. Once you stop looking, speed comes back as the pauses disappear, not because your fingers move quicker. Keep your eyes a word ahead and type at an even pace.",
          "If you want a full course from the beginning, follow the [four-week touch typing plan](/guides/learn-touch-typing).",
        ],
      },
    ],
    related: [`${PATH}/learn-touch-typing`, `${PATH}/finger-placement`, "/typing-test/accuracy"],
    published: PUBLISHED,
    updated: PUBLISHED,
  },
  {
    path: `${PATH}/finger-placement`,
    title: "Typing finger placement: which finger for which key",
    description:
      "Correct finger placement for typing on a QWERTY keyboard: the home row, a chart of which finger presses each key, and how to use Shift and the space bar.",
    heading: "Typing finger placement",
    intro:
      "Rest your left fingers on A, S, D and F and your right fingers on J, K, L and the semicolon. Each finger covers the keys above and below its own.",
    linkLabel: "Typing finger placement chart",
    sections: [
      {
        heading: "The home row position",
        paragraphs: [
          "The home row is the middle row of letters. Your index fingers go on F and J, the two keys with a small ridge, and the other fingers sit on the keys next to them. G and H, in the middle, belong to the index fingers too.",
          "Your thumbs rest on the space bar. Keep your fingers curved and your touch light, and let each finger come back to its home key after a reach.",
        ],
      },
      {
        heading: "Which finger presses which key",
        figure: "finger-chart",
        paragraphs: [
          "This is the standard chart for a US QWERTY keyboard. On other QWERTY keyboards the letters are the same, but some symbols move.",
        ],
        table: {
          caption: "The finger that presses each key on a US QWERTY keyboard",
          head: ["Finger", "Home key", "Other letters", "Numbers and symbols"],
          rows: [
            ["Left little finger", "A", "Q, Z", "1 and `, also Tab, Caps Lock and left Shift"],
            ["Left ring finger", "S", "W, X", "2"],
            ["Left middle finger", "D", "E, C", "3"],
            ["Left index finger", "F", "R, T, G, V, B", "4, 5"],
            ["Right index finger", "J", "Y, U, H, N, M", "6, 7"],
            ["Right middle finger", "K", "I", "8 and the comma"],
            ["Right ring finger", "L", "O", "9 and the full stop"],
            [
              "Right little finger",
              ";",
              "P",
              "0 - = [ ] \\ ' and /, also Enter, Backspace and right Shift",
            ],
            ["Thumbs", "Space", "None", "None"],
          ],
        },
      },
      {
        heading: "Shift, space and capitals",
        points: [
          "For a capital letter, hold Shift with the hand that isn't typing the letter: right Shift for A, left Shift for P.",
          "Press the space bar with whichever thumb is comfortable. Always using the same one is fine.",
          "Use Caps Lock only for several capitals in a row.",
        ],
        paragraphs: ["These three save the most awkward stretches:"],
      },
      {
        heading: "Keys people often get wrong",
        points: [
          "B: the left index finger in the standard chart, although many people use the right.",
          "Y: the right index finger, a long reach up and to the left.",
          "C: the left middle finger, not the index.",
          "6: the right index finger here. Some charts give it to the left.",
        ],
        paragraphs: [
          "Consistency matters more than following the chart exactly. Choose one finger for each of these and always use it:",
        ],
      },
      {
        heading: "Home row practice",
        paragraphs: [
          "Start with words that need only the middle row, such as sad, lad, ask, fall, dash, flag, half, glass, flask and salad. Paste the list a few times into the [custom typing test](/typing-test/custom-text) and type it slowly without looking down.",
          "When that feels easy, add the top row and then the bottom row. The [four-week touch typing plan](/guides/learn-touch-typing) sets out the order.",
        ],
      },
      {
        heading: "Do you have to type this way?",
        paragraphs: [
          "No. When researchers [tracked how people really type](https://userinterfaces.aalto.fi/how-we-type/), self-taught typists were about as fast as trained ones. What went with speed was using the same finger for the same key every time and keeping the hands still.",
          "The chart is the easiest way for a beginner to get both. If you have your own way and it is consistent, use the chart only for the keys you keep missing. For the keypad on the right, which has its own home position, see the [10-key typing test](/typing-test/numeric-keypad).",
        ],
      },
    ],
    related: [`${PATH}/learn-touch-typing`, `${PATH}/type-without-looking`, "/typing-test/numbers"],
    published: PUBLISHED,
    updated: PUBLISHED,
  },
];
