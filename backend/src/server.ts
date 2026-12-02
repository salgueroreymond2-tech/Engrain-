import { createServer } from "node:http";

import { app } from "./app";
import { env } from "./config/env";
import { prisma } from "./lib/prisma";
import { createSocketServer } from "./realtime/socket";

const httpServer = createServer(app);
const sockets = createSocketServer(httpServer);
let shuttingDown = false;

const shutdown = (signal: string) => {
  if (shuttingDown) return;
  shuttingDown = true;
  console.info(`Received ${signal}; shutting down ENGRAIN API.`);
  const deadline = setTimeout(() => { console.error("Shutdown timed out."); process.exit(1); }, 10_000);
  deadline.unref();
  sockets.close(() => {
    void prisma.$disconnect().then(() => { clearTimeout(deadline); process.exit(0); }, () => { clearTimeout(deadline); process.exit(1); });
  });
};

process.once("SIGINT", () => shutdown("SIGINT"));
process.once("SIGTERM", () => shutdown("SIGTERM"));

httpServer.listen(env.PORT, "0.0.0.0", () => {
  console.info(`ENGRAIN API listening on port ${env.PORT}`);
});
