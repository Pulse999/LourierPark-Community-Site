
import { Router } from "express";

import {
  getPublicHomepageSlides,
} from "../controllers/homepage.controller.js";

const router = Router();

router.get("/", getPublicHomepageSlides);

export default router;
