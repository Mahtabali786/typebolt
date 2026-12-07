/**
 * Which hand types each key in standard touch typing on a US QWERTY keyboard.
 * Used by the alternating-hand challenge (docs/TEST_MODES.md).
 */

const LEFT = new Set("`12345qwertasdfgzxcvb");
const RIGHT = new Set("67890-=yuiop[]\\hjkl;'nm,./");

export type Hand = "left" | "right";

export function handFor(char: string): Hand | null {
  const key = char.toLowerCase();
  if (LEFT.has(key)) return "left";
  if (RIGHT.has(key)) return "right";
  return null;
}

/**
 * True when every pair of consecutive letters is typed by different hands
 * ("visa": L R L R). Words shorter than three letters do not qualify.
 */
export function alternatesHands(word: string): boolean {
  const hands = Array.from(word, handFor);
  if (hands.length < 3 || hands.some((hand) => hand === null)) return false;
  return hands.every((hand, index) => index === 0 || hand !== hands[index - 1]);
}
