import { SPEED_GUIDES } from "./guides-speed";
import { TECHNIQUE_GUIDES } from "./guides-technique";
import type { LandingPage } from "./landing-pages";

/**
 * The guides: short articles, one question each (docs/SEO.md). Figures come from the linked
 * study or from how TypeBolt itself scores a test; anything else is advice, worded as such.
 */

const PATH = "/guides";

export const GUIDES: readonly LandingPage[] = [
  {
    path: `${PATH}/good-typing-speed`,
    title: "What is a good typing speed? WPM ranges explained",
    description:
      "The average typing speed is about 52 WPM in a study of 168,000 people. See whether 40, 60, 80 or 100 WPM is good, and what speed you really need.",
    heading: "What is a good typing speed?",
    intro:
      "Around 50 words per minute is average, 60 to 70 is good, and above 80 is fast. What you need depends on what you type.",
    linkLabel: "What is a good typing speed?",
    sections: [
      {
        heading: "The average typing speed",
        paragraphs: [
          "The best large source is a [2018 study by Aalto University and the University of Cambridge](https://userinterfaces.aalto.fi/136Mkeystrokes/), which recorded 168,000 volunteers copying sentences online. They averaged about 52 wpm, and the fastest reached about 120.",
          "Those people chose to take a typing test on a typing website, so they were probably more interested in typing than most. Treat 52 as a fair average for people who use a keyboard regularly, not for everybody. For younger and older people, see [typing speed by age](/guides/typing-speed-by-age).",
        ],
      },
      {
        heading: "Is my WPM good?",
        figure: "speed-ranges",
        paragraphs: [
          "This table is our reading of the ranges around that average. It assumes English text, a full-size keyboard and an accuracy of 95% or better.",
        ],
        table: {
          caption: "Typing speeds in words per minute and what they mean",
          head: ["Speed", "How it compares", "What it feels like"],
          rows: [
            ["Under 30 wpm", "Below average", "You are often looking for keys."],
            ["40 wpm", "A little below average", "Fine for messages; long texts take effort."],
            ["50 wpm", "Average", "Comfortable for everyday work."],
            ["60 wpm", "Good, above average", "Your typing mostly keeps up with your thoughts."],
            ["70 wpm", "Very good", "Typing is rarely what holds you up."],
            ["80 wpm", "Fast", "Well above what most jobs need."],
            ["100 wpm", "Very fast", "Uncommon; usually years of practice."],
            ["120 wpm", "Exceptional", "About the top speed in the study above."],
          ],
        },
      },
      {
        heading: "What speed do you need?",
        paragraphs: [
          "For study and office work, 50 to 60 wpm with few mistakes is enough that typing stops being the slow part. Beyond that, the time you save gets smaller: going from 30 to 60 wpm saves 30 minutes on a 1,800-word document, while going from 60 to 90 saves only 10.",
          "If a job asks for a number, go by the advert, not by averages, and practise with a [typing test for jobs](/typing-test/job). Data-entry roles may quote keystrokes per hour: see [typing speed for data entry](/guides/data-entry-typing-speed).",
        ],
      },
      {
        heading: "Why your score changes from test to test",
        points: [
          "Length: short tests give higher scores than long ones.",
          "Text: plain lowercase words are faster than real sentences with punctuation.",
          "Scoring: some sites count raw speed, others subtract mistakes.",
          "You: the first test of the day is often the slowest.",
        ],
        paragraphs: [
          "A difference of 10 wpm between two tests is normal. Compare like with like: the same site, the same length and the same kind of text.",
        ],
      },
      {
        heading: "Find out yours",
        paragraphs: [
          "Take the [1-minute typing test](/typing-test/1-minute) three times and use the middle score. If you want to raise it, start with [how to type faster](/guides/how-to-type-faster). For the other end of the scale, see [the fastest typing speeds ever recorded](/guides/fastest-typing-speed).",
        ],
      },
    ],
    related: ["/typing-test/1-minute", `${PATH}/how-to-type-faster`, "/wpm-calculator"],
    published: "2026-12-19",
    updated: "2026-12-22",
  },
  {
    path: `${PATH}/how-to-type-faster`,
    title: "How to type faster: what works and why",
    description:
      "How to increase your typing speed: fix your accuracy, give each key one finger, keep your hands still and practise your slowest keys. With a weekly plan.",
    heading: "How to type faster",
    intro:
      "Speed comes from removing hesitation, not from moving your fingers harder. Find where you hesitate, fix that, and the speed follows.",
    linkLabel: "How to type faster",
    sections: [
      {
        heading: "1. Measure where you are",
        paragraphs: [
          "Take the [1-minute test](/typing-test/1-minute) three times and note the middle score and the accuracy. Then look at the two speeds on your result. If raw speed is well above net speed, mistakes are costing you. If they are close together and low, you are hesitating between keys.",
        ],
      },
      {
        heading: "2. Fix mistakes first",
        paragraphs: [
          "In [a study of 136 million keystrokes](https://userinterfaces.aalto.fi/136Mkeystrokes/), faster typists generally made fewer errors, not more. A mistake costs you the wrong key, the Backspace, the right key and the moment it takes to notice.",
          "If your accuracy is under about 95%, work on [typing accuracy](/guides/improve-typing-accuracy) before anything else on this page.",
        ],
      },
      {
        heading: "3. Copy what fast typists do",
        paragraphs: [
          "Researchers who [tracked typists with motion capture](https://userinterfaces.aalto.fi/how-we-type/) found that the number of fingers didn't decide the speed. Three habits went with high speed:",
        ],
        points: [
          "The same finger always presses the same key.",
          "The next finger is already moving while the current key goes down.",
          "The hands stay nearly still, and only the fingers travel.",
        ],
      },
      {
        heading: "Do you need to learn touch typing?",
        paragraphs: [
          "Not necessarily. In that study, self-taught typists were about as fast as people who had taken a course. If you are starting from scratch, [learn touch typing](/guides/learn-touch-typing), because it gives you consistent habits from day one. If you have typed your own way for years, making your way consistent is usually less work than replacing it.",
          "Looking at the screen helps either way: you spot mistakes sooner and can read ahead. These exercises help you [stop looking at the keyboard](/guides/type-without-looking).",
        ],
      },
      {
        heading: "4. Practise your slowest keys",
        paragraphs: [
          "More tests on random words mostly repeat what you can already do. Use the keyboard map on your result to find your three slowest keys, and spend your time on words that contain them. [Typing practice](/typing-practice) builds those drills from your own results.",
        ],
      },
      {
        heading: "5. Read ahead and keep an even rhythm",
        paragraphs: [
          "Keep your eyes one or two words ahead of your fingers. Aim for an even beat, not bursts: racing through easy words and stalling on hard ones feels fast but scores lower than a steady pace.",
        ],
      },
      {
        heading: "A simple weekly plan",
        figure: "daily-session",
        paragraphs: ["Fifteen minutes a day, five days a week:"],
        points: [
          "3 minutes: easy words, slowly, with no mistakes.",
          "8 minutes: drills on your slowest keys and letter pairs.",
          "4 minutes: tests at full speed, or a [race](/race) when you want some pressure.",
          "Once a week: a [5-minute test](/typing-test/5-minute), and write down the result.",
        ],
      },
      {
        heading: "What to expect",
        paragraphs: [
          "Progress comes in steps, with flat weeks between them, and it slows down as you get faster. Compare monthly results rather than daily ones. If you are aiming for 100 wpm, that is close to the top of the range in the research above, so think of it as a long project.",
        ],
      },
    ],
    related: [`${PATH}/improve-typing-accuracy`, "/typing-practice", `${PATH}/good-typing-speed`],
    published: "2026-12-19",
    updated: "2026-12-22",
  },
  {
    path: `${PATH}/improve-typing-accuracy`,
    title: "How to improve typing accuracy and stop making mistakes",
    description:
      "How to improve your typing accuracy: find the keys you miss, work out why you miss them, and use three short drills that stop the same mistakes coming back.",
    heading: "How to improve typing accuracy",
    intro:
      "Most typing mistakes are the same few mistakes repeated. Find yours, understand the cause and drill the right movement slowly.",
    linkLabel: "How to improve typing accuracy",
    sections: [
      {
        heading: "Slow down until the mistakes stop",
        paragraphs: [
          "Repeating a mistake at speed trains the mistake. Drop to a pace where you get nearly every key right, even if it is half your usual speed, and stay there until it feels easy. Then speed up a little and check that the accuracy holds.",
          "The [typing accuracy test](/typing-test/accuracy) switches Backspace off, which makes you slow down on purpose: there is no way to rush and repair.",
        ],
      },
      {
        heading: "Work out what kind of mistake it is",
        figure: "mistake-patterns",
        paragraphs: [
          "Look at the wrong letters on your result. Each pattern has its own fix. If you aren't sure which finger a key belongs to, check the [finger placement chart](/guides/finger-placement).",
        ],
        table: {
          caption: "Common typing mistakes, their likely cause and what to do",
          head: ["What you see", "Likely cause", "What to do"],
          rows: [
            [
              "The key next to the right one (r for t)",
              "Your hand has drifted",
              "Find the ridges on F and J again after every pause.",
            ],
            [
              "Two letters swapped (hte for the)",
              "One hand ran ahead of the other",
              "Type that word slowly, at an even beat, ten times.",
            ],
            [
              "The same finger on the other hand (d for k)",
              "The two hands are mixed up",
              "Drill the two letters in turn, saying each one.",
            ],
            [
              "Missing or doubled letters",
              "Key pressed too lightly or held too long",
              "Use short, light taps, and check the keyboard itself.",
            ],
            [
              "Capitals in the wrong place (THe)",
              "Shift held too long",
              "Hold Shift with the hand that isn't typing the letter.",
            ],
          ],
        },
      },
      {
        heading: "Three short drills",
        paragraphs: ["Do one at a time, for about five minutes:"],
        points: [
          "One key: type words that contain your worst letter, slowly, for a minute at a time.",
          "No Backspace: take the [accuracy test](/typing-test/accuracy) and try to beat your accuracy, not your speed.",
          "Stop on error: turn this on in the test's settings, so you can't move on until you press the right key.",
        ],
      },
      {
        heading: "Set a target you can check",
        paragraphs: [
          "Aim for 97% or better on three tests in a row before you push for speed. At 97%, about three keys in a hundred are wrong, which is still a mistake every six or seven words, so it isn't as strict as it sounds.",
          "TypeBolt counts a corrected mistake as a mistake, so your figure here may be lower than on sites that only count what is left at the end.",
        ],
      },
      {
        heading: "When it isn't your technique",
        paragraphs: [
          "Accuracy drops when you are tired or cold, when you change keyboards and when the desk is too high. If it suddenly gets worse, check those before you change how you type.",
          "Once your accuracy is steady, the next step is [typing faster](/guides/how-to-type-faster), and [typing practice](/typing-practice) keeps an eye on the keys that still trip you up.",
        ],
      },
    ],
    related: ["/typing-test/accuracy", "/typing-practice", `${PATH}/how-to-type-faster`],
    published: "2026-12-19",
    updated: "2026-12-22",
  },
  ...TECHNIQUE_GUIDES,
  ...SPEED_GUIDES,
];

/** The guide for a /guides/<slug> path. */
export function guide(slug: string): LandingPage | undefined {
  return GUIDES.find((page) => page.path === `${PATH}/${slug}`);
}

export const GUIDE_SLUGS = GUIDES.map((page) => page.path.slice(PATH.length + 1));
