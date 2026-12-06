import type { TypingResult } from "@typinglab/shared";

const round = (value: number, digits = 0) => value.toFixed(digits);

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs text-fg-muted">{label}</p>
      <p className="text-2xl font-semibold tabular-nums">{value}</p>
    </div>
  );
}

export function TestResult({ result }: { result: TypingResult }) {
  return (
    <section aria-label="Result" className="flex flex-col gap-8">
      <div className="flex flex-wrap items-end gap-x-10 gap-y-4">
        <div>
          <p className="text-sm text-fg-muted">Words per minute</p>
          <p className="text-7xl font-bold tracking-tight text-accent tabular-nums">
            {round(result.wpm)}
          </p>
        </div>
        <Stat label="Accuracy" value={`${round(result.accuracy, 1)}%`} />
        <Stat label="Raw" value={round(result.rawWpm)} />
        <Stat label="Consistency" value={`${round(result.consistency)}%`} />
        <Stat
          label="Characters"
          value={`${result.correctChars} / ${result.incorrectChars + result.extraChars + result.missedChars}`}
        />
        <Stat label="Time" value={`${round(result.durationMs / 1000, 1)}s`} />
      </div>

      <dl className="grid grid-cols-2 gap-x-8 gap-y-2 text-sm sm:grid-cols-4">
        {[
          ["Correct", result.correctChars],
          ["Incorrect", result.incorrectChars],
          ["Extra", result.extraChars],
          ["Missed", result.missedChars],
          ["Errors made", result.errors],
          ["Backspaces", result.backspaces],
          ["Words completed", result.wordsCompleted],
          ["CPM", Math.round(result.cpm)],
        ].map(([label, value]) => (
          <div key={label} className="flex justify-between border-b border-border py-1">
            <dt className="text-fg-muted">{label}</dt>
            <dd className="tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>

      {result.history.length > 0 && (
        <details className="text-sm">
          <summary className="cursor-pointer text-fg-muted">Speed by second</summary>
          <table className="mt-3 w-full max-w-md text-left tabular-nums">
            <thead className="text-fg-muted">
              <tr>
                <th className="font-normal">Second</th>
                <th className="font-normal">WPM</th>
                <th className="font-normal">Raw</th>
                <th className="font-normal">Errors</th>
              </tr>
            </thead>
            <tbody>
              {result.history.map((sample) => (
                <tr key={sample.second}>
                  <td>{sample.second}</td>
                  <td>{round(sample.wpm)}</td>
                  <td>{round(sample.raw)}</td>
                  <td>{sample.errors}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      )}
    </section>
  );
}
