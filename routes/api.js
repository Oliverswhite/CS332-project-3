"use strict";

import express from "express";
import authRouter from "./auth.mjs";

const router = express.Router();

router.use("/", authRouter);

export default router;