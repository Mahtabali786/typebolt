import { TtlCache } from "../../utils/cache.js";

/**
 * The daily race and weekly cup cards (by code), shown to every visitor of the lobby. A
 * submitted result clears its competition's card, so players see their own at once.
 */
export const scheduledContests = new TtlCache(15_000, 5 * 60_000);
