
import { Router } from "express";
import rateLimit from "express-rate-limit";

import {
    authenticate
} from "../../middleware/auth.js";

import {
    getWalletController,
    demoTopupController
} from "./wallets.controller.js";

const router = Router();

// Demo top-up limiter
const demoTopupLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 5,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: {
        success: false,
        message: "Too many demo top-up requests"
    }
});

// GET wallet balance
router.get(
    "/",
    authenticate,
    getWalletController
);

// POST simulated wallet top-up
router.post(
    "/demo-top-up",
    authenticate,
    demoTopupLimiter,
    demoTopupController
);

export default router;
