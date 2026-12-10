"use strict";

import { ObjectId } from "mongodb";

import {
    findBySlimeId,
    findReplies,
    formatSlime,
    createSlime,
    deleteSlime
} from "../models/slimes.mjs";


/**
 * GET /api/statuses/show/:id.json
 * Retrieve a specific slime by its ID.
 */
export async function show(req, res, next) {

    try {

        const id = req.params.id;

        // check if the ID is valid
        if (!ObjectId.isValid(id)) {
            return res.status(400).json({
                error: "Invalid slime ID."
            });
        }

        // retrieve the slime
        const slime = await findBySlimeId(id);

        if (!slime) {
            return res.status(404).json({
                error: "Slime not found."
            });
        }

        // format and return the slime
        const formattedSlime = await formatSlime(
            slime, req.session.userId
        );

        res.json(formattedSlime);

    } catch (e) {
        next(e);
    }
}


/**
 * GET /api/statuses/replies/:id.json
 * Retrieve replies to a specific slime.
 */
export async function replies(req, res, next) {

    try {

        const id = req.params.id;
        let count;

        // check if the ID is valid
        if (!ObjectId.isValid(id)) {
            return res.status(400).json({
                error: "Invalid slime ID."
            });
        }

        // validate the optional count parameter
        if (req.query.count !== undefined) {

            count = Number(req.query.count);

            if (
                typeof req.query.count !== "string" ||
                !Number.isSafeInteger(count) ||
                count <= 0
            ) {
                return res.status(400).json({
                    error: "Count must be a positive integer."
                });
            }
        }

        // retrieve replies from the database
        const slimeReplies = await findReplies(
            new ObjectId(id).toString(), count
        );

        // format every reply
        const formattedReplies = await Promise.all(
            slimeReplies.map(slime =>
                formatSlime(slime, req.session.userId)
            )
        );

        res.json(formattedReplies);

    } catch (e) {
        next(e);
    }
}


/**
 * POST /api/statuses/update.json
 * Create a new slime or reply.
 */
export async function update(req, res, next) {

    try {

        const { status, reply_to } = req.body ?? {};

        // validate the required status parameter
        if (
            typeof status !== "string" ||
            status.trim().length === 0
        ) {
            return res.status(400).json({
                error: "Status text is required."
            });
        }

        let parent = null;

        // check if this slime is a reply
        if (reply_to !== undefined) {

            // validate the parent slime's ID
            if (
                typeof reply_to !== "string" ||
                !ObjectId.isValid(reply_to)
            ) {
                return res.status(400).json({
                    error: "Invalid reply ID."
                });
            }

            // retrieve the parent slime
            parent = await findBySlimeId(reply_to);

            if (!parent) {
                return res.status(404).json({
                    error: "Slime being replied to was not found."
                });
            }
        }

        // create the new slime
        const slime = await createSlime(
            status,
            req.session.userId,
            parent
        );

        // format and return the created slime
        const formattedSlime = await formatSlime(
            slime, req.session.userId
        );

        res.json(formattedSlime);

    } catch (e) {
        next(e);
    }
}


/**
 * POST /api/statuses/destroy/:id.json
 * Delete a slime belonging to the authenticated user.
 */
export async function destroy(req, res, next) {

    try {

        const id = req.params.id;

        // check if the ID is valid
        if (!ObjectId.isValid(id)) {
            return res.status(400).json({
                error: "Invalid slime ID."
            });
        }

        // retrieve the slime
        const slime = await findBySlimeId(id);

        if (!slime) {
            return res.status(404).json({
                error: "Slime not found."
            });
        }

        // check that the authenticated user owns the slime
        if (slime.user_id_str !== req.session.userId) {
            return res.status(403).json({
                error: "You cannot delete another user's slime."
            });
        }

        // format the slime before deleting it
        const formattedSlime = await formatSlime(
            slime, req.session.userId
        );

        // delete the slime
        const deleted = await deleteSlime(
            slime, req.session.userId
        );

        if (!deleted) {
            return res.status(404).json({
                error: "Slime could not be deleted."
            });
        }

        // return the destroyed slime
        res.json(formattedSlime);

    } catch (e) {
        next(e);
    }
}