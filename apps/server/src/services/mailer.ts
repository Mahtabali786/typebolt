import nodemailer, { type Transporter } from "nodemailer";

import { env } from "../config/env.js";
import { logger } from "../utils/logger.js";

export interface MailMessage {
  to: string;
  subject: string;
  text: string;
}

/** Transport boundary: callers send messages; the transport is chosen once, below. */
export interface Mailer {
  send(message: MailMessage): Promise<void>;
}

/**
 * Development transport: prints the message, links included, to the server log. Never
 * used in production, where logs must not hold addresses or single-use tokens.
 */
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

/**
 * Production transport: SMTP (SMTP_URL), from MAIL_FROM. A failed send is logged and not
 * thrown: the account change that triggered it has already happened, and the user can ask
 * for the email again (resend verification, forgot password).
 */
export class SmtpMailer implements Mailer {
  constructor(
    private readonly transport: Pick<Transporter, "sendMail">,
    private readonly from: string,
  ) {}

  async send(message: MailMessage): Promise<void> {
    try {
      await this.transport.sendMail({ from: this.from, ...message });
    } catch (error) {
      // The subject says which flow failed; the address and body (tokens) are never logged.
      logger.error("Email could not be sent", {
        subject: message.subject,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }
}

/**
 * Production without a mail transport: nothing is sent, and nothing sensitive is logged.
 * Sign-up still works; email verification and password resets don't (docs/DEPLOYMENT.md).
 */
class DisabledMailer implements Mailer {
  send(message: MailMessage): Promise<void> {
    logger.warn("Email not sent: no mail transport configured (set SMTP_URL)", {
      subject: message.subject,
    });
    return Promise.resolve();
  }
}

function createMailer(): Mailer {
  if (env.NODE_ENV === "test") return new MemoryMailer();
  if (env.SMTP_URL) return new SmtpMailer(nodemailer.createTransport(env.SMTP_URL), env.MAIL_FROM);
  if (env.NODE_ENV === "production") {
    logger.warn("No mail transport configured: verification and reset emails will not be sent");
    return new DisabledMailer();
  }
  return new ConsoleMailer();
}

export const mailer: Mailer = createMailer();
