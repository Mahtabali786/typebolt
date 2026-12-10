import { randomInt, randomUUID } from "node:crypto";

import { Prisma } from "../../generated/prisma/client.js";
import { prisma } from "../../services/database.js";
import { HttpError } from "../../utils/http-error.js";
import { getPlatformSettings } from "../platform/platform.service.js";
import { authRepository } from "./auth.repository.js";
import { issueTokens, toSessionUser, type AuthResult, type ClientMeta } from "./auth.service.js";

/**
 * Guest racers: someone who opens the races without an account gets one on the spot, with a
 * generated name ("SwiftFalcon") and no password. Their races are kept; registering while
 * signed in as the guest turns the same account into a full one (auth.service register).
 */

const FIRST = [
  "Swift",
  "Rapid",
  "Nimble",
  "Steady",
  "Brisk",
  "Sharp",
  "Keen",
  "Bright",
  "Calm",
  "Eager",
  "Lucky",
  "Clever",
  "Quiet",
  "Bold",
  "Sunny",
  "Snappy",
  "Zippy",
  "Agile",
  "Smooth",
  "Witty",
] as const;
const SECOND = [
  "Falcon",
  "Otter",
  "Fox",
  "Lynx",
  "Hawk",
  "Comet",
  "Typist",
  "Scribe",
  "Runner",
  "Racer",
  "Writer",
  "Keys",
  "Spark",
  "Arrow",
  "Panda",
  "Tiger",
  "Robin",
  "Heron",
  "Meteor",
  "Pilot",
] as const;

/** The placeholder email domain (`.invalid` is reserved: nothing is ever delivered there). */
export const GUEST_EMAIL_DOMAIN = "guest.typebolt.invalid";

export function guestName(): { displayName: string; username: string } {
  const displayName = `${FIRST[randomInt(0, FIRST.length)] ?? "Swift"}${SECOND[randomInt(0, SECOND.length)] ?? "Typist"}`;
  // "guest_" + name + 4 digits stays within the 24-character username limit.
  const username = `g_${displayName.toLowerCase()}_${String(randomInt(1000, 10_000))}`;
  return { displayName, username };
}

export async function startGuest(meta: ClientMeta): Promise<AuthResult> {
  if (!(await getPlatformSettings()).registrationOpen) {
    throw new HttpError(
      "FORBIDDEN",
      "New players can't join at the moment. Please try again later.",
    );
  }
  for (let tries = 0; tries < 5; tries += 1) {
    const name = guestName();
    try {
      return await prisma.$transaction(async (tx) => {
        const account = await authRepository.createGuestAccount(
          { ...name, email: `${randomUUID()}@${GUEST_EMAIL_DOMAIN}` },
          tx,
        );
        return { user: toSessionUser(account), tokens: await issueTokens(account, meta, tx) };
      });
    } catch (error) {
      // A generated username clashed: pick another.
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") continue;
      throw error;
    }
  }
  throw new HttpError("SERVICE_UNAVAILABLE", "Couldn't start a guest session, please try again");
}
