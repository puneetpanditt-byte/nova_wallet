
import { Router } from "express";
import rateLimit from "express-rate-limit";

import {
    authenticate
} from "../../middleware/auth.js";

import {
    createTransferController
} from "./transfer.controller.js";

import {
    createQrTransferController
} from "./qr-transfer.controller.js";

const router = Router();

const transferLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 20,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: {
        success: false,
        message: "Too many transfer requests. Try again later."
    }
});

// Existing direct wallet transfer
router.post(
    "/",
    authenticate,
    transferLimiter,
    createTransferController
);

// QR-based money transfer
router.post(
    "/qr",
    authenticate,
    transferLimiter,
    createQrTransferController
);

export default router;
