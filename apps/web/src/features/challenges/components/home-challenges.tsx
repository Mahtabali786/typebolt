"use client";

import { ButtonLink } from "@/components/ui/button";

import { ChallengeCards } from "./challenge-cards";

/** The running challenges on the home page; they are taken on /challenges. */
export function HomeChallenges() {
  return (
    <section className="mx-auto mt-14 max-w-4xl" aria-labelledby="home-challenges">
      <h2 id="home-challenges" className="mb-4 text-xl font-semibold">
        Challenges
      </h2>
      <ChallengeCards
        empty={<p className="text-sm text-fg-muted">No challenges are running right now.</p>}
        action={(challenge) => (
          <ButtonLink href="/challenges" variant="secondary">
            {challenge.progress?.passed ? "View" : "Take the challenge"}
          </ButtonLink>
        )}
      />
    </section>
  );
}
