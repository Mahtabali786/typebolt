"use client";

import type { ComponentProps } from "react";

import { cx } from "@/lib/cx";

interface SelectProps<T extends string> extends Omit<
  ComponentProps<"select">,
  "onChange" | "value"
> {
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
}

export function Select<T extends string>({
  value,
  options,
  onChange,
  className,
  ...props
}: SelectProps<T>) {
  return (
    <select
      value={value}
      onChange={(event) => {
        onChange(event.target.value as T);
      }}
      className={cx(
        "h-9 rounded-lg border border-border bg-surface px-2.5 text-sm text-fg hover:border-fg-subtle",
        className,
      )}
      {...props}
    >
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );
}
