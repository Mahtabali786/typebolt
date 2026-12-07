import {
  buildTest,
  RACE_LIMITS,
  TypingEngine,
  type EngineEvent,
  type RaceAssignment,
  type RoomState,
} from "@typinglab/shared";

import { connected, ok, type HttpClient, type LoadSocket } from "./client.js";

/** What one racer observed. Times in ms. */
export interface RacerReport {
  username: string;
  progressRtt: number[];
  standingsLag: number[];
  rejections: string[];
  /** Disconnects the harness didn't cause. */
  unexpectedDisconnects: number;
  reconnects: number;
  submitStatuses: number[];
  /** Time to an answer for each result submission (HTTP). */
  submitMs: number[];
  finalPlace: number | null;
  streamed: number;
  total: number;
}

export interface Faults {
  /** Drop the connection this long after the race starts (ms), for `dropForMs`. */
  dropAfterMs?: number;
  dropForMs?: number;
  /** Drop the connection during the countdown, for `dropForMs`. */
  dropInCountdown?: boolean;
  /** Send a later batch before an earlier one, and resend an old batch once. */
  outOfOrder?: boolean;
  /** Submit the result this many times at once. */
  submitCopies?: number;
  /** Stop typing after this share of the text (and don't submit). */
  quitAt?: number;
}

const sleep = (ms: number) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });

const ACK_TIMEOUT_MS = 5000;

/** An event's time; `append` events (never in a race) have none. */
const atOf = (event: EngineEvent | undefined) =>
  event && "at" in event ? event.at : Number.POSITIVE_INFINITY;

/** Plans a person typing the text at `baseMs` + up to 30 ms per key, no mistakes. */
function plan(assignment: RaceAssignment, baseMs: number): EngineEvent[] {
  const engine = new TypingEngine(buildTest(assignment.setup, assignment.seed).engine);
  let at = 0;
  for (let index = 0; engine.status !== "finished"; index++) {
    const snapshot = engine.snapshot(at);
    const word = snapshot.words[snapshot.cursor.word];
    if (!word) break;
    engine.insert(word.chars[snapshot.cursor.char]?.char ?? word.separator, at);
    at += baseMs + ((index * 7919) % 31);
  }
  return [...engine.events];
}

export class Racer {
  readonly report: RacerReport;
  assignment: RaceAssignment | null = null;
  private dropping = false;

  constructor(
    readonly http: HttpClient,
    readonly username: string,
    readonly socket: LoadSocket,
  ) {
    this.report = {
      username,
      progressRtt: [],
      standingsLag: [],
      rejections: [],
      unexpectedDisconnects: 0,
      reconnects: 0,
      submitStatuses: [],
      submitMs: [],
      finalPlace: null,
      streamed: 0,
      total: 0,
    };
    socket.on("race:assignment", this.onAssignment);
    socket.on("race:standings", this.onStandings);
    socket.on("disconnect", this.onDisconnect);
    socket.io.on("reconnect", this.onReconnect);
  }

  private readonly onAssignment = (assignment: RaceAssignment) => {
    this.assignment = assignment;
  };
  private readonly onStandings = (event: { serverTime: number }) => {
    // Same machine, same clock; clamp the odd millisecond of rounding.
    this.report.standingsLag.push(Math.max(0, Date.now() - event.serverTime));
  };
  private readonly onDisconnect = () => {
    if (!this.dropping) this.report.unexpectedDisconnects++;
  };
  private readonly onReconnect = () => {
    this.report.reconnects++;
  };

  /** Detaches from the socket (the player may race again with a new Racer). */
  dispose(): void {
    this.socket.off("race:assignment", this.onAssignment);
    this.socket.off("race:standings", this.onStandings);
    this.socket.off("disconnect", this.onDisconnect);
    this.socket.io.off("reconnect", this.onReconnect);
  }

