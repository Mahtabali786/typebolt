"use client";

import {
  ACHIEVEMENT_GROUPS,
  COSMETICS,
  EMPTY_SHOWCASE,
  LEVEL_THRESHOLDS,
  levelInfo,
  MAX_FEATURED,
  RANKS,
  RARITIES,
  rankStartLevel,
  type CosmeticSlot,
  type Rarity,
  type Showcase,
} from "@typinglab/shared";
import Link from "next/link";
import { useMemo, useState } from "react";

import { Alert } from "@/components/ui/alert";
import { Button, ButtonLink } from "@/components/ui/button";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Spinner } from "@/components/ui/spinner";
import { Toggle } from "@/components/ui/toggle";
import { useAuth } from "@/features/auth/api";
import { ChallengeCards } from "@/features/challenges/components/challenge-cards";
import { criteriaText } from "@/features/challenges/lib/format";
import { errorMessage } from "@/lib/api-client";
import { cx } from "@/lib/cx";

import { useProgression, useSaveShowcase } from "../api";
import { RARITY_LABEL, RARITY_TONE } from "../lib/palette";
import {
  isUnlocked,
  nextReward,
  remaining,
  rewardItems,
  share,
  type RewardItem,
} from "../lib/rewards";
import { useSeenRewards } from "../lib/seen";
import { Collectibles } from "./collectibles";
import { Banner, FramedAvatar, RankInsignia, rankRarity, TitlePlate } from "./flair";
import { RewardArt } from "./reward-art";
import { RewardCard } from "./reward-card";
import { RewardDialog } from "./reward-dialog";

type KindFilter = "all" | "badge" | "trophy" | "medal";
const KINDS: readonly { value: KindFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "badge", label: "Badges" },
  { value: "trophy", label: "Trophies" },
  { value: "medal", label: "Medals" },
];

/**
 * The achievement gallery: level and rank with the way to the next, the next reward, the
 * rank ladder, every badge, trophy and medal by discipline, collectibles to wear, and this
 * period's challenges. Signed out, everything is shown locked as a preview.
 */
export function AchievementGallery() {
  const { isAuthenticated, isLoading, user } = useAuth();
  const progression = useProgression();
  if (isLoading || (isAuthenticated && progression.isPending)) return <Spinner />;
  if (isAuthenticated && progression.error) {
    return <Alert tone="error">{errorMessage(progression.error)}</Alert>;
  }
  const data = isAuthenticated ? (progression.data ?? null) : null;
  return (
    <GalleryBody
      key={data ? "mine" : "guest"}
      xp={data?.xp ?? 0}
      streakDays={data?.streakDays ?? 0}
      items={rewardItems(data?.achievements ?? null)}
      showcase={data?.showcase ?? EMPTY_SHOWCASE}
      signedIn={data !== null}
      name={user?.displayName ?? "You"}
      avatarUrl={user?.avatarUrl ?? null}
    />
  );
}

