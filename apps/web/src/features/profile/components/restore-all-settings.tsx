"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { useRestoreSettings } from "@/features/typing/hooks/use-restore-settings";

/** Below the settings menu, on every settings page: everything back to the site's defaults. */
export function RestoreAllSettings() {
  const restore = useRestoreSettings();
  const [state, setState] = useState<"idle" | "confirming" | "done">("idle");
  return (
    <div className="mt-4 flex flex-col items-start gap-2 border-t border-border pt-4">
      {state === "confirming" ? (
        <>
          <p className="text-xs text-fg-muted">
            Put the theme, test, keyboard, sounds and effects back to the site&apos;s defaults? Your
            results, profile, privacy and notifications stay as they are.
          </p>
          <div className="flex gap-2">
            <Button
              onClick={() => {
                restore();
                setState("done");
              }}
            >
              Restore
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                setState("idle");
              }}
            >
              Cancel
            </Button>
          </div>
        </>
      ) : (
        <Button
          variant="secondary"
          onClick={() => {
            setState("confirming");
          }}
        >
          Restore default settings
        </Button>
      )}
      <p role="status" className="text-xs text-fg-muted empty:hidden">
        {state === "done" && "Default settings restored."}
      </p>
    </div>
  );
}
