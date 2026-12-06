import type { EngineEvent } from "@typinglab/shared";

/** Engine actions produced from browser input. */
export type TypingAction = Extract<
  EngineEvent,
  { type: "insert" } | { type: "deleteBackward" } | { type: "deleteWordBackward" }
>;

/** Suspicious input worth reporting to anti-cheat; the input itself is never applied. */
export type InputFlag = "paste" | "autocorrect" | "untrusted";

/** The parts of `InputEvent` / `CompositionEvent` the controller needs (plain objects in tests). */
export interface BeforeInputLike {
  inputType: string;
  data: string | null;
  isComposing: boolean;
  isTrusted: boolean;
  /** Monotonic ms, same origin as `performance.now()`. */
  timeStamp: number;
}

export interface CompositionLike {
  data: string;
  isTrusted: boolean;
  timeStamp: number;
}

export interface InputDecision {
  action?: TypingAction;
  flag?: InputFlag;
  /** Cancel the browser's default edit (the hidden field must stay empty). */
  preventDefault: boolean;
}

const WORD_DELETES = new Set([
  "deleteWordBackward",
  "deleteSoftLineBackward",
  "deleteHardLineBackward",
  "deleteEntireSoftLine",
]);
const PASTES = new Set([
  "insertFromPaste",
  "insertFromDrop",
  "insertFromYank",
  "insertFromPasteAsQuotation",
]);

/**
 * Translates browser editing events into engine actions.
 *
 * - Plain typing arrives as `beforeinput` (`insertText`, `deleteContentBackward`, …), which is
 *   cancelled so the hidden field never holds text and the engine is the only source of truth.
 * - IME input (Chinese, Japanese, Korean, many mobile keyboards) is left alone while composing
 *   so the browser can show its candidate window; the final text is committed once on
 *   `compositionend`. A trailing `insertText` repeating that commit (Safari) is ignored.
 * - Paste, drop and autocorrect replacements are refused and flagged, never applied.
 * - Untrusted (script-generated) events are refused and flagged.
 */
export class InputController {
  private composing = false;
  private lastCommit: string | null = null;

  get isComposing(): boolean {
    return this.composing;
  }

  compositionStart(): void {
    this.composing = true;
    this.lastCommit = null;
  }

  compositionEnd(event: CompositionLike): InputDecision {
    this.composing = false;
    if (!event.isTrusted) return { flag: "untrusted", preventDefault: false };
    if (!event.data) return { preventDefault: false };
    this.lastCommit = event.data;
    return {
      action: { type: "insert", text: event.data, at: event.timeStamp },
      preventDefault: false,
    };
  }

  beforeInput(event: BeforeInputLike): InputDecision {
    if (this.composing || event.isComposing || event.inputType === "insertCompositionText") {
      return { preventDefault: false }; // the IME owns the field until compositionend
    }

    const repeat = this.lastCommit;
    this.lastCommit = null;
    if (!event.isTrusted) return { flag: "untrusted", preventDefault: true };

    const at = event.timeStamp;
    switch (event.inputType) {
      case "insertText":
        if (!event.data || event.data === repeat) return { preventDefault: true };
        return { action: { type: "insert", text: event.data, at }, preventDefault: true };
      case "insertLineBreak":
      case "insertParagraph":
        return { action: { type: "insert", text: "\n", at }, preventDefault: true };
      case "deleteContentBackward":
        return { action: { type: "deleteBackward", at }, preventDefault: true };
      case "insertReplacementText":
        return { flag: "autocorrect", preventDefault: true };
      default:
        if (WORD_DELETES.has(event.inputType)) {
          return { action: { type: "deleteWordBackward", at }, preventDefault: true };
        }
        if (PASTES.has(event.inputType)) return { flag: "paste", preventDefault: true };
        return { preventDefault: true }; // forward delete, undo, formatting: not part of typing
    }
  }
}

export interface InputBindings {
  onAction: (action: TypingAction) => void;
  onFlag?: (flag: InputFlag) => void;
  /** Live IME candidate text (null when composition ends), for an inline preview. */
  onComposition?: (text: string | null) => void;
}

/** Wires a hidden input/textarea to the controller. Returns a cleanup function. */
export function bindTypingInput(
  element: HTMLElement & { value: string },
  bindings: InputBindings,
): () => void {
  const controller = new InputController();
  const emit = (decision: InputDecision) => {
    if (decision.flag) bindings.onFlag?.(decision.flag);
    if (decision.action) bindings.onAction(decision.action);
  };

  const onBeforeInput = (event: InputEvent) => {
    const decision = controller.beforeInput(event);
    if (decision.preventDefault) event.preventDefault();
    emit(decision);
  };
  const onCompositionStart = () => {
    controller.compositionStart();
    bindings.onComposition?.("");
  };
  const onCompositionUpdate = (event: CompositionEvent) => {
    bindings.onComposition?.(event.data);
  };
  const onCompositionEnd = (event: CompositionEvent) => {
    emit(controller.compositionEnd(event));
    bindings.onComposition?.(null);
    element.value = "";
  };
  const onInput = () => {
    if (!controller.isComposing) element.value = "";
  };

  element.addEventListener("beforeinput", onBeforeInput);
  element.addEventListener("compositionstart", onCompositionStart);
  element.addEventListener("compositionupdate", onCompositionUpdate);
  element.addEventListener("compositionend", onCompositionEnd);
  element.addEventListener("input", onInput);
  return () => {
    element.removeEventListener("beforeinput", onBeforeInput);
    element.removeEventListener("compositionstart", onCompositionStart);
    element.removeEventListener("compositionupdate", onCompositionUpdate);
    element.removeEventListener("compositionend", onCompositionEnd);
    element.removeEventListener("input", onInput);
  };
}
