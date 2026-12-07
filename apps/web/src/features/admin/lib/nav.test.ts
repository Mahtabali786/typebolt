import { describe, expect, it } from "vitest";

import { activeSection, sectionsFor } from "./nav";

describe("admin navigation", () => {
  it("shows each role only what it may open", () => {
    expect(sectionsFor("USER")).toEqual([]);
    expect(sectionsFor("MODERATOR").map((section) => section.label)).toEqual([
      "Overview",
      "Users",
      "Reports",
      "Competitions",
    ]);
    expect(sectionsFor("ADMIN")).toHaveLength(9);
  });

  it("highlights the section a page belongs to", () => {
    expect(activeSection("/admin")?.label).toBe("Overview");
    expect(activeSection("/admin/users/123")?.label).toBe("Users");
    expect(activeSection("/admin/content")?.label).toBe("Content");
  });
});
