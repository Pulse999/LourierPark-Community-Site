
import { Router, raw } from "express";

import {
  getAdminBusinesses,
  getAdminBusinessById,
  createBusiness,
  updateBusiness,
  updateBusinessStatus,
  updateBusinessFeatured,
  deleteBusiness,
  uploadBusinessImage,
  getAdminBusinessCategories,
  createBusinessCategory,
  updateBusinessCategory,
  deleteBusinessCategory,
} from "../controllers/adminBusiness.controller.jsx";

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

// Apply rate limiting before authentication.
router.use(adminApiRateLimit);

// All administrator business endpoints require authentication.
router.use(authenticateAdmin);

// -----------------------------------------------------
// BUSINESS CATEGORIES
// Register before /:id routes.
// -----------------------------------------------------

router.get(
  "/categories",
  requirePermission("categories.manage"),
  getAdminBusinessCategories
);

router.post(
  "/categories",
  csrfProtection,
  requirePermission("categories.manage"),
  createBusinessCategory
);

router.patch(
  "/categories/:id",
  csrfProtection,
  requirePermission("categories.manage"),
  updateBusinessCategory
);

router.delete(
  "/categories/:id",
  csrfProtection,
  requirePermission("categories.manage"),
  deleteBusinessCategory
);

// -----------------------------------------------------
// BUSINESS IMAGE UPLOAD
// -----------------------------------------------------

router.post(
  "/images/upload",
  mediaUploadRateLimit,
  csrfProtection,
  requirePermission("businesses.create"),
  raw({
    type: ["image/jpeg", "image/png", "image/webp"],
    limit: "4mb",
  }),
  uploadBusinessImage
);

// -----------------------------------------------------
// BUSINESS MANAGEMENT
// -----------------------------------------------------

router.get(
  "/",
  requirePermission("businesses.view"),
  getAdminBusinesses
);

router.get(
  "/:id",
  requirePermission("businesses.view"),
  getAdminBusinessById
);

router.post(
  "/",
  csrfProtection,
  requirePermission("businesses.create"),
  createBusiness
);

router.patch(
  "/:id",
  csrfProtection,
  requirePermission("businesses.update"),
  updateBusiness
);

router.patch(
  "/:id/status",
  csrfProtection,
  requirePermission("businesses.publish"),
  updateBusinessStatus
);

router.patch(
  "/:id/feature",
  csrfProtection,
  requirePermission("businesses.feature"),
  updateBusinessFeatured
);

router.delete(
  "/:id",
  csrfProtection,
  requirePermission("businesses.delete"),
  deleteBusiness
);

export default router;
