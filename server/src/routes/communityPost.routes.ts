
import { Router } from "express";

import {
  getAdminPosts,
  getAdminPostById,
  createPost,
  updatePost,
  updatePostStatus,
  updateMissingAlertStatus,
  deletePost,
  getPublishedPosts,
  getPublishedPostBySlug,
} from "../controllers/communityPost.controller.js";

import {
  authenticateAdmin,
  requirePermission,
} from "../middleware/auth.middleware.js";

import { csrfProtection } from "../middleware/csrf.middleware.js";

import {
  publicNewsRateLimit,
  adminNewsRateLimit,
} from "../middleware/rateLimit.middleware.js";

// Public news endpoints
export const publicNewsRouter = Router();

publicNewsRouter.use(publicNewsRateLimit);

publicNewsRouter.get("/", getPublishedPosts);
publicNewsRouter.get("/:slug", getPublishedPostBySlug);

// Administrator news endpoints
const router = Router();

// Apply rate limiting before authentication and other request processing.
router.use(adminNewsRateLimit);

router.use(authenticateAdmin);
router.use(csrfProtection);

router.get(
  "/",
  requirePermission("content.view"),
  getAdminPosts
);

router.get(
  "/:id",
  requirePermission("content.view"),
  getAdminPostById
);

router.post(
  "/",
  requirePermission("content.create"),
  createPost
);

router.patch(
  "/:id",
  requirePermission("content.update"),
  updatePost
);

router.patch(
  "/:id/status",
  requirePermission("content.publish"),
  updatePostStatus
);

router.patch(
  "/:id/alert-status",
  requirePermission("content.update"),
  updateMissingAlertStatus
);

router.delete(
  "/:id",
  requirePermission("content.delete"),
  deletePost
);

export default router;
