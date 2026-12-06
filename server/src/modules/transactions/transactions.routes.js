
import { Router } from "express";
import rateLimit from "express-rate-limit";

import {
    authenticate
} from "../../middleware/auth.js";

import {
    getTransactionsController,
    getTransactionDetailsController
} from "./transactions.controller.js";

const router = Router();

// Transaction read rate limiter
const transactionLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 100,
    standardHeaders: "draft-8",
    legacyHeaders: false
});

// Get transaction history
router.get(
    "/",
    authenticate,
    transactionLimiter,
    getTransactionsController
);

// Get specific transaction receipt
router.get(
    "/:publicId",
    authenticate,
    transactionLimiter,
    getTransactionDetailsController
);

export default router;
