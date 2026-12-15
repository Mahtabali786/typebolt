import { rankOfLevel } from "@typinglab/shared";

/** A country's flag emoji from its ISO 3166 code ("PK" → 🇵🇰); empty when unknown. */
export function flagOf(countryCode: string | null): string {
  if (!countryCode || !/^[A-Za-z]{2}$/.test(countryCode)) return "";
  const code = countryCode.toUpperCase();
  return String.fromCodePoint(0x1f1e6 + code.charCodeAt(0) - 65, 0x1f1e6 + code.charCodeAt(1) - 65);
}

/** A player's title: the rank of their progression level. */
export function titleOf(level: number): { id: string; name: string } {
  const rank = rankOfLevel(level);
  return { id: rank.id, name: rank.name };
}

/** "Top 1.8%" for a rank among total players (never 0%). */
export function topShare(rank: number, total: number): string {
  if (total <= 0) return "–";
  const share = (rank / total) * 100;
  return `${share < 10 ? Math.max(0.1, share).toFixed(1) : String(Math.ceil(share))}%`;
}

/** The next milestone above a rank (top 3, 10, 20, 50, 100, …) and how many places to it. */
export function nextMilestone(rank: number): { target: number; places: number } | null {
  const target = [1, 3, 10, 20, 50, 100, 250, 500, 1000].findLast((step) => step < rank);
  return target === undefined ? null : { target, places: rank - target };
}
