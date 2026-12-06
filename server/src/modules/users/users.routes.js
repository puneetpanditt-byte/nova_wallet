
import { Router } from "express";

import { authenticate } from "../../middleware/auth.js";

import {
    getMeController
} from "./users.controller.js";

const router = Router();

// Protected user profile API
router.get(
    "/me",
    authenticate,
    getMeController
);

export default router;
