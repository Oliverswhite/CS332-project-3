import argon2 from "argon2";
import { findByUsername } from "../models/users.mjs";
import sanitize from "mongo-sanitize";

/**
 * POST /api/login
 * 
 * check the submitted password against the stored argon2 hash.
 * on success, start a new session and store the users id in it
 * 
 * Body (JSON): { username: string, password: string }
 * Responses: 200 welcome message, 400 missing parameter, 401 bad credentials.
 * The 401 message is the same for an unknown user and a wrong password, so
 * it doesn't reveal which usernames exist.
 */
export async function login(req, res, next) {
    try {
        const {username, password} = sanitize(req.body ?? {});

        // check if username and password are provided and are both strings
        if (typeof username !== "string" || typeof password !== "string" || !username || !password) {
            return res.status(400).json({ error: "username and password are required." });
        }

        const user = await findByUsername(username);

        // check if password hash is correct
        if (!user || !(await argon2.verify(user.password, password))) {
            // username doesnt exist or password is wrong
            return res.status(401).json({ error: "Invalid username or password." });
        }

        // start a new session
        req.session.regenerate((err) => {
            if (err) return next(err);
            req.session.userId = user._id.toString();
            res.json({ 
                message: `Welcome to slugfest!`,
                username: user.username, 
            });
        });

    } catch(e) {
        next(e);
    }
}


/**
 * delete the session and delete the session cookie
 */
export function logout(req, res, next) {

    // check if user is signed in
    if (!req.session?.userId) {
        return res.status(400).json({ error: "You are not logged in." });
    }

    // user is signed in, so log out
    req.session.destroy((err) => {
        if (err) return next(err);
        res.clearCookie("connect.sid");
        res.json({ message: "Goodbye!" });
    });
}