import { env } from "../config/env.js";
import { logger } from "../utils/logger.js";

export interface MailMessage {
  to: string;
  subject: string;
  text: string;
}

/** Transport boundary: swap ConsoleMailer for an SMTP/API provider without touching callers. */
export interface Mailer {
  send(message: MailMessage): Promise<void>;
}

/** Development transport: prints the message (including links) to the server log. */
class ConsoleMailer implements Mailer {
  send(message: MailMessage): Promise<void> {
    logger.info(`Email to ${message.to}: ${message.subject}\n${message.text}`);
    return Promise.resolve();
  }
}

/** Test transport: keeps messages in memory so tests can follow links. */
export class MemoryMailer implements Mailer {
  readonly outbox: MailMessage[] = [];

  send(message: MailMessage): Promise<void> {
    this.outbox.push(message);
    return Promise.resolve();
  }

  /** Most recent message to `to`, if any. */
  lastTo(to: string): MailMessage | undefined {
    return this.outbox.findLast((message) => message.to === to);
  }
}

export const mailer: Mailer = env.NODE_ENV === "test" ? new MemoryMailer() : new ConsoleMailer();
