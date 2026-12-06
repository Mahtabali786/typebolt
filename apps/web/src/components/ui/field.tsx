"use client";

import { useId, useState, type ComponentProps, type ReactNode } from "react";

import { cx } from "@/lib/cx";

interface FieldProps {
  label: string;
  error?: string | undefined;
  hint?: ReactNode;
  /** Rendered at the right of the label row (e.g. "Forgot password?"). */
  aside?: ReactNode;
}

const inputClasses = (invalid: boolean) =>
  cx(
    "h-10 w-full rounded-lg border bg-surface px-3 text-sm text-fg transition-colors",
    "placeholder:text-fg-subtle focus-visible:outline-2 focus-visible:outline-offset-0",
    invalid ? "border-error focus-visible:outline-error" : "border-border hover:border-fg-subtle",
    "disabled:cursor-not-allowed disabled:opacity-60",
  );

function FieldFrame({
  id,
  label,
  error,
  hint,
  aside,
  children,
}: FieldProps & { id: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-sm font-medium">
          {label}
        </label>
        {aside}
      </div>
      {children}
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-xs text-error">
          {error}
        </p>
      ) : hint ? (
        <div id={`${id}-hint`} className="text-xs text-fg-muted">
          {hint}
        </div>
      ) : null}
    </div>
  );
}

type InputProps = Omit<ComponentProps<"input">, "id"> & FieldProps;

export function TextField({ label, error, hint, aside, className, ...props }: InputProps) {
  const id = useId();
  return (
    <FieldFrame id={id} label={label} error={error} hint={hint} aside={aside}>
      <input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
        className={cx(inputClasses(Boolean(error)), className)}
        {...props}
      />
    </FieldFrame>
  );
}

export function PasswordField({ label, error, hint, aside, ...props }: InputProps) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  return (
    <FieldFrame id={id} label={label} error={error} hint={hint} aside={aside}>
      <div className="relative">
        <input
          id={id}
          type={visible ? "text" : "password"}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
          className={cx(inputClasses(Boolean(error)), "pr-16")}
          {...props}
        />
        <button
          type="button"
          onClick={() => {
            setVisible((current) => !current);
          }}
          className="absolute inset-y-0 right-2 my-auto h-7 rounded-md px-2 text-xs font-medium text-fg-muted hover:bg-surface-muted hover:text-fg"
          aria-label={visible ? "Hide password" : "Show password"}
        >
          {visible ? "Hide" : "Show"}
        </button>
      </div>
    </FieldFrame>
  );
}

export function TextAreaField({
  label,
  error,
  hint,
  aside,
  className,
  ...props
}: Omit<ComponentProps<"textarea">, "id"> & FieldProps) {
  const id = useId();
  return (
    <FieldFrame id={id} label={label} error={error} hint={hint} aside={aside}>
      <textarea
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
        className={cx(inputClasses(Boolean(error)), "h-auto min-h-24 py-2", className)}
        {...props}
      />
    </FieldFrame>
  );
}
