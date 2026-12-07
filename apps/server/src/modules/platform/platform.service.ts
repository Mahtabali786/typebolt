import {
  DEFAULT_PLATFORM_SETTINGS,
  platformSettingsSchema,
  type PlatformSettings,
  type PlatformSettingsPatch,
} from "@typinglab/shared";

import type { Prisma } from "../../generated/prisma/client.js";
import { prisma } from "../../services/database.js";
import { TtlCache } from "../../utils/cache.js";
import { audit } from "../admin/admin.audit.js";

/**
 * Platform settings (docs/ADMIN.md §5): one row per key in `platform_settings`, read
 * through a short cache. Missing or invalid stored values fall back to the defaults, so a
 * bad row can never switch a feature off by accident.
 */
const cache = new TtlCache(5_000);

export function getPlatformSettings(): Promise<PlatformSettings> {
  return cache.get("settings", async () => {
    const rows = await prisma.platformSetting.findMany();
    const stored = Object.fromEntries(rows.map((row) => [row.key, row.value]));
    const merged = { ...DEFAULT_PLATFORM_SETTINGS };
    for (const key of Object.keys(merged) as (keyof PlatformSettings)[]) {
      if (!(key in stored)) continue;
      const field = platformSettingsSchema.shape[key].safeParse(stored[key]);
      if (field.success) Object.assign(merged, { [key]: field.data });
    }
    return merged;
  });
}

export async function updatePlatformSettings(
  actorId: string,
  patch: PlatformSettingsPatch,
): Promise<PlatformSettings> {
  const { reason, ...changes } = patch;
  const before = await getPlatformSettings();
  const changed = Object.entries(changes).filter(
    ([key, value]) => before[key as keyof PlatformSettings] !== value,
  );
  if (changed.length > 0) {
    await prisma.$transaction(async (tx) => {
      for (const [key, value] of changed) {
        await tx.platformSetting.upsert({
          where: { key },
          create: { key, value: value as Prisma.InputJsonValue, updatedById: actorId },
          update: { value: value as Prisma.InputJsonValue, updatedById: actorId },
        });
      }
      await audit(tx, {
        actorId,
        action: "settings.update",
        targetType: "settings",
        targetId: "platform",
        metadata: {
          reason,
          changes: Object.fromEntries(
            changed.map(([key, value]) => [
              key,
              { from: before[key as keyof PlatformSettings], to: value ?? null },
            ]),
          ),
        },
      });
    });
    cache.invalidate();
  }
  return getPlatformSettings();
}

/** Tests only. */
export function clearPlatformSettingsCache(): void {
  cache.invalidate();
}
