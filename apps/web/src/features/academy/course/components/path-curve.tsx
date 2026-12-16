"use client";

import { useEffect, useRef, type RefObject } from "react";

import { curvePath, curveSegments, lengthAtY, type CurvePoint } from "../lib/curve";

const SVG = "http://www.w3.org/2000/svg";

interface Stop extends CurvePoint {
  lit: boolean;
}

interface Branch {
  element: SVGPathElement;
  /** How far along the curve its node is: it lights once the drawing gets there. */
  at: number;
  lit: boolean;
}

/** Where the path's pieces sit inside the container: the start, stage titles, nodes, the end. */
function measureStops(container: HTMLElement): { stops: Stop[]; width: number; height: number } {
  const box = container.getBoundingClientRect();
  const width = box.width;
  const stops: Stop[] = [{ x: width * 0.14, y: 0, lit: true }];
  for (const element of container.querySelectorAll<HTMLElement>(
    ".aj-stage-head, .aj-node, .aj-final-card",
  )) {
    const rect = element.getBoundingClientRect();
    const top = rect.top - box.top;
    if (element.classList.contains("aj-node")) {
      stops.push({
        x: rect.left - box.left + rect.width / 2,
        y: top + rect.height / 2,
        lit: element.hasAttribute("data-lit"),
      });
    } else if (element.classList.contains("aj-stage-head")) {
      stops.push({
        x: width / 2,
        y: top + rect.height * 0.55,
        lit: element.closest(".aj-stage")?.hasAttribute("data-reached") ?? false,
      });
    } else {
      stops.push({ x: width / 2, y: top, lit: element.hasAttribute("data-done") });
    }
  }
  return { stops, width, height: box.height };
}

/**
 * The learning path's line: one smooth curve from under the heading through every lesson
 * node to the final card, measured from the page so it always meets the nodes. The lit part
 * (as far as the learner has got) draws itself down as the page scrolls. Wide screens only:
 * on phones the path is a straight rail drawn in CSS.
 */
export function PathCurve({
  containerRef,
  version,
}: {
  containerRef: RefObject<HTMLElement | null>;
  /** Changes when progress changes, to measure again. */
  version: string;
}) {
  const svgRef = useRef<SVGSVGElement>(null);
  const baseRef = useRef<SVGPathElement>(null);
  const glowRef = useRef<SVGPathElement>(null);
  const litRef = useRef<SVGPathElement>(null);
  const measureRef = useRef<SVGPathElement>(null);
  const branchesRef = useRef<SVGGElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    const svg = svgRef.current;
    const base = baseRef.current;
    const glow = glowRef.current;
    const lit = litRef.current;
    const measure = measureRef.current;
    const group = branchesRef.current;
    if (!container || !svg || !base || !glow || !lit || !measure || !group) return;

    const wide = window.matchMedia("(min-width: 1024px)");
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    let stops: Stop[] = [];
    let lengths: number[] = [];
    let litLength = 0;
    let total = 0;
    let branches: Branch[] = [];
    let drawn = 0;
    let target = 0;
    let frame = 0;

    const paint = () => {
      const dash = `${String(drawn)} ${String(total + 10)}`;
      lit.style.strokeDasharray = dash;
      glow.style.strokeDasharray = dash;
      for (const branch of branches) {
        branch.element.classList.toggle("aj-branch-drawn", branch.lit && drawn >= branch.at - 1);
      }
    };

    const tick = () => {
      drawn += (target - drawn) * 0.12;
      if (Math.abs(target - drawn) < 0.5) drawn = target;
      paint();
      frame = drawn === target ? 0 : requestAnimationFrame(tick);
    };

    const aim = () => {
      if (stops.length < 2) return;
      // Drawn down to three quarters of the way down the screen, never past the learner.
      const reach = window.innerHeight * 0.78 - container.getBoundingClientRect().top;
      target = Math.min(litLength, lengthAtY(stops, lengths, reach));
      if (still.matches) {
        drawn = litLength;
        target = litLength;
        paint();
        return;
      }
      if (!frame) frame = requestAnimationFrame(tick);
    };

    const build = () => {
      if (!wide.matches) {
        svg.style.display = "none";
        return;
      }
      svg.style.display = "";
      const measured = measureStops(container);
      stops = measured.stops;
      svg.setAttribute(
        "viewBox",
        `0 0 ${String(measured.width)} ${String(Math.max(1, measured.height))}`,
      );
      const d = curvePath(stops);
      base.setAttribute("d", d);
      glow.setAttribute("d", d);
      lit.setAttribute("d", d);
      lengths = curveSegments(stops).map((segment) => {
        measure.setAttribute("d", segment);
        return measure.getTotalLength();
      });
      total = lengths.reduce((sum, length) => sum + length, 0);
      // Lit as far as the first stop the learner hasn't reached.
      const firstDark = stops.findIndex((stop) => !stop.lit);
      litLength =
        firstDark === -1
          ? total
          : lengths.slice(0, Math.max(0, firstDark - 1)).reduce((a, b) => a + b, 0);

      // Branches: from each node out to the edge of the card on either side.
      group.replaceChildren();
      branches = [];
      const box = container.getBoundingClientRect();
      for (const spine of container.querySelectorAll<HTMLElement>(".aj-spine")) {
        const node = spine.querySelector(".aj-node");
        if (!node) continue;
        const rect = spine.getBoundingClientRect();
        const dot = node.getBoundingClientRect();
        const x = dot.left - box.left + dot.width / 2;
        const y = dot.top - box.top + dot.height / 2;
        const at = lengthAtY(stops, lengths, y);
        const sides: [number, boolean][] = [[rect.left - box.left, spine.hasAttribute("data-lit")]];
        if (spine.hasAttribute("data-right")) {
          sides.push([rect.right - box.left, spine.hasAttribute("data-right-lit")]);
        }
        for (const [edge, isLit] of sides) {
          const element = document.createElementNS(SVG, "path");
          element.setAttribute("d", `M${String(x)} ${String(y)}H${String(edge)}`);
          element.setAttribute("class", "aj-branch");
          group.append(element);
          branches.push({ element, at, lit: isLit });
        }
      }
      drawn = Math.min(drawn, litLength);
      paint();
      aim();
    };

    build();
    const observer = new ResizeObserver(build);
    observer.observe(container);
    window.addEventListener("scroll", aim, { passive: true });
    window.addEventListener("resize", aim);
    wide.addEventListener("change", build);
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", aim);
      window.removeEventListener("resize", aim);
      wide.removeEventListener("change", build);
      cancelAnimationFrame(frame);
    };
  }, [containerRef, version]);

  return (
    <svg ref={svgRef} className="aj-curve" preserveAspectRatio="none" aria-hidden="true">
      <path ref={measureRef} className="aj-curve-measure" />
      <path ref={baseRef} className="aj-curve-base" />
      <g ref={branchesRef} />
      <path ref={glowRef} className="aj-curve-glow" />
      <path ref={litRef} className="aj-curve-lit" />
    </svg>
  );
}
