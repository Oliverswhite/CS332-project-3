"use strict";

import express from "express";
import authRouter from "./auth.mjs";
import slimeRouter from "./slimes.mjs";
import interactionsRouter from "./interactions.js";

const router = express.Router();

router.use("/", authRouter);
router.use("/statuses", slimeRouter);
router.use("/", interactionsRouter);

export default router;
