"use strict";

import sanitize from "mongo-sanitize";

import {
    createUser,
    findByScreenName,
    findByUserId,
    findByUsername,
    formatUser,
    isValidUserId,
    normalizeScreenName,
    updateDescription,
    updateDisplayName
} from "../models/users.mjs";

/**
 * Extract a parameter from req.body (preserving explicit null) or fall back to req.query.
 * @param {import("express").Request} req - Express request object
 * @param {string} name - Parameter name
 * @returns {*} Sanitized parameter value or undefined
 */
function getParam(req, name) {
    if (req.body && Object.hasOwn(req.body, name)) {
        return sanitize(req.body[name]);
    }
    return sanitize(req.query?.[name]);
}

/**
 * Send a formatted user JSON response or 404 if the user does not exist.
 * @param {import("express").Response} res - Express response object
 * @param {Object|null} user - MongoDB user document
 * @returns {import("express").Response} JSON response
 */
function respondWithUser(res, user) {
    if (!user) {
        return res.status(404).json({ error: "User not found." });
    }

    return res.json(formatUser(user));
}

/**
 * GET /api/user/get.json
 * Retrieve information for a user by user_id, screen_name, or current session.
 */
export async function getUser(req, res, next) {
    try {
        const { user_id: userId, screen_name: screenName } = sanitize(req.query ?? {});
        let user;

        if (userId !== undefined) {
            if (!isValidUserId(userId)) {
                return res.status(400).json({ error: "Invalid user ID." });
            }
            user = await findByUserId(userId);
        } else if (screenName !== undefined) {
            const normalized = normalizeScreenName(screenName);
            if (!normalized || /\s/.test(normalized) || normalized.includes("@")) {
                return res.status(400).json({ error: "Invalid screen name." });
            }
            user = await findByScreenName(normalized);
        } else {
            user = await findByUserId(req.session.userId);
        }

        return respondWithUser(res, user);
    } catch (e) {
        next(e);
    }
}

/**
 * POST /api/user/create.json
 * Register a new SlugFest user without starting a session.
 */
export async function registerUser(req, res, next) {
    try {
        const { username, password } = sanitize(req.body ?? {});

        if (typeof username !== "string" || typeof password !== "string" || !password) {
            return res.status(400).json({ error: "username and password are required." });
        }

        const cleanUsername = normalizeScreenName(username);
        if (!cleanUsername || /\s/.test(cleanUsername) || cleanUsername.includes("@")) {
            return res.status(400).json({ error: "Invalid username." });
        }

        // Prevent duplicate screen names
        if (await findByUsername(cleanUsername)) {
            return res.status(409).json({ error: "Username already exists." });
        }

        const created = await createUser(cleanUsername, password);
        return res.json(formatUser(created));
    } catch (e) {
        next(e);
    }
}

/**
 * PUT /api/user/display-name.json
 * Update the authenticated user's display name.
 */
export async function setDisplayName(req, res, next) {
    try {
        const displayName = getParam(req, "display_name");

        if (typeof displayName !== "string" || displayName.trim().length === 0) {
            return res.status(400).json({ error: "display_name is required." });
        }

        const updated = await updateDisplayName(req.session.userId, displayName.trim());
        return respondWithUser(res, updated);
    } catch (e) {
        next(e);
    }
}

/**
 * PUT /api/user/description.json
 * Update the authenticated user's profile biography.
 */
export async function setDescription(req, res, next) {
    try {
        const description = getParam(req, "description");

        // Allow string (including empty string) or null since description is nullable
        if (description === undefined || (description !== null && typeof description !== "string")) {
            return res.status(400).json({ error: "description must be a string or null." });
        }

        const updated = await updateDescription(req.session.userId, description);
        return respondWithUser(res, updated);
    } catch (e) {
        next(e);
    }
}
