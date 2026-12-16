"use client";

import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type RefObject,
} from "react";

import { cx } from "@/lib/cx";

/** True once the element has scrolled into view (it stays true). */
export function useInView<T extends Element>(threshold = 0.15): [RefObject<T | null>, boolean] {
  const ref = useRef<T>(null);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setShown(true);
          observer.disconnect();
        }
      },
      { threshold, rootMargin: "0px 0px -8% 0px" },
    );
    observer.observe(element);
    return () => {
      observer.disconnect();
    };
  }, [threshold]);
  return [ref, shown];
}

/** Counts from 0 up to `target` once `active`, easing out (at once with reduced motion). */
export function useCountUp(target: number, active: boolean, duration = 1200): number {
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (!active) return;
    const instant = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = instant ? 1 : Math.min(1, (now - start) / duration);
      setValue(target * (1 - (1 - t) ** 3));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [target, active, duration]);
  return value;
}

export type RevealFrom = "up" | "left" | "right" | "scale" | "row";

/**
 * Fades and slides its content in the first time it scrolls into view. `data-shown` drives
 * the CSS (academy.css, `.aj-reveal`), so descendants can animate too (the path draws itself).
 */
export function Reveal({
  from = "up",
  delay = 0,
  className,
  style,
  children,
}: {
  from?: RevealFrom;
  delay?: number;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
}) {
  const [ref, shown] = useInView<HTMLDivElement>();
  return (
    <div
      ref={ref}
      className={cx("aj-reveal", className)}
      data-from={from}
      data-shown={shown ? "" : undefined}
      style={{ ...style, "--aj-delay": `${String(delay)}ms` } as CSSProperties}
    >
      {children}
    </div>
  );
}
