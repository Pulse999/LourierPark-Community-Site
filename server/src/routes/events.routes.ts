import { Router, raw } from "express";

import {
  getPublishedEvents,
  getPublishedEventBySlug,
  submitEventSuggestion,
  trackEventSubmission,
  uploadEventPoster,
  getAdminEvents,
  getAdminEventById,
  createEvent,
  updateEvent,
  updateEventStatus,
  deleteEvent,
  getEventSubmissions,
  reviewEventSubmission,
} from "../controllers/events.controller.js";

import {
  authenticateAdmin,
  requirePermission,
} from "../middleware/auth.middleware.js";

import { csrfProtection } from "../middleware/csrf.middleware.js";

import {
  adminApiRateLimit,
  publicNewsRateLimit,
  mediaUploadRateLimit,
} from "../middleware/rateLimit.middleware.js";

// -----------------------------------------------------
// PUBLIC EVENT ROUTES
// -----------------------------------------------------

const publicRouter = Router();

publicRouter.use(publicNewsRateLimit);

// POST /api/events/poster-upload
// Must be registered before /:slug so it is not treated as an event slug.
publicRouter.post(
  "/poster-upload",
  csrfProtection,
  mediaUploadRateLimit,
  raw({
    type: ["image/jpeg", "image/png", "image/webp"],
    limit: "4mb",
  }),
  uploadEventPoster,
);

// POST /api/events/track
// Uses POST so the private tracking reference is not placed in the URL.
publicRouter.post(
  "/track",
  csrfProtection,
  trackEventSubmission,
);

// GET /api/events
publicRouter.get("/", getPublishedEvents);

// GET /api/events/:slug
publicRouter.get("/:slug", getPublishedEventBySlug);

// POST /api/events/suggestions
publicRouter.post(
  "/suggestions",
  csrfProtection,
  submitEventSuggestion,
);

// -----------------------------------------------------
// ADMIN EVENT ROUTES
// -----------------------------------------------------

const adminRouter = Router();

adminRouter.use(adminApiRateLimit);
adminRouter.use(authenticateAdmin);

// GET /api/admin/events
adminRouter.get(
  "/",
  requirePermission("events.view"),
  getAdminEvents,
);

// GET /api/admin/events/submissions
adminRouter.get(
  "/submissions",
  requirePermission("events.submissions.view"),
  getEventSubmissions,
);

// PATCH /api/admin/events/submissions/:id/review
adminRouter.patch(
  "/submissions/:id/review",
  csrfProtection,
  requirePermission("events.submissions.review"),
  reviewEventSubmission,
);

// GET /api/admin/events/:id
adminRouter.get(
  "/:id",
  requirePermission("events.view"),
  getAdminEventById,
);

// POST /api/admin/events
adminRouter.post(
  "/",
  csrfProtection,
  requirePermission("events.create"),
  createEvent,
);

// PATCH /api/admin/events/:id
adminRouter.patch(
  "/:id",
  csrfProtection,
  requirePermission("events.update"),
  updateEvent,
);

// PATCH /api/admin/events/:id/status
adminRouter.patch(
  "/:id/status",
  csrfProtection,
  requirePermission("events.publish"),
  updateEventStatus,
);

// DELETE /api/admin/events/:id
adminRouter.delete(
  "/:id",
  csrfProtection,
  requirePermission("events.delete"),
  deleteEvent,
);

export { publicRouter as publicEventsRouter };
export { adminRouter as adminEventsRouter };
