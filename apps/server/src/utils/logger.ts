/* eslint-disable no-console -- this module is the single sanctioned console sink. */
import { env } from "../config/env.js";

type Level = "debug" | "info" | "warn" | "error";

const LEVEL_WEIGHT: Record<Level, number> = { debug: 10, info: 20, warn: 30, error: 40 };
const threshold = LEVEL_WEIGHT[env.LOG_LEVEL];
const pretty = env.NODE_ENV === "development";

function write(level: Level, message: string, context?: Record<string, unknown>): void {
  if (LEVEL_WEIGHT[level] < threshold || env.NODE_ENV === "test") return;
  const sink = level === "error" ? console.error : level === "warn" ? console.warn : console.log;

  if (pretty) {
    const time = new Date().toISOString().slice(11, 23);
    const extra = context && Object.keys(context).length > 0 ? ` ${JSON.stringify(context)}` : "";
    sink(`${time} ${level.toUpperCase().padEnd(5)} ${message}${extra}`);
    return;
  }
  // Structured JSON lines in production, ready for log aggregation.
  sink(JSON.stringify({ time: new Date().toISOString(), level, message, ...context }));
}

export const logger = {
  debug: (message: string, context?: Record<string, unknown>) => {
    write("debug", message, context);
  },
  info: (message: string, context?: Record<string, unknown>) => {
    write("info", message, context);
  },
  warn: (message: string, context?: Record<string, unknown>) => {
    write("warn", message, context);
  },
  error: (message: string, context?: Record<string, unknown>) => {
    write("error", message, context);
  },
};
