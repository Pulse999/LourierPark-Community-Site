
import { Router } from "express";

import {
  getPublishedOrganisations,
  getPublishedOrganisationBySlug,
} from "../controllers/organisation.controller.js";

const router = Router();

// -----------------------------------------------------
// PUBLIC COMMUNITY ORGANISATIONS
// -----------------------------------------------------

router.get("/", getPublishedOrganisations);
router.get("/:slug", getPublishedOrganisationBySlug);

export default router;
