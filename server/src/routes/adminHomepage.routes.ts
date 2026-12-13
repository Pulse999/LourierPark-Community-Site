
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

const router = Router();

router.use(authenticateAdmin);
router.use(requirePermission("media.update"));

router.get("/", getAdminHomepageSlides);

router.post(
  "/slides",
  csrfProtection,
  addHomepageSlide
);

router.patch(
  "/slides/:id",
  csrfProtection,
  updateHomepageSlide
);

router.put(
  "/reorder",
  csrfProtection,
  reorderHomepageSlides
);

router.delete(
  "/slides/:id",
  csrfProtection,
  removeHomepageSlide
);

export default router;
