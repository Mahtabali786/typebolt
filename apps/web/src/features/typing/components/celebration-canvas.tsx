"use client";

import { useEffect, useImperativeHandle, useRef, type CSSProperties, type Ref } from "react";

import {
  CelebrationStage,
  type CelebrationKind,
  type CelebrationOptions,
} from "../lib/celebrations";

export interface CelebrationHandle {
  /**
   * Plays a celebration centred on a point on screen (client pixels). `shift` returns the
   * text's current scroll offset, so the burst moves with its line.
   */
  play: (
    kind: CelebrationKind,
    at: { clientX: number; clientY: number },
    options: CelebrationOptions,
    shift?: () => number,
  ) => void;
}

/**
 * A transparent canvas laid over an area (absolutely positioned: give it a `style` with its
 * box). It never takes a click or a key; it draws only while a celebration plays.
 */
export function CelebrationCanvas({
  ref,
  style,
}: {
  ref: Ref<CelebrationHandle>;
  style: CSSProperties;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const stage = useRef<CelebrationStage | null>(null);
  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    const created = new CelebrationStage(element);
    stage.current = created;
    return () => {
      created.dispose();
      stage.current = null;
    };
  }, []);
  useImperativeHandle(
    ref,
    () => ({
      play: (kind, at, options, shift) => {
        const element = canvas.current;
        if (!element || !stage.current) return;
        const box = element.getBoundingClientRect();
        stage.current.play(
          kind,
          { x: at.clientX - box.left, y: at.clientY - box.top },
          options,
          shift,
        );
      },
    }),
    [],
  );
  return (
    <canvas
      ref={canvas}
      aria-hidden="true"
      className="pointer-events-none absolute z-20"
      style={style}
    />
  );
}
