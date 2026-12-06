import { describe, expect, it } from "vitest";

import { InputController, type BeforeInputLike } from "./input-controller";

const input = (
  inputType: string,
  data: string | null = null,
  extra: Partial<BeforeInputLike> = {},
) => ({
  inputType,
  data,
  isComposing: false,
  isTrusted: true,
  timeStamp: 1234.5,
  ...extra,
});

describe("InputController", () => {
  it("turns typed text into inserts stamped with the event's monotonic time", () => {
    const decision = new InputController().beforeInput(input("insertText", "a"));
    expect(decision).toEqual({
      action: { type: "insert", text: "a", at: 1234.5 },
      preventDefault: true,
    });
  });

  it("maps deletes, word deletes and Enter", () => {
    const controller = new InputController();
    expect(controller.beforeInput(input("deleteContentBackward")).action?.type).toBe(
      "deleteBackward",
    );
    for (const type of ["deleteWordBackward", "deleteSoftLineBackward", "deleteHardLineBackward"]) {
      expect(controller.beforeInput(input(type)).action?.type).toBe("deleteWordBackward");
    }
    expect(controller.beforeInput(input("insertLineBreak")).action).toMatchObject({ text: "\n" });
  });

  it("refuses and flags paste, drop and autocorrect", () => {
    const controller = new InputController();
    expect(controller.beforeInput(input("insertFromPaste", "cheat"))).toEqual({
      flag: "paste",
      preventDefault: true,
    });
    expect(controller.beforeInput(input("insertFromDrop", "x")).flag).toBe("paste");
    expect(controller.beforeInput(input("insertReplacementText", "teh→the")).flag).toBe(
      "autocorrect",
    );
  });

  it("refuses and flags script-generated events", () => {
    const decision = new InputController().beforeInput(
      input("insertText", "a", { isTrusted: false }),
    );
    expect(decision).toEqual({ flag: "untrusted", preventDefault: true });
  });

  it("ignores other editing operations without applying them", () => {
    const controller = new InputController();
    for (const type of ["deleteContentForward", "historyUndo", "formatBold"]) {
      expect(controller.beforeInput(input(type))).toEqual({ preventDefault: true });
    }
  });

  describe("IME composition", () => {
    it("lets the browser handle composition, then commits the result once", () => {
      const controller = new InputController();
      controller.compositionStart();
      // Candidate updates while composing are left to the IME.
      expect(
        controller.beforeInput(input("insertCompositionText", "nihao", { isComposing: true })),
      ).toEqual({
        preventDefault: false,
      });
      expect(controller.compositionEnd({ data: "你好", isTrusted: true, timeStamp: 900 })).toEqual({
        action: { type: "insert", text: "你好", at: 900 },
        preventDefault: false,
      });
    });

    it("lets deletes inside a composition reach the IME", () => {
      const controller = new InputController();
      controller.compositionStart();
      expect(
        controller.beforeInput(input("deleteContentBackward", null, { isComposing: true })),
      ).toEqual({
        preventDefault: false,
      });
    });

    it("ignores the duplicate insertText some browsers send after compositionend", () => {
      const controller = new InputController();
      controller.compositionStart();
      controller.compositionEnd({ data: "한", isTrusted: true, timeStamp: 10 });
      expect(controller.beforeInput(input("insertText", "한")).action).toBeUndefined();
      // …but a genuinely new keystroke afterwards is applied.
      expect(controller.beforeInput(input("insertText", "한")).action).toMatchObject({
        text: "한",
      });
    });

    it("commits nothing for a cancelled composition", () => {
      const controller = new InputController();
      controller.compositionStart();
      expect(
        controller.compositionEnd({ data: "", isTrusted: true, timeStamp: 1 }).action,
      ).toBeUndefined();
      expect(controller.isComposing).toBe(false);
    });
  });
});
