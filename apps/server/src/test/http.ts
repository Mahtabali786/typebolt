import { once } from "node:events";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";

import type { Express } from "express";

export interface TestServer {
  baseUrl: string;
  close: () => Promise<void>;
  server: Server;
}

/** Listens on an ephemeral port so tests exercise the real HTTP stack. */
export async function startTestServer(app: Express): Promise<TestServer> {
  const server = createServer(app);
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const { port } = server.address() as AddressInfo;
  return {
    server,
    baseUrl: `http://127.0.0.1:${port}`,
    close: () =>
      new Promise((resolve) => {
        server.close(() => {
          resolve();
        });
      }),
  };
}
