import { cx } from "@/lib/cx";

import { passwordStrength, type Strength } from "../password-strength";

const LABEL: Record<Strength, string> = {
  "too-short": "Use at least 10 characters — a short phrase works well",
  fair: "Fair — longer is stronger",
  good: "Good",
  strong: "Strong",
};
const FILLED: Record<Strength, number> = { "too-short": 1, fair: 2, good: 3, strong: 4 };

export function PasswordStrengthMeter({ password }: { password: string }) {
  if (!password) return <span>At least 10 characters. A passphrase is easiest to remember.</span>;
  const strength = passwordStrength(password);
  return (
    <span className="flex items-center gap-2">
      <span className="flex gap-1" aria-hidden="true">
        {[1, 2, 3, 4].map((step) => (
          <span
            key={step}
            className={cx(
              "h-1 w-6 rounded-full",
              step <= FILLED[strength]
                ? strength === "too-short"
                  ? "bg-error"
                  : strength === "fair"
                    ? "bg-warning"
                    : "bg-success"
                : "bg-surface-muted",
            )}
          />
        ))}
      </span>
      {LABEL[strength]}
    </span>
  );
}
