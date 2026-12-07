"use client";

import { usePlatform } from "../api";

/** The announcement staff set in the admin settings, if any. */
export function AnnouncementBanner() {
  const platform = usePlatform();
  const text = platform.data?.announcement;
  if (!text) return null;
  return (
    <div
      role="status"
      className="border-y border-accent/20 bg-accent-soft px-6 py-2 text-center text-sm"
    >
      {text}
    </div>
  );
}
