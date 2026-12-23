import { buildTest, DEFAULT_TYPING_DISPLAY, type TestSetup } from "@typinglab/shared";
import type { CSSProperties } from "react";

import { cx } from "@/lib/cx";
import { SIGNED_IN_HINT_KEY } from "@/lib/session-hint";

import { typingTextStyle } from "../lib/fonts";
import { previewSetup, previewVariants } from "../lib/preview";

/**
 * Draws one of the texts, the way the typing surface lays it out: words that don't break, with
 * a box for each space; code with its line breaks marked. Only for a visitor with nothing
 * stored: anyone else has their own setup and look, and sees the loading line instead.
 */
const DRAW = `function(variants,isCode){
var script=document.currentScript,box=script.previousElementSibling.firstElementChild,root=script.closest("[data-test-preview]");
try{if(localStorage.getItem("typinglab:test-preferences")!==null||localStorage.getItem(${JSON.stringify(SIGNED_IN_HINT_KEY)})!==null)return}catch(_){}
var GAP="inline-block min-w-[calc(0.6em+var(--tl-word-gap,0em))]";
var one=variants[Math.floor(Math.random()*variants.length)];
window.__tlPreviewSeed=one.seed;
function add(text,className,parent){var el=document.createElement("span");el.className=className;el.textContent=text;parent.appendChild(el)}
if(isCode)one.text.split("\\n").forEach(function(line,i,all){var indent=/^ */.exec(line)[0];box.append(indent);line.slice(indent.length).split(" ").forEach(function(word,at){if(at)add("\u200b",GAP,box);box.append(word)});if(i<all.length-1){add("\u21b5","text-fg-subtle/70",box);box.append("\\n")}});
else one.text.split(" ").forEach(function(word){var el=document.createElement("span");el.className="whitespace-nowrap";el.append(word);add("\u200b",GAP,el);box.append(el)});
root.setAttribute("data-test-preview","shown")}`;

/** A server component: the texts are worked out when the page is built (lib/preview.ts). */
export function PreviewText({ preset }: { preset?: Partial<TestSetup> }) {
  const setup = previewSetup(preset);
  const { layout, direction, lang } = buildTest(setup, 0).display;
  // Keypad rows have their own layout and that page's test is for desktops: no preview.
  if (layout === "numpad") return null;
  const isCode = layout === "code";
  const look = DEFAULT_TYPING_DISPLAY;
  const variants = JSON.stringify(previewVariants(setup)).replace(/</g, "\\u003c");
  return (
    <>
      <div
        data-testid="preview-text"
        dir={direction}
        lang={lang ?? undefined}
        className={cx(
          "relative rounded-lg text-fg-subtle [contain:layout_style]",
          isCode ? "max-h-[60vh] overflow-y-auto" : "overflow-x-visible overflow-y-clip",
        )}
        // The typing surface's own measures (typing-surface.tsx).
        style={
          {
            ...typingTextStyle(look, isCode),
            fontSize: `clamp(15px, min(5.2vw, 4.4vh), ${String(look.fontSize)}px)`,
            "--tl-word-gap": `${String(look.wordSpacing)}em`,
            fontVariantLigatures: "none",
            lineHeight: look.lineHeight,
            ...(!isCode && { height: `${String(look.visibleLines * look.lineHeight)}em` }),
          } as CSSProperties
        }
      >
        <div
          suppressHydrationWarning
          className={cx("relative isolate", isCode ? "whitespace-pre [tab-size:4]" : "break-words")}
          dangerouslySetInnerHTML={{ __html: "" }}
        />
      </div>
      <script dangerouslySetInnerHTML={{ __html: `(${DRAW})(${variants},${String(isCode)})` }} />
    </>
  );
}
