import compression from "compression";
import cors from "cors";
import express, { NextFunction, Request, Response } from "express";
import helmet from "helmet";
import morgan from "morgan";
import multer from "multer";
import { env } from "./config/env.js";
import { apiLimiter } from "./middleware/rateLimit.js";
import adminRoutes from "./routes/adminRoutes.js";
import authRoutes from "./routes/authRoutes.js";
import contactRoutes from "./routes/contactRoutes.js";
import enquiryRoutes from "./routes/enquiryRoutes.js";
import serviceRoutes from "./routes/serviceRoutes.js";
import webhookRoutes from "./routes/webhookRoutes.js";

class CorsForbiddenError extends Error {
  status = 403;
  constructor() {
    super("Origin not allowed by CORS policy.");
  }
}

export function createApp() {
  const app = express();

  app.set("trust proxy", 1);

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'none'"],
          frameAncestors: ["'none'"],
        },
      },
      hsts: env.NODE_ENV === "production" ? { maxAge: 31536000, includeSubDomains: true } : false,
    })
  );

  app.use(compression());

  const allowedOrigins = env.FRONTEND_URL.split(",").map((s) => s.trim()).filter(Boolean);
  app.use(
    cors({
      origin: (origin, cb) => {
        if (!origin || allowedOrigins.includes(origin)) {
          cb(null, true);
        } else {
          cb(new CorsForbiddenError());
        }
      },
      credentials: true,
    })
  );

  if (env.NODE_ENV !== "test") {
    app.use(morgan(env.NODE_ENV === "production" ? "combined" : "dev"));
  }

  // Capture raw body for Meta WhatsApp webhook HMAC-SHA256 signature verification
  app.use(
    express.json({
      limit: "2mb",
      verify: (req, _res, buf) => {
        (req as Request & { rawBody?: Buffer }).rawBody = buf;
      },
    })
  );
  app.use(express.urlencoded({ extended: true, limit: "1mb" }));

  // Strip $-prefixed MongoDB operator keys from parsed JSON body/query to prevent NoSQL injection
  const sanitizeValue = (val: unknown): unknown => {
    if (Array.isArray(val)) return val.map(sanitizeValue);
    if (val && typeof val === "object") {
      const out: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
        if (!k.startsWith("$") && !k.includes(".")) {
          out[k] = sanitizeValue(v);
        }
      }
      return out;
    }
    return val;
  };
  app.use((req, _res, next) => {
    if (!req.path.startsWith("/api/webhooks")) {
      if (req.body && typeof req.body === "object") {
        req.body = sanitizeValue(req.body);
      }
      if (req.query && typeof req.query === "object") {
        req.query = sanitizeValue(req.query) as typeof req.query;
      }
    }
    next();
  });

  app.use("/api", apiLimiter);

  const noStore = (_req: Request, res: Response, next: NextFunction) => {
    res.setHeader("Cache-Control", "no-store");
    next();
  };

  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok", service: "campuscraft-api" });
  });

  app.use("/api/auth", noStore, authRoutes);
  app.use("/api/services", serviceRoutes);
  app.use("/api/enquiries", noStore, enquiryRoutes);
  app.use("/api/admin", noStore, adminRoutes);
  app.use("/api/webhooks", noStore, webhookRoutes);
  app.use("/api/contact", noStore, contactRoutes);

  app.use((_req, res) => {
    res.status(404).json({ error: "API route not found." });
  });

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof CorsForbiddenError) {
      res.status(403).json({ error: err.message });
      return;
    }
    if (err instanceof multer.MulterError) {
      res.status(400).json({ error: `File upload error: ${err.message}` });
      return;
    }
    if (err instanceof Error) {
      const isUploadValidation =
        err.message.startsWith("Unsupported file") ||
        err.message.startsWith("Unsupported MIME") ||
        err.message.startsWith("Uploaded file");
      const status = isUploadValidation ? 400 : 500;
      const message =
        status === 500 && env.NODE_ENV === "production"
          ? "Internal server error."
          : err.message;
      res.status(status).json({ error: message });
      return;
    }
    res.status(500).json({ error: "Unexpected server error." });
  });

  return app;
}
