import {
  ACHIEVEMENT_CATALOGUE,
  achievementDefinition,
  achievementTarget,
  RARITIES,
  type AchievementDefinition,
  type UserAchievementDto,
} from "@typinglab/shared";

/** One reward in the gallery: what it is, how it looks and how far along the player is. */
export interface RewardItem {
  def: AchievementDefinition;
  progress: number;
  target: number;
  unlockedAt: string | null;
  /** A secret not earned yet: shown as a silhouette. */
  hidden: boolean;
}

/** Codes staff added outside the catalogue still get artwork. */
function fallback(dto: UserAchievementDto): AchievementDefinition {
  return {
    code: dto.code,
    name: dto.name,
    description: dto.description,
    category: dto.category,
    group: "milestones",
    rule: { kind: "tests", count: dto.target ?? 1 },
    kind: "badge",
    rarity: "rare",
    glyph: "spark",
    xpReward: dto.xpReward,
    sortOrder: 10_000,
  };
}

/**
 * The gallery's rewards in catalogue order. Signed in: the server's list (names and XP as
 * staff set them; secrets only once earned, shown here as silhouettes until then). Signed
 * out: the whole catalogue, nothing earned.
 */
export function rewardItems(achievements: readonly UserAchievementDto[] | null): RewardItem[] {
  if (!achievements) {
    return ACHIEVEMENT_CATALOGUE.map((def) => ({
      def,
      progress: 0,
      target: achievementTarget(def.rule) ?? 1,
      unlockedAt: null,
      hidden: def.isSecret === true,
    }));
  }
  const mine = new Map(achievements.map((entry) => [entry.code, entry]));
  const items: RewardItem[] = [];
  for (const def of ACHIEVEMENT_CATALOGUE) {
    const dto = mine.get(def.code);
    if (!dto) {
      // Retired, or a secret not earned yet: secrets still show as a silhouette.
      if (def.isSecret) {
        items.push({ def, progress: 0, target: 1, unlockedAt: null, hidden: true });
      }
      continue;
    }
    items.push(
      itemFrom(
        { ...def, name: dto.name, description: dto.description, xpReward: dto.xpReward },
        dto,
      ),
    );
  }
  for (const dto of achievements) {
    if (!achievementDefinition(dto.code)) items.push(itemFrom(fallback(dto), dto));
  }
  return items;
}

function itemFrom(def: AchievementDefinition, dto: UserAchievementDto): RewardItem {
  return {
    def,
    progress: dto.progress,
    target: dto.target ?? 1,
    unlockedAt: dto.unlockedAt,
    hidden: false,
  };
}

export const isUnlocked = (item: RewardItem) => item.unlockedAt !== null;

/** 0–1 along the way; one-shot rewards are 0 until earned. */
export function share(item: RewardItem): number {
  if (item.unlockedAt) return 1;
  if (item.target <= 1) return 0;
  return Math.min(1, item.progress / item.target);
}

const plural = (count: number, one: string, many = `${one}s`) =>
  `${count.toLocaleString("en")} ${count === 1 ? one : many}`;

function duration(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.ceil((seconds % 3600) / 60);
  if (hours === 0) return plural(minutes, "minute");
  return minutes === 0 ? plural(hours, "hour") : `${String(hours)} h ${String(minutes)} min`;
}

/** What's left to do, in words: "23 more tests", "Reach 75 wpm in one test". */
export function remaining(item: RewardItem): string {
  if (item.unlockedAt) return "Unlocked";
  if (item.hidden) return "A secret: keep practising to find it.";
  const left = Math.max(0, item.target - item.progress);
  const { rule } = item.def;
  switch (rule.kind) {
    case "tests":
      return `${plural(left, "more test")} to go`;
    case "races":
      return `${plural(left, "more race")} to finish`;
    case "wins":
      return `${plural(left, "more win")} to go`;
    case "podiums":
      return `${plural(left, "more podium")} to go`;
    case "personalBests":
      return `${plural(left, "more personal best")} to set`;
    case "personalBest":
      return "Beat one of your records";
    case "wpm":
      return `Reach ${String(rule.min)} wpm in one test`;
    case "accuracy":
      return `${String(rule.min)}% accuracy over ${String(rule.minChars)}+ characters`;
    case "consistency":
      return `${String(rule.min)}% consistency for ${String(rule.minSeconds)} s`;
    case "streak":
      return item.progress > 0
        ? `${plural(left, "more day")} in a row (streak: ${String(item.progress)})`
        : `Type ${plural(rule.days, "day")} in a row`;
    case "practiceMinutes":
      return `${duration(left)} more typing`;
    case "challenges":
      return `${plural(left, rule.period ? `more ${rule.period.toLowerCase()} challenge` : "more challenge")} to pass`;
    case "lessons":
      return `${plural(left, "more lesson")} to complete`;
    case "rating":
      return item.progress > 0
        ? `${String(left)} rating points to go (best: ${String(item.progress)})`
        : `Reach a ${String(rule.min)} rating in ranked races`;
    case "level":
      return `Reach level ${String(rule.level)}`;
    case "collection":
      return `${String(left)} of the ${String(item.target)} master rewards still to earn`;
  }
}

/**
 * The reward to aim for next: the locked one the player is furthest along, preferring
 * common ones on a tie (they come sooner).
 */
export function nextReward(items: readonly RewardItem[]): RewardItem | null {
  const open = items.filter((item) => !item.unlockedAt && !item.hidden);
  if (open.length === 0) return null;
  const rank = (item: RewardItem) => RARITIES.indexOf(item.def.rarity);
  return [...open].sort((a, b) => share(b) - share(a) || rank(a) - rank(b))[0] ?? null;
}
