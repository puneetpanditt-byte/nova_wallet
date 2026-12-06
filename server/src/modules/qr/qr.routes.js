
import { Router } from "express";
import rateLimit from "express-rate-limit";

import {
    authenticate
} from "../../middleware/auth.js";

import {
    generateQrController,
    resolveQrController,
    revokeQrController
} from "./qr.controller.js";

const router = Router();

// Generate QR limiter
const generateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 5,
    standardHeaders: "draft-8",
    legacyHeaders: false
});

// Resolve QR limiter
const resolveLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 30,
    standardHeaders: "draft-8",
    legacyHeaders: false
});

// Generate or rotate QR
router.post(
    "/create",
    authenticate,
    generateLimiter,
    generateQrController
);

// Resolve scanned QR
router.post(
    "/resolve",
    authenticate,
    resolveLimiter,
    resolveQrController
);

// Revoke current QR
router.post(
    "/revoke",
    authenticate,
    revokeQrController
);

export default router;
