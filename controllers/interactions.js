import { findByUserId, findByUsername } from "../models/users.mjs";
import {
    addReslime, findSlime, formatInteractionSlime, isSlimeId, listFavorites,
    listReslimes, removeReslime, setFavorite
} from "../models/interactions.js";

function parseCount(value) {
    if (value === undefined) return undefined;
    if (typeof value !== "string" || !/^\d+$/.test(value)) return NaN;
    const count = Number(value);
    return count <= 2147483647 ? count : NaN;
}

export async function getFavorites(req, res) {
    const { screen_name: screenName, user_id: userId } = req.query;
    const count = parseCount(req.query.count);
    if (Number.isNaN(count)
        || (screenName !== undefined && (typeof screenName !== "string" || !/^@?[^@\s]+$/.test(screenName)))
        || (userId !== undefined && !isSlimeId(userId))) {
        return res.status(400).json({ error: "Invalid user or count." });
    }

    const viewer = await findByUserId(req.session.userId);
    if (!viewer) return res.status(400).json({ error: "You must be logged in." });

    let target = viewer;
    if (userId !== undefined) target = await findByUserId(userId);
    else if (screenName !== undefined) target = await findByUsername(screenName.replace(/^@/, ""));
    if (!target) return res.status(404).json({ error: "User not found." });

    const favorites = await listFavorites(target, count);
    return res.json(await Promise.all(favorites.map(slime => formatInteractionSlime(slime, viewer))));
}

export async function getReslimes(req, res) {
    const count = parseCount(req.query.count);
    if (Number.isNaN(count)) return res.status(400).json({ error: "Invalid count." });

    return withOriginal(req.params.id, req, res, async (original, viewer) => {
        const results = await listReslimes(original._id.toString(), count);
        return Promise.all(results.map(slime => formatInteractionSlime(slime, viewer)));
    });
}

async function withOriginal(id, req, res, action) {
    if (!isSlimeId(id)) return res.status(400).json({ error: "A valid slime ID is required." });
    const viewer = await findByUserId(req.session.userId);
    if (!viewer) return res.status(400).json({ error: "You must be logged in." });

    const slime = await findSlime(id);
    const original = slime?.reslimed_status_id_str ? await findSlime(slime.reslimed_status_id_str) : slime;
    if (!original) return res.status(404).json({ error: "Slime not found." });
    return res.json(await action(original, viewer));
}

function favoriteHandler(enabled) {
    return (req, res) => withOriginal(req.body?.id ?? req.query.id, req, res, async (slime, viewer) => {
        await setFavorite(viewer._id, slime._id.toString(), enabled);
        return formatInteractionSlime(slime, await findByUserId(viewer._id));
    });
}

function reslimeHandler(change) {
    return (req, res) => withOriginal(req.params.id, req, res, async (slime, viewer) => {
        await change(viewer._id.toString(), slime._id.toString());
        return formatInteractionSlime(slime, viewer);
    });
}

export const createFavorite = favoriteHandler(true);
export const destroyFavorite = favoriteHandler(false);
export const createReslime = reslimeHandler(addReslime);
export const destroyReslime = reslimeHandler(removeReslime);
