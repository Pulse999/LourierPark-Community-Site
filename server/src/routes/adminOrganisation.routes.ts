
import { Router } from "express";

import {
  getAdminOrganisations,
  getAdminOrganisationById,
  createOrganisation,
  updateOrganisation,
  updateOrganisationStatus,
  deleteOrganisation,
} from "../controllers/adminOrganisation.controller.js";

import {
  authenticateAdmin,
  requirePermission,
} from "../middleware/auth.middleware.js";

import { csrfProtection } from "../middleware/csrf.middleware.js";
import { adminApiRateLimit } from "../middleware/rateLimit.middleware.js";

const router = Router();

router.use(adminApiRateLimit);
router.use(authenticateAdmin);

router.get(
  "/",
  requirePermission("organisations.view"),
  getAdminOrganisations
);

router.get(
  "/:id",
  requirePermission("organisations.view"),
  getAdminOrganisationById
);

router.post(
  "/",
  csrfProtection,
  requirePermission("organisations.create"),
  createOrganisation
);

router.patch(
  "/:id",
  csrfProtection,
  requirePermission("organisations.update"),
  updateOrganisation
);

router.patch(
  "/:id/status",
  csrfProtection,
  requirePermission("organisations.publish"),
  updateOrganisationStatus
);

router.delete(
  "/:id",
  csrfProtection,
  requirePermission("organisations.delete"),
  deleteOrganisation
);

export default router;
