import { ObjectId } from "mongodb";
import { getDb } from "./db.mjs";
import { findByUserId } from "./users.mjs";

const slimes = () => getDb().collection("slimes");
const users = () => getDb().collection("users");

export function isSlimeId(id) {
    return typeof id === "string" && /^[a-f0-9]{24}$/i.test(id);
}

export function findSlime(id) {
    return slimes().findOne({ _id: new ObjectId(id) });
}

export async function listFavorites(user, count) {
    // The seed data and updates store favorite IDs in the order they were added.
    const ids = [...new Set(user.favorited_slimes ?? [])].filter(isSlimeId);
    const results = await slimes().find({
        _id: { $in: ids.map(id => new ObjectId(id)) }
    }).toArray();
    const byId = new Map(results.map(slime => [slime._id.toString(), slime]));
    return ids.map(id => byId.get(id)).filter(Boolean).slice(0, count);
}

export async function setFavorite(userId, id, enabled) {
    const favorites = { $ifNull: ["$favorited_slimes", []] };
    const updatedFavorites = enabled
        ? { $cond: [{ $in: [id, favorites] }, favorites, { $concatArrays: [favorites, [id]] }] }
        : { $filter: { input: favorites, cond: { $ne: ["$$this", id] } } };

    await users().updateOne({ _id: new ObjectId(userId) }, [
        { $set: { favorited_slimes: updatedFavorites } },
        { $set: { favorites_count: { $size: "$favorited_slimes" } } }
    ]);
}

export function listReslimes(id, count) {
    const cursor = slimes().find({ reslimed_status_id_str: id })
        .sort({ created_at: -1, _id: -1 });
    if (count === 0) return [];
    if (count !== undefined) cursor.limit(count);
    return cursor.toArray();
}

let reslimeIndex;

export async function addReslime(userId, id) {
    reslimeIndex ??= slimes().createIndex(
        { reslimed_status_id_str: 1, user_id_str: 1 },
        { unique: true, partialFilterExpression: { reslimed_status_id_str: { $type: "string" } } }
    ).catch(error => {
        reslimeIndex = undefined;
        throw error;
    });
    await reslimeIndex;

    const filter = { reslimed_status_id_str: id, user_id_str: userId };
    try {
        await slimes().updateOne(filter, {
            $setOnInsert: { created_at: new Date().toISOString().replace(/\.\d{3}Z$/, "Z") }
        }, { upsert: true });
    } catch (error) {
        // Another request can insert the same author/status pair during this upsert.
        if (error.code !== 11000 || !(await slimes().findOne(filter))) throw error;
    }
}

export function removeReslime(userId, id) {
    return slimes().deleteMany({ reslimed_status_id_str: id, user_id_str: userId });
}

// Matches the starter response fixtures until the team merges its shared formatter.
async function serializeSlime(slime) {
    const id = slime._id.toString();
    const author = await findByUserId(slime.user_id_str);
    const result = { ...slime, _id: id, id_str: id, user: null };

    if (author) {
        const {
            name, description, created, followers_count, friends_count, favorites_count,
            statuses_count, profile_image_url, favorited_slimes, friends
        } = author;
        result.user = {
            id_str: author._id.toString(), screen_name: `@${author.username}`,
            name, description, created, followers_count, friends_count, favorites_count,
            statuses_count, profile_image_url, favorited_slimes, friends
        };
    }

    if (!slime.reslimed_status_id_str) {
        [result.reply_count, result.reslime_count, result.favorite_count] = await Promise.all([
            slimes().countDocuments({ in_reply_to_status_id_str: id }),
            slimes().countDocuments({ reslimed_status_id_str: id }),
            users().countDocuments({ favorited_slimes: id })
        ]);
    }
    return result;
}

export async function formatInteractionSlime(slime, viewer) {
    const result = await serializeSlime(slime);
    const originalId = slime.reslimed_status_id_str ?? result.id_str;
    if (slime.reslimed_status_id_str) {
        const original = await findSlime(originalId);
        result.reslimed_status = original ? await serializeSlime(original) : null;
    }
    result.reslimed = Boolean(await slimes().findOne({
        reslimed_status_id_str: originalId, user_id_str: viewer._id.toString()
    }, { projection: { _id: 1 } }));
    result.favorited = (viewer.favorited_slimes ?? []).includes(originalId);
    return result;
}
