import type { ReactNode } from "react";

import { cx } from "@/lib/cx";

const TONES = {
  error: "border-error/30 bg-error/8 text-error",
  success: "border-success/30 bg-success/8 text-success",
  info: "border-accent/25 bg-accent-soft text-fg",
} as const;

export function Alert({ tone, children }: { tone: keyof typeof TONES; children: ReactNode }) {
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cx("rounded-lg border px-3 py-2.5 text-sm", TONES[tone])}
    >
      {children}
    </div>
  );
}
