"use client";

import { cx } from "@/lib/cx";

interface SegmentedControlProps<T extends string> {
  label: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  /** "xs": a small one for tight toolbars. */
  size?: "sm" | "xs";
}

export function SegmentedControl<T extends string>({
  label,
  options,
  value,
  onChange,
  size = "sm",
}: SegmentedControlProps<T>) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="inline-flex rounded-lg bg-surface-muted p-0.5 select-none"
    >
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => {
              onChange(option.value);
            }}
            className={cx(
              "rounded-md font-medium transition-colors",
              size === "xs" ? "px-2 py-0.5 text-[11px]" : "px-3 py-1 text-xs",
              selected ? "bg-surface text-fg shadow-sm" : "text-fg-muted hover:text-fg",
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
