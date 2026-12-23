import { describe, expect, it } from "vitest";

import { privatePath, track } from "./track";

describe("privatePath", () => {
  it("hides people, rooms and results", () => {
    expect(privatePath("/u/ada")).toBe("/u/:user");
    expect(privatePath("/r/6f0c")).toBe("/r/:result");
    expect(privatePath("/race/ABC123")).toBe("/race/:room");
    expect(privatePath("/race/results/42")).toBe("/race/results/:race");
    expect(privatePath("/competitions/xyz")).toBe("/competitions/:competition");
    expect(privatePath("/admin/users/7")).toBe("/admin");
  });

  it("keeps public pages as they are", () => {
    for (const path of ["/", "/race", "/race/history", "/typing-test/1-minute", "/guides"])
      expect(privatePath(path)).toBe(path);
  });
});

describe("track", () => {
  it("does nothing when analytics isn't configured", () => {
    expect(() => {
      track("race_joined", { via: "link" });
    }).not.toThrow();
  });
});
