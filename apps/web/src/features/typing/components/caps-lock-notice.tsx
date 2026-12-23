"use client";

import { useEffect, useState } from "react";

import { cx } from "@/lib/cx";

/**
 * Says so while Caps Lock is on, just above the text. The browser only tells with a key or
 * a click, so it shows from the first one. It keeps its own state (the test around it doesn't
 * render again) and floats over the page, so nothing moves when it comes and goes.
 */
export function CapsLockNotice() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const read = (event: Event) => {
      // Browsers' autofill sends "key" events that aren't keyboard events.
      if (event instanceof KeyboardEvent || event instanceof MouseEvent)
        setOn(event.getModifierState("CapsLock"));
    };
    // Key up as well: a Mac reports turning Caps Lock off only there.
    const events = ["keydown", "keyup", "pointerdown"] as const;
    // Captured, so it hears keys that the typing input keeps to itself.
    for (const name of events) window.addEventListener(name, read, true);
    return () => {
      for (const name of events) window.removeEventListener(name, read, true);
    };
  }, []);
  return (
    <p
      role="status"
      className={cx(
        "pointer-events-none absolute start-1/2 bottom-full z-10 mb-8 -translate-x-1/2 rounded-full border border-warning bg-surface px-4 py-1.5 text-sm font-semibold whitespace-nowrap text-fg shadow-md transition-opacity duration-150 rtl:translate-x-1/2",
        on ? "opacity-100" : "opacity-0",
      )}
    >
      {on && (
        <>
          <span aria-hidden="true" className="me-2 text-warning">
            ⇪
          </span>
          Caps Lock is on
        </>
      )}
    </p>
  );
}