  /** Sends a progress batch; an ack that never comes (the server died) throws instead of hanging. */
  private progress(batch: { from: number; events: EngineEvent[] }) {
    let timer: NodeJS.Timeout | undefined;
    return Promise.race([
      this.socket.emitWithAck("race:progress", batch),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          reject(new Error(`${this.username}: progress ack timed out`));
        }, ACK_TIMEOUT_MS);
      }),
    ]).finally(() => {
      clearTimeout(timer);
    });
  }

  /** Simulates a network interruption: the transport dies, then reconnects by itself. */
  async interrupt(forMs: number, code: string): Promise<void> {
    this.dropping = true;
    this.socket.io.opts.reconnection = false;
    this.socket.io.engine.close();
    await sleep(forMs);
    this.socket.io.opts.reconnection = true;
    this.socket.connect();
    await connected(this.socket);
    this.dropping = false;
    // As the web client does after reconnecting: make sure it's (still) in the room.
    ok(await this.socket.emitWithAck("room:join", { code }));
  }

  async waitForAssignment(timeoutMs = 20_000): Promise<RaceAssignment> {
    const until = Date.now() + timeoutMs;
    while (!this.assignment) {
      if (Date.now() > until) throw new Error(`${this.username}: no assignment`);
      await sleep(20);
    }
    return this.assignment;
  }

  /** Types the race and submits the result; resolves when this player is done. */
  async race(faults: Faults = {}): Promise<void> {
    const assignment = await this.waitForAssignment();
    // Each player has their own pace (80–139 ms per key), as real opponents do.
    let hash = 0;
    for (let index = 0; index < this.username.length; index++) {
      hash += this.username.charCodeAt(index) * (index + 1);
    }
    const pace = 80 + (hash % 60);
    const events = plan(assignment, pace);
    const stop = Math.floor(events.length * (faults.quitAt ?? 1));
    this.report.total = events.length;

    if (faults.dropInCountdown) await this.interrupt(faults.dropForMs ?? 2000, assignment.code);
    await sleep(Math.max(0, assignment.startsAt - Date.now()) + 30);
    const t0 = Date.now();
    let sent = 0;
    let dropped = faults.dropAfterMs === undefined;
    let shuffled = !faults.outOfOrder;

    while (sent < stop) {
      await sleep(RACE_LIMITS.progressIntervalMs);
      const elapsed = Date.now() - t0;
      if (!dropped && elapsed >= (faults.dropAfterMs ?? 0)) {
        dropped = true;
        await this.interrupt(faults.dropForMs ?? 3000, assignment.code);
        continue;
      }
      let due = sent;
      while (due < stop && atOf(events[due]) <= elapsed) due++;
      if (due === sent) continue;

      if (!shuffled && due - sent >= 4) {
        // A later batch overtakes an earlier one: the server must answer "resume from here".
        shuffled = true;
        const half = sent + Math.floor((due - sent) / 2);
        const gap = ok(
          await this.progress({
            from: half,
            events: events.slice(half, due),
          }),
        ).received;
        if (gap !== sent)
          this.report.rejections.push(`gap answered ${String(gap)}, expected ${String(sent)}`);
      }

      const from = sent;
      const started = performance.now();
      const ack = await this.progress({
        from,
        events: events.slice(from, Math.min(due, from + RACE_LIMITS.maxProgressEvents)),
      });
      this.report.progressRtt.push(performance.now() - started);
      if (!ack.ok) {
        this.report.rejections.push(ack.error.code);
        return;
      }
      sent = ack.data.received;

      if (faults.outOfOrder && from > 0 && from % 3 === 0) {
        // A delayed duplicate of an earlier batch arrives late: identical overlap is fine.
        const old = await this.progress({
          from: from - 1,
          events: events.slice(from - 1, sent),
        });
        if (!old.ok) this.report.rejections.push(`resend: ${old.error.code}`);
      }
    }
    this.report.streamed = sent;
    if (stop < events.length) return; // quit without finishing

    const copies = faults.submitCopies ?? 1;
    const responses = await Promise.all(
      Array.from({ length: copies }, async () => {
        const started = performance.now();
        const response = await this.http.request("POST", `/tests/${assignment.attemptId}/submit`, {
          events,
          flags: [],
        });
        this.report.submitMs.push(performance.now() - started);
        return response;
      }),
    );
    this.report.submitStatuses.push(...responses.map((response) => response.status));
  }

  /** Waits for the room to finish (or be cancelled) and records this player's place. */
  async result(code: string, timeoutMs = 60_000): Promise<RoomState> {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        reject(new Error(`${this.username}: room ${code} never finished`));
      }, timeoutMs);
      const listener = (state: RoomState) => {
        if (state.code !== code) return;
        if (state.state !== "FINISHED" && state.state !== "CANCELLED") return;
        clearTimeout(timer);
        this.socket.off("room:state", listener);
        this.report.finalPlace =
          state.players.find((player) => player.username === this.username)?.place ?? null;
        resolve(state);
      };
      this.socket.on("room:state", listener);
    });
  }
}
