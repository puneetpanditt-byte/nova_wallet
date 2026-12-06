
import { Router } from "express";
import rateLimit from "express-rate-limit";

import { authenticate } from "../../middleware/auth.js";

import {
    refreshController,
    logoutController,
    getSessionsController,
    revokeSessionController,
    logoutAllController
} from "./session.controller.js";

const router = Router();

// Refresh API rate limit
const refreshLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 20,
    standardHeaders: "draft-8",
    legacyHeaders: false
});

// Refresh access token
router.post(
    "/refresh",
    refreshLimiter,
    refreshController
);

// Logout current device
router.post(
    "/logout",
    logoutController
);

// Get active sessions
router.get(
    "/sessions",
    authenticate,
    getSessionsController
);

// Revoke one device
router.delete(
    "/sessions/:sessionId",
    authenticate,
    revokeSessionController
);

// Logout all devices
router.post(
    "/logout-all",
    authenticate,
    logoutAllController
);

export default router;
