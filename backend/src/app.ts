import cors from "cors";
import express from "express";
import helmet from "helmet";
import path from "node:path";
import swaggerUi from "swagger-ui-express";

import { env } from "./config/env";
import { openapiDocument } from "./docs/openapi";
import { errorHandler, notFound } from "./middlewares/error-handler";
import { requestId } from "./middlewares/request-id";
import { apiRouter } from "./routes/api.router";
import { liveness } from "./modules/health/health.router";

export const app = express();

app.disable("x-powered-by");
if (env.TRUST_PROXY_HOPS > 0) app.set("trust proxy", env.TRUST_PROXY_HOPS);
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      "style-src": ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
      "font-src": ["'self'", "https://fonts.gstatic.com", "data:"],
      "img-src": ["'self'", "data:", "blob:", "https:"],
      "connect-src": ["'self'", "wss:"]
    }
  }
}));
app.use(
  cors({
    origin: env.CORS_ORIGINS,
    credentials: true,
    methods: ["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Authorization", "Content-Type", "X-Request-Id", "X-Evidence-Filename", "X-Evidence-Mime-Type", "X-Evidence-Type", "X-Vehicle-Photo-Filename", "X-Vehicle-Photo-Mime-Type", "X-File-Name", "X-File-Mime-Type", "X-Evidence-Category", "X-Evidence-Description", "X-Work-Order-Item-Id"]
  })
);
app.use("/api/v1/catalog/admin/imports", express.json({ limit: "6mb" }));
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: false }));
app.use(requestId);

if (env.ENABLE_SWAGGER) {
  app.get("/docs.json", (_request, response) => response.json(openapiDocument));
  app.use("/docs", swaggerUi.serve, swaggerUi.setup(openapiDocument, { explorer: true }));
}

app.get("/health", liveness);
app.use("/api/v1", apiRouter);
if (process.env.SERVE_WEB === "true") {
  const webDirectory = path.resolve(process.cwd(), "public-web");
  app.use(express.static(webDirectory, { index: false }));
  app.get("/{*path}", (request, response, next) => {
    if (request.path.startsWith("/api/") || path.extname(request.path) || !request.accepts("html")) return next();
    return response.sendFile(path.join(webDirectory, "index.html"));
  });
}
app.use(notFound);
app.use(errorHandler);
