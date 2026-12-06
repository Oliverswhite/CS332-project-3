import { ObjectId } from "mongodb";
import { getDb } from "./db.mjs";

/**
 * Get the users collection from the database connection.
 */
const users = () => getDb().collection("users");

/**
 * find a user by their username
 */
export const findByUsername = (username) => users().findOne({username});

/**
 * find a user by their userId
 * 
 */
export const findByUserId = (userId) => users().findOne({ _id: new ObjectId(userId) });


