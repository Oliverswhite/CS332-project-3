"use strict";

import express from "express";
import authRouter from "./auth.mjs";
import interactionsRouter from "./interactions.mjs";

const router = express.Router();

router.use("/", authRouter);
router.use("/", interactionsRouter);

export default router;
