import { hash, verify } from "@node-rs/argon2";

/**
 * Argon2id (the library default algorithm) with the OWASP-recommended baseline (19 MiB memory, 2 iterations, 1 lane).
 * Parameters are encoded in each hash, so they can be raised later without breaking logins.
 */
const OPTIONS = {
  memoryCost: 19_456,
  timeCost: 2,
  parallelism: 1,
} as const;

export function hashPassword(password: string): Promise<string> {
  return hash(password, OPTIONS);
}

export async function verifyPassword(passwordHash: string, password: string): Promise<boolean> {
  try {
    return await verify(passwordHash, password);
  } catch {
    return false;
  }
}

let dummyHash: Promise<string> | undefined;

/**
 * Burns the same work as a real verification. Used when no account matches, so response
 * time does not reveal whether an email or username exists.
 */
export async function verifyAgainstDummy(password: string): Promise<false> {
  dummyHash ??= hashPassword("timing-equaliser-not-a-real-password");
  await verifyPassword(await dummyHash, password);
  return false;
}
