import nodemailer from "nodemailer";
import { describe, expect, it, vi } from "vitest";

import { logger } from "../utils/logger.js";
import { SmtpMailer } from "./mailer.js";

const message = {
  to: "someone@example.test",
  subject: "Reset your password",
  text: "https://typinglab.example/reset-password?token=secret-token",
};

describe("SmtpMailer", () => {
  it("sends from the configured address", async () => {
    const transport = nodemailer.createTransport({ streamTransport: true, buffer: true });
    const sendMail = vi.spyOn(transport, "sendMail");
    await new SmtpMailer(transport, "TypingLab <no-reply@typinglab.example>").send(message);
    expect(sendMail).toHaveBeenCalledWith(
      expect.objectContaining({ from: "TypingLab <no-reply@typinglab.example>", ...message }),
    );
  });

  it("logs a failed send without the address or the body (single-use tokens)", async () => {
    const error = vi.spyOn(logger, "error").mockImplementation(() => undefined);
    const failing = { sendMail: () => Promise.reject(new Error("connection refused")) };
    await new SmtpMailer(failing, "a@b.c").send(message);
    const logged = JSON.stringify(error.mock.calls);
    expect(logged).toContain("Reset your password");
    expect(logged).not.toContain("someone@example.test");
    expect(logged).not.toContain("secret-token");
    error.mockRestore();
  });
});
