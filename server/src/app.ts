
import "dotenv/config";

import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";

import { prisma } from "./lib/prisma.js";

import businessRoutes from "./routes/business.routes.js";
import businessCategoryRoutes from "./routes/businessCategory.routes.js";
import authRoutes from "./routes/auth.routes.js";
import dashboardRoutes from "./routes/dashboard.routes.js";
import analyticsRoutes from "./routes/analytics.routes.js";
import administratorRoutes from "./routes/administrator.routes.js";
import mediaRoutes from "./routes/media.routes.js";
import homepageRoutes from "./routes/homepage.routes.js";
import adminHomepageRoutes from "./routes/adminHomepage.routes.js";
import adminBusinessRoutes from "./routes/adminBusiness.routes.js";
import organisationRoutes from "./routes/organisation.routes.js";
import adminOrganisationRoutes from "./routes/adminOrganisation.routes.js";

import {
  doubleCsrfProtection,
  generateCsrfToken,
  isInvalidCsrfTokenError,
} from "./utils/csrf.js";

import communityPostRoutes, {
  publicNewsRouter,
} from "./routes/communityPost.routes.js";

import {
  publicEventsRouter,
  adminEventsRouter,
} from "./routes/events.routes.js";

const app = express();

// Trust the configured number of reverse-proxy hops.
const trustProxyHops = Number(process.env.TRUST_PROXY_HOPS ?? "0");

if (!Number.isInteger(trustProxyHops) || trustProxyHops < 0) {
  throw new Error("TRUST_PROXY_HOPS must be a non-negative integer.");
}

app.set("trust proxy", trustProxyHops);

// Normalize the frontend URL to its origin.
const clientOrigin = new URL(
  process.env.CLIENT_URL || "http://localhost:5173"
).origin;

// Security middleware.
app.use(helmet());

// CORS configuration.
app.use(
  cors({
    origin: clientOrigin,
    credentials: true,
    methods: [
      "GET",
      "HEAD",
      "POST",
      "PUT",
      "PATCH",
      "DELETE",
      "OPTIONS",
    ],
    allowedHeaders: [
      "Content-Type",
      "X-Requested-With",
      "X-CSRF-Token",
      "X-File-Name",
    ],
  })
);

// JSON parsing middleware.
// Raw image uploads must never be parsed as JSON.
app.use(
  express.json({
    limit: "1mb",
    type: (req) => {
      const isBusinessImageUpload =
        req.url?.split("?")[0] ===
        "/api/admin/businesses/images/upload";

      if (isBusinessImageUpload) {
        return false;
      }

      return (
        req.headers["content-type"]?.includes("application/json") === true
      );
    },
  })
);

// Cookie parsing.
app.use(cookieParser());

// CSRF token endpoint.
app.get("/api/csrf-token", (req, res, next) => {
  try {
    const refresh = req.query.refresh === "1";

    const csrfToken = generateCsrfToken(req, res, {
      overwrite: refresh,
    });

    res.status(200).json({
      status: "ok",
      data: {
        csrfToken,
      },
    });
  } catch (error) {
    next(error);
  }
});

// Protect state-changing API requests.
app.use(doubleCsrfProtection);

// API routes.
app.use("/api/auth", authRoutes);

app.use("/api/businesses", businessRoutes);
app.use("/api/business-categories", businessCategoryRoutes);

app.use("/api/news", publicNewsRouter);
app.use("/api/events", publicEventsRouter);

app.use("/api/homepage", homepageRoutes);

// Administrator routes.
app.use("/api/admin/dashboard", dashboardRoutes);
app.use("/api/admin/news", communityPostRoutes);
app.use("/api/admin/events", adminEventsRouter);
app.use("/api/admin/media", mediaRoutes);
app.use("/api/admin/homepage", adminHomepageRoutes);
app.use("/api/admin/administrators", administratorRoutes);
app.use("/api/admin/businesses", adminBusinessRoutes);
app.use("/api/analytics", analyticsRoutes);
app.use("/api/organisations", organisationRoutes);
app.use("/api/admin/organisations", adminOrganisationRoutes);

// API health check.
app.get("/api/health", (_req, res) => {
  res.status(200).json({
    status: "ok",
    message: "LourierPark API is running.",
  });
});

// Database health check.
app.get("/api/health/database", async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;

    res.status(200).json({
      status: "ok",
      message: "Database connection successful.",
      database: "connected",
    });
  } catch (error) {
    console.error("Database health check failed:", error);

    res.status(503).json({
      status: "error",
      message: "Database connection unavailable.",
      database: "disconnected",
    });
  }
});

// 404 handler.
app.use((_req, res) => {
  res.status(404).json({
    status: "error",
    message: "API endpoint not found.",
  });
});

// Central error handler.
app.use(
  (
    error: Error,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction
  ) => {
    if (isInvalidCsrfTokenError(error)) {
      res.status(403).json({
        status: "error",
        message: "Invalid or missing CSRF token. Please refresh and try again.",
      });
      return;
    }

    console.error("API error:", error);

    res.status(500).json({
      status: "error",
      message: "An unexpected server error occurred.",
    });
  }
);

export default app;
