/**
 * The bridge from test submission to the race: `tests.service` reports server-scored
 * competition results here, and the race service listens. Kept dependency-free so the
 * submission path does not import the socket layer.
 */
export interface CompetitionResult {
  attemptId: string;
  userId: string;
  wpm: number;
  accuracy: number;
  correctChars: number;
  /** The text was finished before the race's time limit. */
  completed: boolean;
  verified: boolean;
}

type Listener = (result: CompetitionResult) => void | Promise<void>;
let listener: Listener | null = null;

export function onCompetitionResult(next: Listener | null): void {
  listener = next;
}

export async function reportCompetitionResult(result: CompetitionResult): Promise<void> {
  await listener?.(result);
}
