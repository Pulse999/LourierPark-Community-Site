
import { Router, raw } from "express";

import { uploadArticleImage } from "../controllers/media.controller.js";

import {
  authenticateAdmin,
  requirePermission,
} from "../middleware/auth.middleware.js";

import { csrfProtection } from "../middleware/csrf.middleware.js";

const router = Router();

router.post(
  "/upload",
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
