import { CONTACT_EMAIL, SITE_NAME } from "@/lib/site";
import { GA_ID } from "@/lib/track";

import type { LandingPage } from "./landing-pages";

/**
 * The pages about the site itself: about, contact, privacy and terms. The privacy policy
 * describes what the code does; when the code changes what is stored, sent or deleted,
 * change it here and bump `updated`. Nothing here is legal advice: have the privacy policy
 * and the terms reviewed before relying on them.
 */

const UPDATED = "2026-12-20";

export const ABOUT: LandingPage = {
  path: "/about",
  title: `About ${SITE_NAME}: typing tests, practice and races`,
  description: `${SITE_NAME} is a free website for testing your typing speed, practising the keys that slow you down and racing other people in real time.`,
  heading: `About ${SITE_NAME}`,
  intro: `${SITE_NAME} is a free place to find out how fast you type, work on what slows you down, and race other people.`,
  linkLabel: "About",
  sections: [
    {
      heading: "What you can do here",
      points: [
        "Take a [typing test](/) of any length, in one of 60 languages, with code, numbers or your own text.",
        "Follow [typing practice](/typing-practice) built around the keys you miss.",
        "[Race other typists](/race) live, or join a [competition](/competitions) that runs all day. When too few people are waiting for a race, computer-controlled racers fill the empty places.",
        "Read short [guides](/guides) on speed, accuracy and how words per minute is worked out.",
      ],
      paragraphs: [],
    },
    {
      heading: "How we score",
      paragraphs: [
        "Only correctly typed words count towards your speed, so hitting random keys doesn't raise a score. When you are signed in, the server works out your result again from the keys you pressed before it is saved or ranked. The [WPM calculator](/wpm-calculator) shows the arithmetic.",
      ],
    },
    {
      heading: "What it costs",
      paragraphs: [
        "Nothing. You don't need an account to take a test or to join a race. A free account keeps your history, your records and your settings across devices.",
      ],
    },
    {
      heading: "Get in touch",
      paragraphs: ["Found a mistake, or missing something? See the [contact page](/contact)."],
    },
  ],
  related: [],
  updated: UPDATED,
};

export const CONTACT: LandingPage = {
  path: "/contact",
  title: `Contact ${SITE_NAME}: help, feedback and privacy`,
  description: `How to reach ${SITE_NAME} with a question, a bug, feedback, a report about another player, or a request about your account and personal data.`,
  heading: "Contact us",
  intro: "Questions, bugs, ideas and requests about your account all go to the same place.",
  linkLabel: "Contact",
  sections: [
    {
      heading: "What to include",
      paragraphs: [],
      points: [
        "A problem: the page you were on, what you expected, what happened, and your browser and device.",
        "Your account: your username, written from the email address on the account so we can check it's yours. Never send your password; we will never ask for it.",
        "Your data: say whether you want a copy of it, a correction, or your account deleted. The [privacy policy](/privacy) explains what we hold.",
      ],
    },
    {
      heading: "Reporting a player",
      paragraphs: [
        "If you are signed in, open the player's profile and use the report form there. It goes straight to the moderators, with the details they need.",
      ],
    },
    {
      heading: "Quick answers",
      paragraphs: [],
      points: [
        "Forgot your password? [Reset it](/forgot-password).",
        "Wondering how your score is worked out? See the [WPM calculator](/wpm-calculator).",
        "Want to change who sees your profile? Go to [privacy settings](/settings/privacy).",
      ],
    },
  ],
  related: [],
  updated: "2026-12-22",
};

const WRITE_TO_US = CONTACT_EMAIL
  ? `write to ${CONTACT_EMAIL}`
  : "use the [contact page](/contact)";

