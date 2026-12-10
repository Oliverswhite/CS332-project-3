"use strict";

import argon2 from "argon2";
import { ObjectId } from "mongodb";
import sanitize from "mongo-sanitize";
import { getDb } from "./db.mjs";

/**
 * Get the users collection from the database connection.
 * @returns {import("mongodb").Collection} The MongoDB users collection
 */
const users = () => getDb().collection("users");

/**
 * Check whether a value is a valid MongoDB ObjectId instance or 24-char hex string.
 * @param {string|ObjectId} userId - Candidate user ID
 * @returns {boolean} True if valid ObjectId format
 */
export function isValidUserId(userId) {
    return userId instanceof ObjectId
        || (typeof userId === "string" && /^[a-f0-9]{24}$/i.test(userId));
}

/**
 * Normalize a username or screen_name by trimming and stripping a leading "@".
 * @param {string} screenName - Raw username or "@username" handle
 * @returns {string|null} Normalized username, or null if invalid
 */
export function normalizeScreenName(screenName) {
    const clean = sanitize(screenName);
    if (typeof clean !== "string") {
        return null;
    }

    const stripped = clean.trim().replace(/^@/, "");
    return stripped.length > 0 ? stripped : null;
}

/**
 * Format a MongoDB user document into the public API User object.
 * Excludes sensitive or internal fields (_id, username, email, password).
 * @param {Object|null} user - Raw user document from MongoDB
 * @returns {Object|null} Formatted user object, or null if user is missing
 */
export function formatUser(user) {
    if (!user) {
        return null;
    }

    const screenName = user.username?.startsWith("@")
        ? user.username
        : `@${user.username}`;

    const formatted = {
        id_str: user._id.toString(),
        name: user.name ?? user.username,
        screen_name: screenName,
        description: user.description ?? null,
        created: user.created,
        followers_count: user.followers_count ?? 0,
        friends_count: user.friends_count ?? 0,
        favorites_count: user.favorites_count ?? 0,
        statuses_count: user.statuses_count ?? 0,
        profile_image_url: user.profile_image_url ?? "",
        friends: user.friends ?? []
    };

    // Preserve absence of favorited_slimes for users without the field (e.g., choongsool)
    if (user.favorited_slimes !== undefined) {
        formatted.favorited_slimes = user.favorited_slimes;
    }

    return formatted;
}

/**
 * Find a user by their exact database username (includes password for auth).
 * @param {string} username - Database username without "@"
 * @returns {Promise<Object|null>} User document or null
 */
export function findByUsername(username) {
    const clean = sanitize(username);
    if (typeof clean !== "string" || !clean) {
        return null;
    }

    return users().findOne({ username: clean });
}

/**
 * Find a user by screen_name (accepts with or without a leading "@").
 * @param {string} screenName - Handle or username to look up
 * @returns {Promise<Object|null>} User document or null
 */
export function findByScreenName(screenName) {
    const username = normalizeScreenName(screenName);
    if (!username) {
        return null;
    }

    return users().findOne({ username });
}

/**
 * Find a user by their MongoDB ObjectId or 24-character hex string.
 * @param {string|ObjectId} userId - User ID to look up
 * @returns {Promise<Object|null>} User document or null if invalid/not found
 */
export function findByUserId(userId) {
    if (!isValidUserId(userId)) {
        return null;
    }

    return users().findOne({ _id: new ObjectId(userId) });
}

/**
 * Create a new user account with an Argon2id-hashed password.
 * @param {string} username - Unique username (without "@")
 * @param {string} password - Plaintext password to hash before storage
 * @returns {Promise<Object>} Newly inserted user document
 */
export async function createUser(username, password) {
    const passwordHash = await argon2.hash(password);

    const newUser = {
        username,
        password: passwordHash,
        name: username,
        description: null,
        created: new Date().toISOString(),
        followers_count: 0,
        friends_count: 0,
        favorites_count: 0,
        statuses_count: 0,
        profile_image_url: "",
        friends: []
    };

    const result = await users().insertOne(newUser);

    return {
        ...newUser,
        _id: result.insertedId
    };
}

/**
 * Atomically update fields on a user document and return the updated document.
 * @param {string|ObjectId} userId - Authenticated user's ID
 * @param {Object} updates - Sanitized field updates for $set
 * @returns {Promise<Object|null>} Updated user document or null
 */
function updateUserFields(userId, updates) {
    if (!isValidUserId(userId)) {
        return null;
    }

    return users().findOneAndUpdate(
        { _id: new ObjectId(userId) },
        { $set: sanitize(updates) },
        { returnDocument: "after" }
    );
}

/**
 * Update a user's display name.
 * @param {string|ObjectId} userId - Authenticated user's ID
 * @param {string} displayName - New display name
 * @returns {Promise<Object|null>} Updated user document or null
 */
export const updateDisplayName = (userId, displayName) =>
    updateUserFields(userId, { name: displayName });

/**
 * Update a user's biography/description.
 * @param {string|ObjectId} userId - Authenticated user's ID
 * @param {string|null} description - New bio string or null
 * @returns {Promise<Object|null>} Updated user document or null
 */
export const updateDescription = (userId, description) =>
    updateUserFields(userId, { description });
