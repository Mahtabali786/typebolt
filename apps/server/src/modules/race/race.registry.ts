import { randomInt } from "node:crypto";

import { isLobbyState, ROOM_CODE_ALPHABET, type LanguageCode } from "@typinglab/shared";

import type { RaceRoom } from "./race.room.js";

/**
 * Live rooms of this server process, indexed by code, by player and by issued attempt.
 *
 * Ephemeral room state is held in memory: one API instance is the supported deployment
 * for the first version, and timers must run where the room lives. Scaling out means
 * moving these maps behind the same methods into Redis (rooms as hashes, indexes as keys)
 * with each room owned by one instance (docs/MULTIPLAYER.md §6).
 */
export class RoomRegistry {
  private readonly rooms = new Map<string, RaceRoom>();
  private readonly byUser = new Map<string, string>();
  private readonly byAttempt = new Map<string, string>();

  newCode(): string {
    for (;;) {
      const code = Array.from(
        { length: 6 },
        () => ROOM_CODE_ALPHABET[randomInt(ROOM_CODE_ALPHABET.length)],
      ).join("");
      if (!this.rooms.has(code)) return code;
    }
  }

  add(room: RaceRoom): void {
    this.rooms.set(room.code, room);
  }

  get(code: string): RaceRoom | undefined {
    return this.rooms.get(code);
  }

  /** The room a user is seated in (not one they left). */
  roomOf(userId: string): RaceRoom | undefined {
    const code = this.byUser.get(userId);
    const room = code ? this.rooms.get(code) : undefined;
    return room?.has(userId) ? room : undefined;
  }

  seat(userId: string, code: string): void {
    this.byUser.set(userId, code);
  }

  unseat(userId: string, code: string): void {
    if (this.byUser.get(userId) === code) this.byUser.delete(userId);
  }

  trackAttempt(attemptId: string, code: string): void {
    this.byAttempt.set(attemptId, code);
  }

  untrackAttempt(attemptId: string | null): void {
    if (attemptId) this.byAttempt.delete(attemptId);
  }

  roomOfAttempt(attemptId: string): RaceRoom | undefined {
    const code = this.byAttempt.get(attemptId);
    return code ? this.rooms.get(code) : undefined;
  }

  /**
   * An open public room in the language with a free seat, oldest first: waiting, or counting
   * down with time left to join.
   */
  findOpenPublic(language: LanguageCode, now: number): RaceRoom | undefined {
    return [...this.rooms.values()]
      .filter(
        (room) =>
          room.visibility === "PUBLIC" &&
          room.isOpen(now) &&
          room.settings.language === language &&
          !room.isFull(),
      )
      .sort((a, b) => a.touchedAt - b.touchedAt)[0];
  }

  publicRooms(): RaceRoom[] {
    return [...this.rooms.values()].filter(
      (room) => room.visibility === "PUBLIC" && isLobbyState(room.state),
    );
  }

  /** Public and link-only rooms players can still join (the lobby's "Join now" list). */
  waitingRooms(now: number): RaceRoom[] {
    return [...this.rooms.values()]
      .filter((room) => room.visibility !== "MATCH" && room.isOpen(now))
      .sort((a, b) => a.touchedAt - b.touchedAt);
  }

  /** Public and link-only races under way (listed in the lobby, closed to joiners). */
  racingRooms(): RaceRoom[] {
    return [...this.rooms.values()]
      .filter(
        (room) => room.visibility !== "MATCH" && !room.practice && room.state === "IN_PROGRESS",
      )
      .sort((a, b) => a.touchedAt - b.touchedAt);
  }

  all(): RaceRoom[] {
    return [...this.rooms.values()];
  }

  remove(room: RaceRoom): void {
    room.clearTimers();
    this.rooms.delete(room.code);
    for (const player of room.players.values()) {
      this.unseat(player.userId, room.code);
      if (player.attemptId) this.byAttempt.delete(player.attemptId);
    }
  }
}
