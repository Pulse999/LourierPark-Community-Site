
import { Router } from "express";

import {
  addHomepageSlide,
  getAdminHomepageSlides,
  removeHomepageSlide,
  reorderHomepageSlides,
  updateHomepageSlide,
} from "../controllers/homepage.controller.js";

import {
  authenticateAdmin,
  requirePermission,
} from "../middleware/auth.middleware.js";

import { csrfProtection } from "../middleware/csrf.middleware.js";

import { adminApiRateLimit } from "../middleware/rateLimit.middleware.js";

const router = Router();

// Apply general rate limiting before administrator authentication.
router.use(adminApiRateLimit);

// All homepage media endpoints require an authenticated administrator
// with permission to manage media.
router.use(authenticateAdmin);
router.use(requirePermission("media.update"));

// Retrieve homepage slide configuration.
router.get("/", getAdminHomepageSlides);

// Add a homepage slide.
router.post(
  "/slides",
  csrfProtection,
  addHomepageSlide
);

// Update homepage slide visibility.
router.patch(
  "/slides/:id",
  csrfProtection,
  updateHomepageSlide
);

// Save homepage slide ordering.
router.put(
  "/reorder",
  csrfProtection,
  reorderHomepageSlides
);

// Remove a homepage slide.
router.delete(
  "/slides/:id",
  csrfProtection,
  removeHomepageSlide
);

export default router;
