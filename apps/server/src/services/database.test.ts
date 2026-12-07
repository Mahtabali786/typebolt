import { afterAll, describe, expect, it } from "vitest";

import { prisma } from "./database.js";

afterAll(async () => {
  await prisma.$disconnect();
});

describe("database sessions", () => {
  it("run in UTC, so Dates in raw SQL keep their instant", async () => {
    const instant = new Date("2026-06-15T23:30:00.000Z");
    const [row] = await prisma.$queryRaw<{ zone: string; value: Date; day: string }[]>`
      SELECT current_setting('TimeZone') AS zone,
             ${instant}::timestamptz AS value,
             to_char(date_trunc('day', ${instant}::timestamptz), 'YYYY-MM-DD') AS day`;
    expect(row?.zone).toBe("UTC");
    expect(row?.value.toISOString()).toBe(instant.toISOString());
    expect(row?.day).toBe("2026-06-15");
  });
});
