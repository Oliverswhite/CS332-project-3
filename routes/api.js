"use strict";

import express from "express";
import authRouter from "./auth.mjs";
import slimeRouter from "./slimes.mjs";

const router = express.Router();

router.use("/", authRouter);
router.use("/statuses", slimeRouter);

export default router;