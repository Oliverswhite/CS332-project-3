"use strict";

import express from "express";

import {
    show,
    replies,
    update,
    destroy
} from "../controllers/slimes.mjs";

import { requireAuth } from "../middleware/auth.mjs";

const router = express.Router();

// retrieve a specific slime
router.get("/show/:id.json", requireAuth, show);

// retrieve replies to a slime
router.get("/replies/:id.json", requireAuth, replies);

// create a new slime or reply
router.post("/update.json", requireAuth, update);

// delete a slime
router.post("/destroy/:id.json", requireAuth, destroy);

export default router;