/**
 * block unauthenticated requests
 * 
 * a user counts as authenticated when they have a sessionId
 * if its missing, 400
 */
export function requireAuth(req, res, next) {
    if (!req.session?.userId) {
        return res.status(400).json({ error: "You must be logged in." });
    }

    next();
}