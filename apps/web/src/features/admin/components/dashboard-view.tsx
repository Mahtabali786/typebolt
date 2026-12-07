"use client";

import { BarList } from "@/components/charts/bar-list";
import { TrendChart } from "@/components/charts/trend-chart";
import { Alert } from "@/components/ui/alert";
import { Spinner } from "@/components/ui/spinner";
import { errorMessage } from "@/lib/api-client";

import { useDashboard } from "../api";
import { PageTitle, Panel } from "./ui";

const ACTIVITY_SERIES = [
  {
    key: "activeUsers",
    label: "active users",
    stroke: "stroke-accent",
    fill: "fill-accent",
    swatch: "bg-accent",
  },
  {
    key: "testsCompleted",
    label: "tests",
    stroke: "stroke-chart-raw",
    fill: "fill-chart-raw",
    swatch: "bg-chart-raw",
  },
] as const;

const number = (value: number) => value.toLocaleString();
const monthLabel = (period: string) =>
  new Date(`${period}-01T00:00:00`).toLocaleDateString(undefined, {
    month: "short",
    year: "numeric",
  });

/** Platform overview: totals, activity over 30 days and 12 months, popular test modes. */
export function DashboardView() {
  const dashboard = useDashboard();
  if (dashboard.isPending) return <Spinner />;
  if (dashboard.error) return <Alert tone="error">{errorMessage(dashboard.error)}</Alert>;
  const { totals, daily, monthly, popularModes, computedAt } = dashboard.data;

  const tiles = [
    {
      label: "Registered users",
      value: totals.registeredUsers,
      hint: `${number(totals.suspendedUsers)} suspended`,
    },
    {
      label: "Active users (30 days)",
      value: totals.activeUsers30d,
      hint: `${number(totals.activeUsersToday)} in the last 24 h`,
    },
    { label: "Tests completed", value: totals.testsCompleted, hint: "all time" },
    { label: "Multiplayer races", value: totals.competitionsCompleted, hint: "completed" },
    {
      label: "Live race rooms",
      value: totals.activeRooms,
      hint: `${number(totals.playersInRooms)} players`,
    },
    { label: "Open reports", value: totals.openReports, hint: "open or in review" },
  ];

  return (
    <div className="flex flex-col gap-5">
      <PageTitle
        title="Overview"
        description={`Aggregates only. Updated ${new Date(computedAt).toLocaleTimeString()}; live rooms are current.`}
      />
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        {tiles.map((tile) => (
          <div key={tile.label} className="rounded-xl border border-border bg-surface p-4">
            <dt className="text-xs text-fg-muted">{tile.label}</dt>
            <dd className="mt-1 text-2xl font-semibold tabular-nums">{number(tile.value)}</dd>
            <dd className="text-xs text-fg-subtle">{tile.hint}</dd>
          </div>
        ))}
      </dl>

      <Panel title="Daily activity (last 30 days, UTC)">
        <TrendChart
          title="Active users and tests per day"
          series={ACTIVITY_SERIES}
          points={daily.map((point) => ({
            date: point.period,
            values: { activeUsers: point.activeUsers, testsCompleted: point.testsCompleted },
          }))}
          format={(value) => value.toFixed(0)}
          bucketLabel={(date) => new Date(`${date}T00:00:00`).toLocaleDateString()}
        />
      </Panel>

      <div className="grid gap-5 lg:grid-cols-2">
        <Panel title="Monthly activity (last 12 months)">
          <table className="w-full text-sm">
            <thead className="text-xs text-fg-muted">
              <tr>
                <th className="py-1.5 text-start font-medium">Month</th>
                <th className="py-1.5 text-end font-medium">Active users</th>
                <th className="py-1.5 text-end font-medium">Tests</th>
                <th className="py-1.5 text-end font-medium">Races</th>
                <th className="py-1.5 text-end font-medium">Sign-ups</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border tabular-nums">
              {[...monthly].reverse().map((point) => (
                <tr key={point.period}>
                  <td className="py-1.5">{monthLabel(point.period)}</td>
                  <td className="py-1.5 text-end">{number(point.activeUsers)}</td>
                  <td className="py-1.5 text-end">{number(point.testsCompleted)}</td>
                  <td className="py-1.5 text-end">{number(point.races)}</td>
                  <td className="py-1.5 text-end">{number(point.signups)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>
        <Panel title="Popular test modes (last 30 days)">
          <BarList
            monoLabels={false}
            empty="No tests in the last 30 days."
            items={popularModes.map((mode) => ({
              id: mode.label,
              label: mode.label,
              value: mode.tests,
              display: `${number(mode.tests)} tests`,
            }))}
          />
        </Panel>
      </div>
    </div>
  );
}
