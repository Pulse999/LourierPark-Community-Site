
import { Router, raw } from "express";

import { uploadArticleImage } from "../controllers/media.controller.js";

import {
  authenticateAdmin,
  requirePermission,
} from "../middleware/auth.middleware.js";

import { csrfProtection } from "../middleware/csrf.middleware.js";

import {
  mediaUploadRateLimit,
} from "../middleware/rateLimit.middleware.js";

const router = Router();

// Apply rate limiting before authentication and upload processing.
router.post(
  "/upload",
  mediaUploadRateLimit,
  authenticateAdmin,
  csrfProtection,
  requirePermission("media.upload"),
  raw({
    type: ["image/jpeg", "image/png", "image/webp"],
    limit: "4mb",
  }),
  uploadArticleImage
);

export default router;
