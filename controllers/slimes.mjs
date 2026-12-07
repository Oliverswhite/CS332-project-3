"use strict";

import { ObjectId } from "mongodb";
import { findBySlimeId } from "../models/slimes.mjs";

/**
 * GET /api/statuses/show/:id.json
 * Retrieve a specific slime by its ID.
 */
export async function show(req, res, next) {
    try {
        // get the slime ID from the request
        const id = req.params.id;

        // check if the ID is valid
        if (!ObjectId.isValid(id)) {
            return res.status(400).json({
                error: "Invalid slime ID."
            });
        }

        // retrieve the slime from the database
        const slime = await findBySlimeId(id);

        // check if the slime exists
        if (!slime) {
            return res.status(404).json({
                error: "Slime not found."
            });
        }

        // return the slime as JSON
        res.json(slime);

    } catch (e) {
        next(e);
    }
}