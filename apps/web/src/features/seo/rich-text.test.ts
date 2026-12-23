import { describe, expect, it } from "vitest";

import { internalLinks, parseLinks } from "./rich-text";

describe("parseLinks", () => {
  it("splits text and links", () => {
    expect(
      parseLinks("Take the [test](/typing-test/code) or read [this](https://a.example/b)."),
    ).toEqual([
      "Take the ",
      { text: "test", href: "/typing-test/code" },
      " or read ",
      { text: "this", href: "https://a.example/b" },
      ".",
    ]);
    expect(parseLinks("No links.")).toEqual(["No links."]);
  });

  it("never makes a link of anything but a site path or https", () => {
    expect(parseLinks("[x](javascript:alert(1))")).toEqual(["[x](javascript:alert(1))"]);
  });

  it("lists the site paths", () => {
    expect(internalLinks("[a](/race) [b](https://a.example) [c](/)")).toEqual(["/race", "/"]);
  });
});
