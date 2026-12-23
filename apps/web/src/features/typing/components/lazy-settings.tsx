"use client";

import dynamic from "next/dynamic";
import { useState } from "react";

import type { QuickSettingsProps } from "./quick-settings";

const load = () => import("./quick-settings").then((module) => module.QuickSettings);
const QuickSettings = dynamic(load, { ssr: false });

/** Fetches the settings panel ahead of its first use (a pointer on its button, an idle page). */
export function preloadSettings(): void {
  void load().catch(() => undefined);
}

/**
 * The settings panel, downloaded the first time it opens. It is one of the largest parts of
 * the app and sits in every page's header, so no page waits for it to load.
 */
export function LazySettings(props: QuickSettingsProps) {
  const [used, setUsed] = useState(false);
  if (props.tab !== null && !used) setUsed(true);
  return used ? <QuickSettings {...props} /> : null;
}
