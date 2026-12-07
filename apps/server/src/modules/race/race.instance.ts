import type { RaceService } from "./race.service.js";

/**
 * The process's race service, set when the socket server starts. HTTP routes read public
 * room listings from it; without a socket server (some tests) there are no live rooms.
 */
let instance: RaceService | null = null;

export function setRaceService(service: RaceService | null): void {
  instance = service;
}

export function getRaceService(): RaceService | null {
  return instance;
}
