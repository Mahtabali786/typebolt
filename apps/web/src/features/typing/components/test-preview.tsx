"use client";

import {
  buildTest,
  DEFAULT_TYPING_DISPLAY,
  describeSetup,
  type TestSetup,
} from "@typinglab/shared";
import type { ReactNode } from "react";

import { Spinner } from "@/components/ui/spinner";

import { previewSeedAt, previewSetup } from "../lib/preview";
import { LiveStats, ProgressLine } from "./live-stats";
import { FULLSCREEN, GEAR, IconButton, PillButton, ShortcutHints } from "./test-chrome";
import { TestToolbar } from "./test-toolbar";
import { TypingStage } from "./typing-stage";

const nothing = () => undefined;

/**
 * The test as a first visitor will see it, on the page before its code has loaded: the same
 * parts in the same places, so the real test takes over without anything moving. Not usable
 * yet, and so hidden from keyboards and screen readers. `children` is the text
 * (preview-text.tsx); without one, or for a returning visitor, only the space is kept.
 */
export function TestPreview({
  preset,
  page,
  children,
}: {
  preset?: Partial<TestSetup>;
  page: boolean;
  children: ReactNode;
}) {
  const setup = previewSetup(preset);
  const look = DEFAULT_TYPING_DISPLAY;
  const { engine, setup: built } = buildTest(setup, previewSeedAt(0));
  return (
    // The inline script marks it "shown" before React starts.
    <div data-test-preview="" suppressHydrationWarning className="relative">
      <p role="status" className="test-preview-wait text-fg-muted">
        <Spinner className="mr-2" /> Preparing your test…
      </p>
      <div inert className="test-preview-content">
        <TypingStage display={look} motion={null} bare={page}>
          <div className="flex flex-col gap-4 short:gap-2.5">
            <TestToolbar
              setup={setup}
              onChange={nothing}
              trailing={
                <IconButton label={page ? "Fullscreen" : "Settings"} onClick={nothing}>
                  {page ? <path d={FULLSCREEN} /> : GEAR}
                </IconButton>
              }
            />
            <div className="flex flex-col gap-3">
              <LiveStats
                display={look}
                timer={
                  setup.mode === "time"
                    ? { kind: "seconds", value: setup.seconds }
                    : { kind: "words", done: 0, total: engine.text.split(/\s+/).length }
                }
                wpm={null}
                accuracy={null}
                streak={0}
                motion={null}
              />
              {look.showProgress && <ProgressLine progress={0} motion={null} />}
            </div>
            <div className="relative w-full">{children}</div>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <PillButton onClick={nothing} icon="↻" hint="Restart with new text (Tab)">
                New test
              </PillButton>
              <PillButton onClick={nothing} icon="⟲" hint="Retry the same text (Shift+Tab)">
                Retry
              </PillButton>
              <span className="hidden text-xs text-fg-muted sm:inline">{describeSetup(built)}</span>
            </div>
            <p className="-my-3 h-5" />
            <ShortcutHints />
          </div>
        </TypingStage>
      </div>
    </div>
  );
}
