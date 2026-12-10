"use strict";

import { ObjectId } from "mongodb";
import { getDb } from "./db.mjs";
import { findByUserId } from "./users.mjs";

// get the database collections
const slimes = () => getDb().collection("slimes");
const users = () => getDb().collection("users");

/**
 * Find a slime by its ID.
 */
export const findBySlimeId = (slimeId) =>
    slimes().findOne({ _id: new ObjectId(slimeId) });


/**
 * Find replies to a slime, ordered from newest to oldest.
 */
export async function findReplies(slimeId, count) {

    let query = slimes().find({
        in_reply_to_status_id_str: slimeId
    }).sort({ created_at: -1, _id: -1 });

    // limit the number of replies if count is provided
    if (count !== undefined) {
        query = query.limit(count);
    }

    return query.toArray();
}


/**
 * Extract hashtags, mentions, and URLs from slime text.
 */
export function formatEntities(text) {

    return {
        hashtags: (text.match(/#\w+/g) ?? [])
            .map(tag => tag.toLowerCase()),

        user_mentions: text.match(/@\w+/g) ?? [],

        urls: text.match(/https?:\/\/[^\s]+/g) ?? [],

        media: []
    };
}


/**
 * Temporarily format a user into the expected API structure.
 * Replace with the shared formatUser function when available.
 */
function formatAuthor(author) {

    if (!author) {
        return null;
    }

    const formattedUser = {
        id_str: author._id.toString(),
        name: author.name,
        screen_name: `@${author.username}`,
        description: author.description,
        created: author.created,
        followers_count: author.followers_count,
        friends_count: author.friends_count,
        favorites_count: author.favorites_count,
        statuses_count: author.statuses_count,
        profile_image_url: author.profile_image_url,
        friends: author.friends
    };

    // only include favorites if the field exists
    if (author.favorited_slimes !== undefined) {
        formattedUser.favorited_slimes = author.favorited_slimes;
    }

    return formattedUser;
}


/**
 * Retrieve the original slime, skipping intermediate reslimes.
 */
export async function findOriginalSlime(slime) {

    const visited = new Set();

    while (slime?.reslimed_status_id_str) {

        const id = slime._id.toString();

        // prevent circular references
        if (visited.has(id)) {
            return null;
        }

        visited.add(id);

        slime = await findBySlimeId(
            slime.reslimed_status_id_str
        );
    }

    return slime;
}


/**
 * Format a slime into the required API response structure.
 */
export async function formatSlime(
    slime, userId, includeInteractionStatus = true
) {

    // retrieve and format the author
    const author = await findByUserId(slime.user_id_str);

    const formattedSlime = {
        ...slime,
        _id: slime._id.toString(),
        id_str: slime._id.toString(),
        user: formatAuthor(author)
    };

    let originalId = slime._id.toString();

    // embed the original slime if this is a reslime
    if (slime.reslimed_status_id_str) {

        const originalSlime = await findOriginalSlime(slime);

        if (originalSlime) {

            originalId = originalSlime._id.toString();

            formattedSlime.reslimed_status_id_str = originalId;

            formattedSlime.reslimed_status = await formatSlime(
                originalSlime, userId, false
            );
        }
    }

    // determine interaction status for the authenticated user
    if (includeInteractionStatus) {

        const currentUser = await findByUserId(userId);

        formattedSlime.favorited =
            currentUser?.favorited_slimes?.includes(originalId)
            ?? false;

        const existingReslime = await slimes().findOne({
            user_id_str: userId,
            reslimed_status_id_str: originalId
        });

        formattedSlime.reslimed = existingReslime !== null;
    }

    return formattedSlime;
}


/**
 * Create a new slime or reply.
 */
export async function createSlime(text, userId, parent = null) {

    const newSlime = {
        created_at: new Date().toISOString(),
        text: text,
        user_id_str: userId,
        reply_count: 0,
        reslime_count: 0,
        favorite_count: 0,
        entities: formatEntities(text)
    };

    // include reply information if replying to another slime
    if (parent) {
        newSlime.in_reply_to_status_id_str =
            parent._id.toString();

        newSlime.in_reply_to_user_id_str =
            parent.user_id_str;
    }

    // insert the new slime
    const result = await slimes().insertOne(newSlime);

    // increase the author's status count
    await users().updateOne(
        { _id: new ObjectId(userId) },
        { $inc: { statuses_count: 1 } }
    );

    // increase the parent's reply count
    if (parent) {
        await slimes().updateOne(
            { _id: parent._id },
            { $inc: { reply_count: 1 } }
        );
    }

    return {
        ...newSlime,
        _id: result.insertedId
    };
}


/**
 * Delete a slime and update related database information.
 */
export async function deleteSlime(slime, userId) {

    const slimeId = slime._id.toString();

    // only delete if the authenticated user owns the slime
    const result = await slimes().deleteOne({
        _id: slime._id,
        user_id_str: userId
    });

    if (result.deletedCount === 0) {
        return false;
    }

    // decrease the author's status count for original posts
    // and replies, but not for reslimes
    if (!slime.reslimed_status_id_str) {
        await users().updateOne(
            {
                _id: new ObjectId(userId),
                statuses_count: { $gt: 0 }
            },
            { $inc: { statuses_count: -1 } }
        );
    }

    // decrease the parent's reply count if this was a reply
    if (slime.in_reply_to_status_id_str) {
        await slimes().updateOne(
            {
                _id: new ObjectId(
                    slime.in_reply_to_status_id_str
                ),
                reply_count: { $gt: 0 }
            },
            { $inc: { reply_count: -1 } }
        );
    }

    // decrease the original slime's reslime count
    // if the deleted slime was a reslime
    if (slime.reslimed_status_id_str) {
        await slimes().updateOne(
            {
                _id: new ObjectId(
                    slime.reslimed_status_id_str
                ),
                reslime_count: { $gt: 0 }
            },
            { $inc: { reslime_count: -1 } }
        );
    }

    // remove favorites referencing the deleted slime
    await users().updateMany(
        {
            favorited_slimes: slimeId,
            favorites_count: { $gt: 0 }
        },
        {
            $pull: { favorited_slimes: slimeId },
            $inc: { favorites_count: -1 }
        }
    );

    // remove reslimes referencing the deleted original
    await slimes().deleteMany({
        reslimed_status_id_str: slimeId
    });

    return true;
}