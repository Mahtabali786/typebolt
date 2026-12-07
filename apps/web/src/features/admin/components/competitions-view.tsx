"use client";

import { COMPETITION_STATUSES, COMPETITION_TYPES, hasPermission } from "@typinglab/shared";
import { useState } from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { useAuth } from "@/features/auth/api";
import { errorMessage } from "@/lib/api-client";

import { useCancelRoom, useCompetitions, useLiveRooms } from "../api";
import { ConfirmForm } from "./confirm-form";
import { formatDateTime, PageTitle, Pager, Panel, StatusBadge } from "./ui";

const lower = (value: string) => value.toLowerCase().replaceAll("_", " ");

function LiveRooms() {
  const { user } = useAuth();
  const canCancel = user ? hasPermission(user.role, "competitions.manage") : false;
  const rooms = useLiveRooms();
  const cancel = useCancelRoom();
  const [cancelling, setCancelling] = useState<string | null>(null);

  if (rooms.isPending) return <Spinner />;
  if (rooms.error) return <Alert tone="error">{errorMessage(rooms.error)}</Alert>;
  if (rooms.data.length === 0)
    return <p className="text-sm text-fg-muted">No live rooms right now.</p>;
  return (
    <div className="flex flex-col gap-3">
      <table className="w-full text-sm">
        <thead className="text-xs text-fg-muted">
          <tr>
            <th className="py-1.5 text-start font-medium">Room</th>
            <th className="py-1.5 text-start font-medium">State</th>
            <th className="py-1.5 text-start font-medium">Players</th>
            <th className="py-1.5 text-end font-medium">Idle</th>
            <th />
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {rooms.data.map((room) => (
            <tr key={room.code}>
              <td className="py-1.5 font-mono">
                {room.code}{" "}
                <span className="font-sans text-xs text-fg-muted">
                  {lower(room.visibility)} · {room.language}
                </span>
              </td>
              <td className="py-1.5">{lower(room.state)}</td>
              <td className="py-1.5 text-xs">
                {room.players
                  .map((player) => `@${player.username}${player.connected ? "" : " (away)"}`)
                  .join(", ")}{" "}
                <span className="text-fg-subtle">
                  {room.players.length}/{room.maxPlayers}
                </span>
              </td>
              <td className="py-1.5 text-end tabular-nums">{room.idleSeconds} s</td>
              <td className="py-1.5 text-end">
                {canCancel && (
                  <Button
                    variant="ghost"
                    className="h-7 text-xs text-error"
                    onClick={() => {
                      setCancelling(room.code);
                    }}
                  >
                    Cancel
                  </Button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {cancelling && (
        <ConfirmForm
          title={`Cancel room ${cancelling}`}
          description="Everyone in the room sees that a moderator cancelled it. Nothing is stored for the race."
          confirmText={cancelling}
          actionLabel="Cancel room"
          danger
          pending={cancel.isPending}
          error={cancel.error}
          onCancel={() => {
            setCancelling(null);
            cancel.reset();
          }}
          onSubmit={({ reason }) => {
            cancel.mutate(
              { code: cancelling, reason },
              {
                onSuccess: () => {
                  setCancelling(null);
                },
              },
            );
          }}
        />
      )}
    </div>
  );
}

/** Live rooms on this server and the stored competition history. */
export function CompetitionsView() {
  const [status, setStatus] = useState("");
  const [type, setType] = useState("");
  const [player, setPlayer] = useState("");
  const [page, setPage] = useState(1);
  const history = useCompetitions({ status, type, player: player.trim(), page, pageSize: 20 });

  return (
    <div className="flex flex-col gap-5">
      <PageTitle title="Competitions" description="Live rooms refresh every few seconds." />
      <Panel title="Live rooms">
        <LiveRooms />
      </Panel>
      <Panel title="History">
        <div className="mb-3 flex flex-wrap gap-2">
          <Select
            aria-label="Status"
            value={status}
            options={[
              { value: "", label: "Any status" },
              ...COMPETITION_STATUSES.map((value) => ({ value, label: lower(value) })),
            ]}
            onChange={(value) => {
              setStatus(value);
              setPage(1);
            }}
          />
          <Select
            aria-label="Type"
            value={type}
            options={[
              { value: "", label: "Any type" },
              ...COMPETITION_TYPES.map((value) => ({ value, label: lower(value) })),
            ]}
            onChange={(value) => {
              setType(value);
              setPage(1);
            }}
          />
          <input
            type="search"
            aria-label="Player username"
            placeholder="Player username"
            className="h-9 rounded-lg border border-border bg-surface px-3 text-sm"
            value={player}
            onChange={(event) => {
              setPlayer(event.target.value);
              setPage(1);
            }}
          />
        </div>
        {history.isPending ? (
          <Spinner />
        ) : history.error ? (
          <Alert tone="error">{errorMessage(history.error)}</Alert>
        ) : (
          <>
            <table className="w-full text-sm">
              <thead className="text-xs text-fg-muted">
                <tr>
                  <th className="py-1.5 text-start font-medium">Created</th>
                  <th className="py-1.5 text-start font-medium">Type</th>
                  <th className="py-1.5 text-start font-medium">Status</th>
                  <th className="py-1.5 text-end font-medium">Players</th>
                  <th className="py-1.5 ps-4 text-start font-medium">Winner</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {history.data.items.map((race) => (
                  <tr key={race.id}>
                    <td className="py-1.5 text-fg-muted">{formatDateTime(race.createdAt)}</td>
                    <td className="py-1.5">
                      {lower(race.type)}{" "}
                      {race.rated && <span className="text-xs text-accent">rated</span>}
                    </td>
                    <td className="py-1.5">
                      <StatusBadge
                        value={race.status}
                        tone={
                          race.status === "COMPLETED"
                            ? "ok"
                            : race.status === "CANCELLED"
                              ? "muted"
                              : "warn"
                        }
                      />
                    </td>
                    <td className="py-1.5 text-end tabular-nums">{race.players}</td>
                    <td className="py-1.5 ps-4">{race.winner ? `@${race.winner}` : "–"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Pager pagination={history.data.pagination} page={page} onPage={setPage} />
          </>
        )}
      </Panel>
    </div>
  );
}
