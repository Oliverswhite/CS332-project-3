"use strict";

import { ObjectId } from "mongodb";
import { getDb } from "./db.mjs";


// get the slimes collection from the database connection
const slimes = () => getDb().collection("slimes");

// find a slime by its ID
export const findBySlimeId = (slimeId) =>
    slimes().findOne({ _id: new ObjectId(slimeId) });