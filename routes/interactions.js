import express from "express";
import { requireAuth } from "../middleware/auth.mjs";
import {
    createFavorite, createReslime, destroyFavorite, destroyReslime, getFavorites, getReslimes
} from "../controllers/interactions.js";

const router = express.Router();

function authenticated(handler) {
    return [requireAuth, (req, res, next) => handler(req, res).catch(next)];
}

router.get("/favorites/list.json", ...authenticated(getFavorites));
router.post("/favorites/create.json", ...authenticated(createFavorite));
router.post("/favorites/destroy.json", ...authenticated(destroyFavorite));
router.get("/statuses/reslimes/:id.json", ...authenticated(getReslimes));
router.post("/statuses/reslime/:id.json", ...authenticated(createReslime));
router.post("/statuses/unreslime/:id.json", ...authenticated(destroyReslime));

export default router;
