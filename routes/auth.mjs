"use strict";

import express from "express";
import { login, logout } from "../controllers/auth.mjs";

/** Routes for logging in and out. Mounted at /api. */
const router = express.Router();

router.post("/login", login);
router.get("/logout", logout);

export default router;