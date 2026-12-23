import { LANGUAGE_CODES, type LanguageCode } from "@typinglab/shared";

/**
 * Typing lessons: general passages picked from the typing test's "Typing lessons" menu,
 * everyday topics in ordinary sentences with capitals, punctuation and the odd number, the
 * way real writing reads. Each one is played as a custom text (the same scoring and results).
 */
export interface Lesson {
  id: string;
  title: string;
  text: string;
}

const ENGLISH: readonly Lesson[] = [
  {
    id: "morning-walk",
    title: "1 · A morning walk",
    text: "The street was still quiet when I left the house. A baker was rolling up his shutters, and the smell of fresh bread drifted across the road. I walked past the park, where an old man was feeding the pigeons, and by the time I reached the river the sun had climbed over the rooftops.",
  },
  {
    id: "learning-something-new",
    title: "2 · Learning something new",
    text: "Learning a new skill is rarely quick. The first days feel clumsy, and progress seems to stop just when you expect it to speed up. Keep going anyway. Practise a little every day, notice what still feels hard, and give it extra attention. One morning you will realise that the difficult part has quietly become easy.",
  },
  {
    id: "the-ocean",
    title: "3 · The ocean",
    text: "The ocean covers more than seventy percent of our planet, yet most of it has never been explored. Far below the waves there are mountains taller than any on land, valleys deeper than canyons, and creatures that make their own light. Every year, scientists discover new species living in places once thought too dark and cold for life.",
  },
  {
    id: "a-good-habit",
    title: "4 · Building a good habit",
    text: "Small habits shape our days more than big decisions do. Drinking a glass of water after waking, taking a short walk at lunch, or reading ten pages before bed may seem minor. But repeated daily, they add up. The secret is to start so small that skipping feels silly, and then to let the habit grow on its own.",
  },
  {
    id: "the-library",
    title: "5 · The old library",
    text: "At the end of our road stood an old library with tall windows and creaking floors. On rainy afternoons I would sit in the corner by the radiator, surrounded by shelves that reached the ceiling. The librarian knew every book by heart and always seemed to find exactly the story I needed, even before I asked.",
  },
  {
    id: "cooking-dinner",
    title: "6 · Cooking dinner",
    text: "Cooking a simple dinner can be the best part of the day. Chop an onion, warm some oil, and let the kitchen fill with that familiar smell. Add tomatoes, a little garlic and a pinch of salt, then let it simmer while the pasta cooks. Twenty minutes later, you have a meal that tastes better than most restaurants.",
  },
  {
    id: "city-at-night",
    title: "7 · The city at night",
    text: "At night the city changes its voice. The traffic thins to a steady hum, shop signs glow in red and blue, and the windows of tall buildings light up one by one. Somewhere a train rattles over a bridge, a dog barks twice, and a late bus sighs to a stop for a single tired passenger heading home.",
  },
  {
    id: "teamwork",
    title: "8 · Working as a team",
    text: "A good team is more than a group of talented people. It is a group that listens, shares the credit, and owns its mistakes together. When everyone understands the goal and trusts the person beside them, problems that looked impossible become manageable. The best teams also know how to celebrate, even the small wins.",
  },
  {
    id: "seasons",
    title: "9 · The four seasons",
    text: "Spring arrives with soft rain and the first green buds on the trees. Summer brings long evenings, warm grass and the sound of children playing outside. In autumn the leaves turn gold and red before drifting to the ground, and winter follows with frosty mornings, short days and the comfort of a warm cup of tea.",
  },
  {
    id: "technology",
    title: "10 · Life with technology",
    text: "Twenty years ago, most people could not imagine carrying a computer in their pocket. Today we use our phones to pay for coffee, find our way through strange cities and talk to friends on the other side of the world. Technology has made life easier in many ways, but it is still worth putting it down now and then.",
  },
  {
    id: "a-letter",
    title: "11 · A letter to a friend",
    text: "Dear Sam, I hope you are well and that the new job is treating you kindly. Things here are much the same: the garden is finally growing, and the cat has decided the kitchen chair is now hers. Let me know when you are free next month. It has been far too long since we last sat down and talked for hours.",
  },
  {
    id: "travel",
    title: "12 · Planning a trip",
    text: "Planning a trip is half the fun. First you choose a place, then you read about its food, its history and the hidden corners that tourists often miss. You check the weather, pack too many clothes, and promise yourself to travel lighter next time. Finally the day arrives, and the journey turns every plan into a memory.",
  },
  {
    id: "the-forest",
    title: "13 · In the forest",
    text: "Deep in the forest, the air feels cooler and the noise of the world fades away. Sunlight falls through the leaves in narrow beams, and the ground is soft with moss and pine needles. A woodpecker taps somewhere above, a stream runs over smooth stones, and for a moment it is easy to forget what time it is.",
  },
  {
    id: "staying-healthy",
    title: "14 · Staying healthy",
    text: "Staying healthy does not have to be complicated. Eat plenty of fruit and vegetables, drink enough water, and try to move your body for at least thirty minutes a day. Sleep matters just as much: most adults need seven to nine hours each night. Above all, be patient with yourself, because lasting change takes time.",
  },
  {
    id: "the-race",
    title: "15 · The final race",
    text: "The crowd fell silent as the runners took their marks. For months they had trained in rain and heat for this one moment. The starting gun cracked, and eight athletes surged forward as one. At the final bend a young runner found an extra burst of speed, crossed the line first, and raised both arms to the sky.",
  },
];

export type LanguageLesson = Lesson & { language: LanguageCode };

const byLanguage = new Map<LanguageCode, readonly Lesson[]>();
const byText = new Map<string, LanguageLesson>();

function add(language: LanguageCode, lessons: readonly Lesson[]): void {
  byLanguage.set(language, lessons);
  for (const lesson of lessons) byText.set(lesson.text, { ...lesson, language });
}
add("en", ENGLISH);

let loading: Promise<void> | null = null;
let loaded = false;
const listeners = new Set<() => void>();

/**
 * Adds the other languages' lessons (five each). They are the test's largest piece of data
 * and few visitors open them, so they are fetched once the test is ready, not before it.
 */
export function loadLessons(): Promise<void> {
  loading ??= import("./lesson-translations").then(
    ({ LESSON_TRANSLATIONS }) => {
      for (const language of LANGUAGE_CODES) {
        if (language === "en") continue;
        add(
          language,
          LESSON_TRANSLATIONS[language].map(([title, text], index) => ({
            id: `${language}-${String(index + 1)}`,
            title: `${String(index + 1)} · ${title}`,
            text,
          })),
        );
      }
      loaded = true;
      for (const listener of listeners) listener();
    },
    () => {
      // Offline: English stays available, and the next page that needs them tries again.
      loading = null;
    },
  );
  return loading;
}

/** For useSyncExternalStore: whether every language's lessons are in. */
export const lessonsLoaded = (): boolean => loaded;
export function onLessonsLoaded(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The lessons for a typing language (the language picked in the test's menu). */
export const lessonsFor = (language: LanguageCode): readonly Lesson[] =>
  byLanguage.get(language) ?? [];

/** The lesson a custom text is, if it is one, with its language. */
export const lessonOf = (text: string): LanguageLesson | undefined => byText.get(text);
