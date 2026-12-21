
import { Router, raw } from "express";

import {
  deleteMediaAsset,
  getMediaAssets,
  updateMediaAsset,
  uploadArticleImage,
} from "../controllers/media.controller.js";

import {
  authenticateAdmin,
  requirePermission,
} from "../middleware/auth.middleware.js";

import { csrfProtection } from "../middleware/csrf.middleware.js";

import {
  adminApiRateLimit,
  mediaUploadRateLimit,
} from "../middleware/rateLimit.middleware.js";

const router = Router();

// Apply general rate limiting before administrator authentication.
router.use(adminApiRateLimit);

// All media endpoints require an authenticated administrator.
router.use(authenticateAdmin);

// View media library.
router.get(
  "/",
  requirePermission("media.view"),
  getMediaAssets
);

// Upload media to Vercel Blob.
router.post(
  "/upload",
  mediaUploadRateLimit,
  csrfProtection,
  requirePermission("media.upload"),
  raw({
    type: ["image/jpeg", "image/png", "image/webp"],
    limit: "4mb",
  }),
  uploadArticleImage
);

// Update media metadata.
router.patch(
  "/:id",
  csrfProtection,
  requirePermission("media.update"),
  updateMediaAsset
);

// Delete media from Blob and the database.
router.delete(
  "/:id",
  csrfProtection,
  requirePermission("media.delete"),
  deleteMediaAsset
);

export default router;
