import { z } from "zod";

const publicEnvSchema = z.object({
  NEXT_PUBLIC_SOCKET_URL: z.url().default("http://localhost:4000"),
});

// Next.js only inlines NEXT_PUBLIC_* values that are referenced literally.
export const publicEnv = publicEnvSchema.parse({
  NEXT_PUBLIC_SOCKET_URL: process.env.NEXT_PUBLIC_SOCKET_URL,
});
