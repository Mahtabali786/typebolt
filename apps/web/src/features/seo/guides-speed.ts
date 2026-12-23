import type { LandingPage } from "./landing-pages";

/**
 * Guides about how fast people type: records, data entry and age. Every figure was read at
 * the linked source on 22 December 2026. The leaderboard speeds change, so check them again
 * before moving `updated`.
 */

const PATH = "/guides";
const PUBLISHED = "2026-12-22";

export const SPEED_GUIDES: readonly LandingPage[] = [
  {
    path: `${PATH}/fastest-typing-speed`,
    title: "The fastest typing speed ever recorded, in WPM",
    description:
      "The fastest typing speeds on record: 318.99 WPM over 15 seconds online, 216 WPM on a 1946 typewriter, and which world record claims have good evidence.",
    heading: "The fastest typing speeds ever recorded",
    intro:
      "The fastest speed we could check is 318.99 words per minute, held for 15 seconds on a typing site in May 2026. There is no single official world record.",
    linkLabel: "The fastest typing speeds",
    sections: [
      {
        heading: "The records at a glance",
        figure: "record-speeds",
        paragraphs: [
          "These speeds can't be ranked against each other. They were set over different lengths, on different machines and under different rules.",
        ],
        table: {
          caption: "The fastest recorded typing speeds, with their length and who recorded them",
          head: ["Speed", "Who and when", "How long", "Recorded by"],
          rows: [
            ["318.99 wpm", "rocket, May 2026", "15 seconds", "Monkeytype leaderboard"],
            ["288.40 wpm", "saerith, October 2026", "60 seconds", "Monkeytype leaderboard"],
            ["216 wpm", "Stella Pajunas, 1946", "1 minute", "Guinness World Records"],
            [
              "210.40 wpm",
              "Anthony Ermolin, August 2020",
              "One race",
              "Ultimate Typing Championship",
            ],
            ["147 wpm", "Albert Tangora, 1923", "1 hour", "Typewriter speed contest"],
          ],
        },
      },
      {
        heading: "The fastest on a computer keyboard",
        paragraphs: [
          "On 22 December 2026, the [Monkeytype all-time leaderboard](https://monkeytype.com/leaderboards) listed a player called rocket first over 15 seconds, at 318.99 wpm with 99% accuracy. That is more than 26 correct keys a second.",
          "Over 60 seconds, saerith was first with 288.40 wpm. These are results from a website that people take at home on common English words, not in front of a judge, so they are best described as the fastest known, not as official.",
        ],
      },
      {
        heading: "The fastest in a live contest",
        paragraphs: [
          "The 2020 Ultimate Typing Championship was won by Anthony Ermolin, who was 17. The [organiser's report](https://www.daskeyboard.com/blog/the-fastest-typist-in-the-world-wins-the-ultimate-typing-championship) gives his best race in the final as 210.40 wpm and his average over its five races as 180.88 wpm. The text was ordinary long-form English, which is harder than a list of common words.",
        ],
      },
      {
        heading: "What Guinness World Records says",
        paragraphs: [
          "Guinness lists [Stella Pajunas](https://www.guinnessworldrecords.com/world-records/67967-fastest-typist-on-an-electronic-typewriter), who typed 216 words in a minute on an IBM machine in Chicago in 1946. It is a typewriter record. We found no Guinness record for typing speed on a computer keyboard.",
          "For endurance, [Albert Tangora](https://en.wikipedia.org/wiki/Albert_Tangora) typed at 147 wpm for a full hour in 1923, on a manual typewriter.",
        ],
      },
      {
        heading: "Did Barbara Blackburn type 212 wpm?",
        paragraphs: [
          "She is often called the world's fastest typist, but the number has weak evidence. Guinness books from 1976 to 1985 credited [Barbara Blackburn](https://en.wikipedia.org/wiki/Barbara_Blackburn_%28typist%29) with 150 wpm for 50 minutes and a top speed of 170, on a Dvorak keyboard. The 212 figure came from what she told a newspaper in 1985.",
          "Guinness later dropped the entry, because speeds on electric and computer-driven machines couldn't be compared accurately.",
        ],
      },
      {
        heading: "Stenographers are faster still",
        paragraphs: [
          "Guinness lists court reporter [Mark Kislingbury](https://www.guinnessworldrecords.com/world-records/fastest-realtime-court-reporter-%28stenotype-writing%29) at 360 wpm with 97.23% accuracy, in 2004. He used a stenotype machine, which writes whole syllables or words with several keys pressed together. That makes it a different skill from typing letter by letter.",
        ],
      },
      {
        heading: "How fast is that compared with you?",
        paragraphs: [
          "The average in [a study of 168,000 people](https://userinterfaces.aalto.fi/136Mkeystrokes/) was about 52 wpm, and its fastest typists reached about 120. The records are more than double that, over a few seconds.",
          "Length matters: the shorter the test, the higher the score. To compare yourself fairly, take the [1-minute typing test](/typing-test/1-minute), then look at the TypeBolt [leaderboards](/leaderboards) or the [ranges for a good typing speed](/guides/good-typing-speed).",
        ],
      },
    ],
    related: [`${PATH}/good-typing-speed`, `${PATH}/how-to-type-faster`, "/typing-test/1-minute"],
    published: PUBLISHED,
    updated: PUBLISHED,
  },
  {
    path: `${PATH}/data-entry-typing-speed`,
    title: "Typing speed for data entry: WPM and KPH explained",
    description:
      "What typing speed you need for data entry jobs, in WPM and keystrokes per hour (KPH), with real published requirements and how to practise for the test.",
    heading: "Typing speed for data entry",
    intro:
      "There is no single standard. Published requirements we checked run from 20 to 40 wpm for typed text, and about 8,000 to 10,000 keystrokes per hour for number entry.",
    linkLabel: "Typing speed for data entry",
    sections: [
      {
        heading: "What employers really ask for",
        figure: "job-speeds",
        paragraphs: [
          "These are published figures, not averages. Your own target is the one in the job advert.",
        ],
        table: {
          caption: "Published typing requirements for data entry and typing jobs",
          head: ["Role and source", "Speed", "Accuracy"],
          rows: [
            [
              "Data transcriber (US federal government)",
              "20 or 25 wpm, depending on grade",
              "3 errors or fewer in 5 minutes",
            ],
            ["Clerk-typist (US federal government)", "40 wpm", "3 errors or fewer in 5 minutes"],
            ["Typing jobs (New York State)", "30 wpm for 5 minutes", "At least 96%"],
            ["10-key data entry (eSkill, a testing company)", "8,000 to 10,000 KPH", "Not stated"],
          ],
        },
      },
      {
        heading: "Where these figures come from",
        points: [
          "The federal speeds are in the [US Office of Personnel Management's clerical standard](https://www.opm.gov/policy-data-oversight/classification-qualifications/general-schedule-qualification-standards/tabs/group-standards/).",
          "The New York figure is in the state's [keyboard test guide](https://www.cs.ny.gov/extdocs/pdf/PTMUserGuide.pdf).",
          "The keystroke range is [eSkill's description](https://eskill.com/resources/blog/october-test-of-the-month-typing-data-entry) of what many employers look for. It isn't a rule.",
        ],
        paragraphs: ["Check the source before you rely on one, because requirements change:"],
      },
      {
        heading: "What KPH means",
        paragraphs: [
          "KPH is keystrokes per hour: every key you press, including digits, Enter and Tab. Employers use it for forms and figures because “words” mean little when you are typing invoice numbers.",
          "One word per minute is five keystrokes a minute, or 300 an hour. So 40 wpm is 12,000 KPH, and 10,000 KPH is about 33 wpm. The [WPM calculator](/wpm-calculator) converts any figure.",
        ],
      },
      {
        heading: "Why a KPH score isn't your WPM times 300",
        figure: "keypad-home",
        paragraphs: [
          "The sum is right, but the work is different. Digits have no familiar patterns, you read each value from another place, and you move between fields. Most people type prose faster than figures.",
          "That is why you should practise on the kind of data in the advert: text for transcription, the [10-key test](/typing-test/numeric-keypad) for a numeric keypad, or the [number test](/typing-test/numbers) for mixed text and figures.",
        ],
      },
      {
        heading: "Why accuracy counts for more",
        paragraphs: [
          "A wrong letter in a word is easy to spot. A wrong digit looks like a correct one, and may only be found when a payment or an order goes wrong. That is why the government standards above limit errors as well as setting a speed.",
          "At 10,000 KPH, 99% accuracy still means about 100 wrong keys an hour. Work on [typing accuracy](/guides/improve-typing-accuracy) until your score is steady, then add speed.",
        ],
      },
      {
        heading: "How to prepare for the test",
        points: [
          "Ask how long the test is, whether it is scored in WPM or KPH, and whether errors are subtracted.",
          "Practise at the same length. The [typing test for jobs](/typing-test/job) runs for five minutes with punctuation and capitals.",
          "Aim comfortably above the requirement, because nerves and an unfamiliar keyboard will cost you some speed.",
          "Use a full-size keyboard with a keypad if the job involves figures.",
        ],
        paragraphs: ["Find out the rules first, then practise in short daily sessions:"],
      },
    ],
    related: ["/typing-test/numeric-keypad", "/typing-test/job", "/wpm-calculator"],
    published: PUBLISHED,
    updated: PUBLISHED,
  },
  {
    path: `${PATH}/typing-speed-by-age`,
    title: "Average typing speed by age: what the data shows",
    description:
      "Average typing speed by age, from research with 37,000 people on phones, plus classroom targets by school grade and what is known about older adults.",
    heading: "Average typing speed by age",
    intro:
      "In the largest study we found, on phones, teenagers were fastest at about 40 wpm and speed fell with each older group. For full-size keyboards, no large study gives a reliable figure per age.",
    linkLabel: "Average typing speed by age",
    sections: [
      {
        heading: "Typing speed by age on a phone",
        figure: "speed-by-age",
        paragraphs: [
          "Researchers measured [37,000 volunteers typing on their phones](https://userinterfaces.aalto.fi/typing37k/) in 2019. The average was 36 wpm, and age made a clear difference:",
        ],
        table: {
          caption: "Average phone typing speed by age group, from a 2019 study",
          head: ["Age", "Average speed on a phone"],
          rows: [
            ["Under 10", "24 wpm"],
            ["10 to 19", "40 wpm"],
            ["20 to 29", "37 wpm"],
            ["30 to 39", "32 wpm"],
            ["40 to 49", "29 wpm"],
            ["50 to 59", "26 wpm"],
          ],
        },
      },
      {
        heading: "What about a computer keyboard?",
        paragraphs: [
          "Many websites print a table of keyboard speeds by age. We looked for the research behind those tables and didn't find it, so we don't repeat them here.",
          "What there is: [a study of 168,000 people](https://userinterfaces.aalto.fi/136Mkeystrokes/) on physical keyboards found an average of about 52 wpm. Their average age was 24 and most were between 11 and 30, so it mostly describes young people. The paper doesn't give speeds by age.",
        ],
      },
      {
        heading: "Typing speed for students, by grade",
        figure: "grade-targets",
        paragraphs: [
          "For children, the useful numbers are classroom targets. [Typing.com](https://support.typing.com/en/articles/9045953), which many schools use, suggests these for US grades. They are planning goals, not measured averages.",
        ],
        table: {
          caption: "Typing.com's suggested typing speeds by US school grade",
          head: ["Grade", "Usual age", "Suggested speed"],
          rows: [
            ["Kindergarten", "5 to 6", "2 to 5 wpm"],
            ["1st grade", "6 to 7", "5 to 7 wpm"],
            ["2nd grade", "7 to 8", "7 to 10 wpm"],
            ["3rd to 5th grade", "8 to 11", "8 to 20 wpm"],
            ["6th to 8th grade", "11 to 14", "20 to 30 wpm"],
            ["9th to 12th grade", "14 to 18", "30 to 40 wpm"],
            ["College and adult", "18 and over", "40 wpm or more"],
          ],
        },
      },
      {
        heading: "Do you get slower as you get older?",
        paragraphs: [
          "Older groups do type more slowly on average, but age may not be the reason. In [a small study of 38 people](https://pmc.ncbi.nlm.nih.gov/articles/PMC4626996/), adults aged 65 to 83 took about 1.7 seconds per key when writing, against 0.4 seconds for people aged 21 to 31.",
          "The authors point out that they couldn't separate age from generation. Someone who met a computer at 50 has had a very different amount of practice from someone who grew up with one.",
        ],
      },
      {
        heading: "What percentile is your typing speed?",
        paragraphs: [
          "The 168,000-person study gives enough for a rough guide. The average was 52 wpm with a standard deviation of 20. With a spread like that, about two people in three fall between 32 and 72 wpm, and roughly one in six is faster than 72.",
          "This is our estimate from those two numbers, not a table from the study, and it describes people who chose to take a typing test.",
        ],
      },
      {
        heading: "A better comparison than age",
        paragraphs: [
          "Your own score from last month tells you more than an average for your age. Take the [1-minute typing test](/typing-test/1-minute) three times, keep the middle score, and repeat it in a few weeks.",
          "If you want to know whether your speed is enough for work or study, see [what counts as a good typing speed](/guides/good-typing-speed). To raise it at any age, start with [how to type faster](/guides/how-to-type-faster).",
        ],
      },
    ],
    related: [`${PATH}/good-typing-speed`, "/typing-test/1-minute", `${PATH}/how-to-type-faster`],
    published: PUBLISHED,
    updated: PUBLISHED,
  },
];
