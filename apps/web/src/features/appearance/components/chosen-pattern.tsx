"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

import { patternLayer } from "@/features/typing/lib/themes";
import { useTypingPreferences } from "@/features/typing/hooks/use-typing-preferences";

/**
 * The background pattern chosen in the settings (mesh, contour, dots…), behind every page,
 * like the theme: mounted once for the whole app, over the whole window in <body>.
 */
export function ChosenPattern() {
  const { preferences } = useTypingPreferences();
  const [body, setBody] = useState<HTMLElement | null>(null);
  useEffect(() => {
    queueMicrotask(() => {
      setBody(document.body);
    });
  }, []);
  const pattern = patternLayer(preferences.display);
  if (!pattern || !body) return null;
  return createPortal(
    <div aria-hidden="true" className="tl-backdrop tl-backdrop-fixed" style={pattern.style}>
      <div className="tl-pattern" data-pattern={pattern.pattern} />
    </div>,
    body,
  );
}
