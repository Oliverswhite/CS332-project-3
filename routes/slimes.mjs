"use strict";

import express from "express";
import { show } from "../controllers/slimes.mjs";
import { requireAuth } from "../middleware/auth.mjs";

const router = express.Router();

// retrieve a specific slime
router.get("/show/:id.json", requireAuth, show);

export default router;