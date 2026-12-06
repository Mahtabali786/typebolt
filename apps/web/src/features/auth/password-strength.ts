import { PASSWORD_RULES } from "@typinglab/shared";

export type Strength = "too-short" | "fair" | "good" | "strong";

/**
 * Guidance only (the server enforces the real rule: length). Rewards length and variety,
 * in line with NIST advice to prefer long passphrases over composition rules.
 */
export function passwordStrength(password: string): Strength {
  if (password.length < PASSWORD_RULES.min) return "too-short";
  const classes = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((re) => re.test(password)).length;
  if (password.length >= 16 || (password.length >= 12 && classes >= 3)) return "strong";
  if (password.length >= 12 || classes >= 3) return "good";
  return "fair";
}