export const PRIVACY: LandingPage = {
  path: "/privacy",
  title: "Privacy policy: what we store and why",
  description: `What ${SITE_NAME} stores when you take a typing test, race or create an account, why, who can see it, which cookies are used, and how to have it deleted.`,
  heading: "Privacy policy",
  intro: `What ${SITE_NAME} stores about you, why, who can see it, and what you can do about it.`,
  linkLabel: "Privacy Policy",
  sections: [
    {
      heading: "The short version",
      paragraphs: [],
      points: [
        "You can take typing tests without an account. Your settings and best scores then stay in your own browser.",
        "With an account, we store your results and the keys you pressed during tests, so we can check scores and show your progress.",
        "We don't show adverts and we don't sell your data.",
        "Your profile is public unless you change that in [privacy settings](/settings/privacy).",
      ],
    },
    {
      heading: "What we store without an account",
      paragraphs: [
        "Your test settings, theme and best scores are saved in your browser's local storage. If you don't have an account, your last 20 tests are kept there too, with their keystrokes and any text you added, to show your progress. They stay on your device, and clearing the site's data in your browser removes them. If you create an account, those tests move into it.",
        "If you race as a guest, we create a guest account with a made-up name and store your race results with it, like any other account. It holds no email address or password.",
      ],
    },
    {
      heading: "What we store with an account",
      paragraphs: [],
      points: [
        "Your email address, username and display name, and a scrambled (hashed) form of your password that can't be turned back into it.",
        "If you sign in with Google, GitHub or Microsoft: the ID, name and email address they give us. We don't keep access to your account with them.",
        "Anything you add to your profile: a picture, a short bio, a country or a location.",
        "Your test and race results, the text or settings of each test, and the keys you pressed during it with their timing. If you paste your own text into a test, that text can be part of what is stored, so don't paste anything private.",
        "Your settings, friends, achievements, and any reports you send.",
        "For each sign-in: the time, the IP address and the browser, to keep your account secure.",
      ],
    },
    {
      heading: "What we use it for",
      paragraphs: [
        "To run the site: signing you in, saving and checking results, showing your progress, running races and leaderboards, stopping cheating and abuse, and sending the emails your account needs (confirming your address, resetting your password, and telling you it was changed).",
        "If you use the typing coach, it works from a summary of your results, such as averages and weak keys. Where the coach uses an outside AI service, only that summary is sent: never your name, your email address or the words you typed.",
      ],
    },
    {
      heading: "Who can see it",
      paragraphs: [
        "Other people can see your username, display name, picture, profile and ranked results. You can limit your profile to friends or to yourself, and leave the leaderboards, in [privacy settings](/settings/privacy). People in a race with you see your name and your progress. A result's own page is private until you share it.",
        "Your email address is never shown to other players. Moderators can see account details when they handle a report. The companies that host the site and send its email handle data for us in order to do that. We may also have to hand over data where the law requires it.",
      ],
    },
    {
      heading: "Cookies and local storage",
      paragraphs: [
        GA_ID
          ? "We use cookies to keep you signed in and to protect forms from misuse. We also use Google Analytics to count visits and see which features are used. It is set up without advertising features, and in the EEA, the UK and Switzerland it doesn't set cookies."
          : "We use cookies only to keep you signed in and to protect forms from misuse. There are no advertising or analytics cookies.",
        "Your browser's local storage holds your theme, test settings and similar choices.",
      ],
    },
    {
      heading: "How long we keep it",
      paragraphs: [
        "We keep your account's data for as long as the account exists. If you ask us to delete your account, we remove your personal details. Results from races with other people may stay without your name, so that their history still adds up. Copies in backups are removed as the backups expire.",
      ],
    },
    {
      heading: "Your choices and rights",
      paragraphs: [
        `You can change your details in your settings at any time. To get a copy of your data, correct it or have your account deleted, ${WRITE_TO_US}. Depending on where you live, the law may give you further rights, including the right to complain to a data protection authority.`,
      ],
    },
    {
      heading: "Changes to this policy",
      paragraphs: [
        "When what we do changes, we update this page and the date at the top. We will point out important changes on the site.",
      ],
    },
  ],
  related: [],
  updated: UPDATED,
};

export const TERMS: LandingPage = {
  path: "/terms",
  title: "Terms of service: the rules for using the site",
  description: `The rules for using ${SITE_NAME}: accounts, fair play in races and on leaderboards, what you may post, and what you can and can't expect from a free service.`,
  heading: "Terms of service",
  intro: `The rules for using ${SITE_NAME}. By using the site, you agree to them.`,
  linkLabel: "Terms of Service",
  sections: [
    {
      heading: "Using the site",
      paragraphs: [
        `${SITE_NAME} is free to use for yourself, at school or at work. Don't try to break it, overload it, get into other people's accounts, or collect its data with automated tools.`,
        "If you are too young to agree to terms like these where you live, use the site with the permission of a parent, guardian or teacher.",
      ],
    },
    {
      heading: "Your account",
      paragraphs: [
        "Give a working email address, keep your password to yourself, and use one account. You are responsible for what happens in it. If you think someone else has got in, change your password and [tell us](/contact).",
      ],
    },
    {
      heading: "Fair play",
      paragraphs: ["Scores, races and leaderboards only mean something if people type. So don't:"],
      points: [
        "use scripts, macros, pasted text or anything else that types for you;",
        "let someone else type under your name;",
        "lose on purpose, or work with others to change rankings.",
      ],
    },
    {
      heading: "What you post",
      paragraphs: [
        "Your username, picture, bio, room names and competitions can be seen by others. Don't post anything unlawful, hateful, sexual or threatening, anything that pretends to be someone else, or anything you don't have the right to use. It stays yours; you only allow us to store and show it as part of the site.",
      ],
    },
    {
      heading: "If the rules are broken",
      paragraphs: [
        "We may remove a result or something you posted, and suspend or close an account. If you think we got it wrong, [contact us](/contact) and we will look again.",
      ],
    },
    {
      heading: "What to expect from us",
      paragraphs: [
        "We try to keep the site running and the scores right, but it is offered free and as it is, without a guarantee that it will always be available, free of errors, or keep every result. A score here is for practice and fun; it isn't an official certificate of your typing speed.",
        "As far as the law allows, we aren't liable for losses that come from using the site or from not being able to use it. Nothing in these terms takes away rights that the law gives you and that can't be signed away.",
      ],
    },
    {
      heading: "Changes and leaving",
      paragraphs: [
        "We may change the site or these terms. The date at the top shows the latest version, and carrying on using the site means you accept it. You can stop at any time and ask us to [delete your account](/contact). The [privacy policy](/privacy) explains what happens to your data.",
      ],
    },
  ],
  related: [],
  updated: UPDATED,
};

export const SITE_PAGES: readonly LandingPage[] = [ABOUT, CONTACT, PRIVACY, TERMS];
