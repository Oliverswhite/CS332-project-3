"use strict";

import express from "express";

import {
    getUser,
    registerUser,
    setDescription,
    setDisplayName
} from "../controllers/users.mjs";
import { requireAuth } from "../middleware/auth.mjs";

/** Routes for user creation, retrieval, and profile updates. Mounted at /api/user. */
const router = express.Router();

// Register a new user (does not require authentication)
router.post("/create.json", registerUser);

// Retrieve a user profile by user_id, screen_name, or current session
router.get("/get.json", requireAuth, getUser);

// Update the authenticated user's display name
router.put("/display-name.json", requireAuth, setDisplayName);

// Update the authenticated user's description/biography
router.put("/description.json", requireAuth, setDescription);

export default router;