function GalleryBody({
  xp,
  streakDays,
  items,
  showcase,
  signedIn,
  name,
  avatarUrl,
}: {
  xp: number;
  streakDays: number;
  items: RewardItem[];
  showcase: Showcase;
  signedIn: boolean;
  name: string;
  avatarUrl: string | null;
}) {
  const info = levelInfo(xp);
  const unlocked = useMemo(
    () => new Set(items.filter(isUnlocked).map((item) => item.def.code)),
    [items],
  );
  const fresh = useSeenRewards(signedIn ? [...unlocked] : []);
  const [kind, setKind] = useState<KindFilter>("all");
  const [rarity, setRarity] = useState<Rarity | null>(null);
  const [onlyUnlocked, setOnlyUnlocked] = useState(false);
  const [open, setOpen] = useState<RewardItem | null>(null);
  const [draft, setDraft] = useState<Showcase>(showcase);
  const save = useSaveShowcase();
  const dirty = JSON.stringify(draft) !== JSON.stringify(showcase);

  const visible = items.filter(
    (item) =>
      (kind === "all" ||
        item.def.kind === kind ||
        (kind === "trophy" && item.def.kind === "crown")) &&
      (rarity === null || item.def.rarity === rarity) &&
      (!onlyUnlocked || isUnlocked(item)),
  );
  const next = nextReward(items);
  const pick = (slot: CosmeticSlot, id: string | null) => {
    setDraft((current) => ({ ...current, [slot]: id }));
  };
  const feature = (code: string, on: boolean) => {
    const featured = on
      ? [...draft.featured.filter((entry) => entry !== code), code].slice(0, MAX_FEATURED)
      : draft.featured.filter((entry) => entry !== code);
    const updated = { ...draft, featured };
    setDraft(updated);
    save.mutate(updated);
  };

  return (
    <div className="flex flex-col gap-10">
      <Banner id={draft.banner} className="p-5 sm:p-7">
        <div className="grid gap-6 lg:grid-cols-[1fr_20rem] lg:items-center">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
            <RankInsignia level={info.level} size={112} />
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-xs font-bold tracking-widest text-fg-muted uppercase">
                  Level {info.level}
                </p>
                <TitlePlate id={draft.title} />
              </div>
              <h2
                className="text-3xl font-bold tracking-tight"
                style={{ color: RARITY_TONE[rankRarity(info.level)].base }}
              >
                {info.label}
              </h2>
              <div
                className="rw-xp"
                role="progressbar"
                aria-label="Progress to the next level"
                aria-valuemin={0}
                aria-valuemax={info.levelSpan ?? 1}
                aria-valuenow={info.intoLevel}
              >
                <span style={{ width: `${String(Math.max(2, info.progress * 100))}%` }} />
              </div>
              <p className="flex flex-wrap justify-between gap-x-4 gap-y-1 text-sm text-fg-muted">
                <span>
                  <span className="font-semibold text-fg tabular-nums">{xp.toLocaleString()}</span>{" "}
                  XP
                  {info.toNext !== null && (
                    <>
                      {" "}
                      · <span className="tabular-nums">{info.toNext.toLocaleString()}</span> to
                      level {info.level + 1}
                    </>
                  )}
                </span>
                <span>
                  {signedIn ? (
                    <>
                      🔥 <span className="font-semibold text-fg tabular-nums">{streakDays}</span>
                      -day streak ·{" "}
                      <span className="font-semibold text-fg tabular-nums">{unlocked.size}</span>/
                      {items.length} rewards
                    </>
                  ) : (
                    "Sign in to start earning XP"
                  )}
                </span>
              </p>
            </div>
          </div>
          <NextReward item={next} signedIn={signedIn} onOpen={setOpen} />
        </div>
      </Banner>

      <Section title="Ranks" hint="Earn XP from every verified test, race, challenge and reward.">
        <RankLadder level={info.level} />
      </Section>

      <Section title="Rewards" hint="Only verified results count. Tap a reward to see it up close.">
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <SegmentedControl
              label="Reward type"
              options={KINDS}
              value={kind}
              onChange={setKind}
              size="sm"
            />
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Rarity">
              {RARITIES.map((entry) => (
                <button
                  key={entry}
                  type="button"
                  aria-pressed={rarity === entry}
                  onClick={() => {
                    setRarity(rarity === entry ? null : entry);
                  }}
                  className={cx(
                    "rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors",
                    rarity === entry
                      ? "text-accent-fg"
                      : "border-border text-fg-muted hover:text-fg",
                  )}
                  style={
                    rarity === entry
                      ? {
                          background: RARITY_TONE[entry].base,
                          borderColor: RARITY_TONE[entry].base,
                        }
                      : { color: undefined }
                  }
                >
                  <span
                    aria-hidden="true"
                    className="me-1 inline-block size-2 rounded-full"
                    style={{ background: RARITY_TONE[entry].base }}
                  />
                  {RARITY_LABEL[entry]}
                </button>
              ))}
            </div>
            {signedIn && (
              <div className="ms-auto flex items-center gap-2 text-sm text-fg-muted">
                <span aria-hidden="true">Unlocked only</span>
                <Toggle label="Unlocked only" checked={onlyUnlocked} onChange={setOnlyUnlocked} />
              </div>
            )}
          </div>
          {ACHIEVEMENT_GROUPS.map((group) => {
            const inGroup = visible.filter((item) => item.def.group === group.id);
            if (inGroup.length === 0) return null;
            const done = items.filter(
              (item) => item.def.group === group.id && isUnlocked(item),
            ).length;
            const all = items.filter((item) => item.def.group === group.id).length;
            return (
              <section
                key={group.id}
                aria-labelledby={`group-${group.id}`}
                className="flex flex-col gap-3"
              >
                <h3
                  id={`group-${group.id}`}
                  className="flex items-baseline gap-2 text-base font-semibold"
                >
                  {group.label}
                  <span className="text-xs font-normal text-fg-muted tabular-nums">
                    {done}/{all}
                  </span>
                </h3>
                <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
                  {inGroup.map((item) => (
                    <li key={item.def.code}>
                      <RewardCard
                        item={item}
                        isNew={fresh.has(item.def.code)}
                        featured={draft.featured.includes(item.def.code)}
                        onOpen={() => {
                          setOpen(item);
                        }}
                      />
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
          {visible.length === 0 && (
            <p className="text-sm text-fg-muted">Nothing matches these filters yet.</p>
          )}
        </div>
      </Section>

      <Section
        title="Collectibles"
        hint="Titles, frames, avatars and banners for your profile, earned by levelling up and unlocking rewards."
      >
        <div className="flex flex-col gap-4">
          {signedIn && (
            <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-border p-4">
              <FramedAvatar name={name} url={avatarUrl} showcase={draft} size={56} />
              <div className="flex min-w-0 flex-col gap-1">
                <span className="font-semibold">{name}</span>
                <TitlePlate id={draft.title} />
              </div>
              <div className="ms-auto flex items-center gap-2">
                {save.error && (
                  <span className="text-sm text-error">{errorMessage(save.error)}</span>
                )}
                {dirty && (
                  <Button
                    variant="ghost"
                    onClick={() => {
                      setDraft(showcase);
                    }}
                  >
                    Reset
                  </Button>
                )}
                <Button
                  disabled={!dirty}
                  pending={save.isPending}
                  onClick={() => {
                    save.mutate(draft);
                  }}
                >
                  {dirty ? "Save look" : "Saved"}
                </Button>
              </div>
            </div>
          )}
          <Collectibles
            level={info.level}
            unlocked={unlocked}
            draft={draft}
            name={name}
            editable={signedIn}
            onPick={pick}
          />
        </div>
      </Section>

      <Section
        title="This period's challenges"
        hint="Pass daily and weekly challenges for bonus XP and exclusive medals, frames and banners."
      >
        <ChallengeCards
          action={(challenge) => (
            <ButtonLink href="/challenges" variant="secondary" className="h-9 text-sm">
              Play · {criteriaText(challenge.criteria)}
            </ButtonLink>
          )}
          empty={
            <p className="text-sm text-fg-muted">
              No challenge is running right now.{" "}
              <Link href="/challenges" className="text-accent hover:underline">
                See challenges
              </Link>
            </p>
          }
        />
      </Section>

      {!signedIn && (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-border p-6 text-center">
          <p className="text-lg font-semibold">Start collecting</p>
          <p className="max-w-prose text-sm text-fg-muted">
            Create a free account and every verified test earns XP towards your next rank, badge and
            trophy.
          </p>
          <div className="flex gap-2">
            <ButtonLink href="/signup?next=/achievements">Get started</ButtonLink>
            <ButtonLink href="/login?next=/achievements" variant="secondary">
              Sign in
            </ButtonLink>
          </div>
        </div>
      )}

      {open && (
        <RewardDialog
          item={open}
          featured={draft.featured.includes(open.def.code)}
          featuredCount={draft.featured.length}
          canFeature={signedIn}
          onFeature={(on) => {
            feature(open.def.code, on);
          }}
          onClose={() => {
            setOpen(null);
          }}
        />
      )}
    </div>
  );
}

function Section({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-4">
      <div>
        <h2 className="text-xl font-bold tracking-tight">{title}</h2>
        {hint && <p className="text-sm text-fg-muted">{hint}</p>}
      </div>
      {children}
    </section>
  );
}

/** The reward the player is closest to. */
function NextReward({
  item,
  signedIn,
  onOpen,
}: {
  item: RewardItem | null;
  signedIn: boolean;
  onOpen: (item: RewardItem) => void;
}) {
  if (!item) {
    return (
      <div className="rounded-2xl border border-border bg-surface/80 p-4 text-sm">
        Every reward collected. Legendary.
      </div>
    );
  }
  const tone = RARITY_TONE[item.def.rarity];
  return (
    <button
      type="button"
      onClick={() => {
        onOpen(item);
      }}
      className="rw-card flex items-center gap-3 rounded-2xl border border-border bg-surface/85 p-3 text-start backdrop-blur"
      style={{ ["--rw-glow" as string]: tone.glow }}
    >
      <RewardArt art={item.def} group={item.def.group} locked size={64} />
      <span className="flex min-w-0 flex-col gap-1">
        <span className="text-[11px] font-bold tracking-widest text-fg-muted uppercase">
          {signedIn ? "Next reward" : "Your first reward"}
        </span>
        <span className="font-semibold">{item.def.name}</span>
        {share(item) > 0 && (
          <span className="block h-1.5 overflow-hidden rounded-full bg-surface-muted">
            <span
              className="block h-full rounded-full"
              style={{ width: `${String(share(item) * 100)}%`, background: tone.base }}
            />
          </span>
        )}
        <span className="text-xs text-fg-muted">{remaining(item)}</span>
      </span>
    </button>
  );
}

/** Six ranks of five levels, with the player's place on the ladder. */
function RankLadder({ level }: { level: number }) {
  return (
    <ol className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
      {RANKS.map((rank) => {
        const start = rankStartLevel(rank.id);
        const reached = level >= start;
        const current = reached && level < start + 5;
        const perks = COSMETICS.filter(
          (cosmetic) => "level" in cosmetic.unlock && cosmetic.unlock.level === start && start > 1,
        );
        return (
          <li
            key={rank.id}
            aria-current={current ? "step" : undefined}
            className={cx(
              "flex flex-col items-center gap-1.5 rounded-2xl border p-3 text-center",
              current ? "border-accent ring-2 ring-accent/25" : "border-border",
            )}
          >
            <RewardArt
              art={{
                kind: "badge",
                rarity: rankRarity(start),
                glyph: "chevrons",
                mark: String(start),
              }}
              group="ranks"
              locked={!reached}
              size={64}
            />
            <span className={cx("text-sm font-semibold", !reached && "text-fg-muted")}>
              {rank.name}
            </span>
            <span className="text-[11px] text-fg-subtle tabular-nums">
              Levels {start}–{start + 4} · {(LEVEL_THRESHOLDS[start - 1] ?? 0).toLocaleString()} XP
            </span>
            {perks.length > 0 && (
              <span className="text-[11px] text-fg-muted">
                Unlocks {perks.map((perk) => perk.name).join(", ")}
              </span>
            )}
          </li>
        );
      })}
    </ol>
  );
}
