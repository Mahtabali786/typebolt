import { describe, expect, it } from "vitest";

import { passwordStrength } from "./password-strength";

describe("passwordStrength", () => {
  it("grades by length first, then variety", () => {
    expect(passwordStrength("short")).toBe("too-short");
    expect(passwordStrength("abcdefghij")).toBe("fair");
    expect(passwordStrength("abcdefghijkl")).toBe("good");
    expect(passwordStrength("Abcdefgh1!xy")).toBe("strong");
    expect(passwordStrength("correct horse battery")).toBe("strong");
  });
});
