
import { Router } from "express";
import rateLimit from "express-rate-limit";

import {
    adminAuthenticate
} from "../../middleware/adminAuth.js";

import {
    requireAdminRole
} from "../admin/admin.service.js";

import {
    adminTransactionsController,
    adminTransactionDetailsController,
    adminTransactionLedgerController,
    adminReportSummaryController,
    adminDailyReportController
} from "./monitoring.controller.js";

const router = Router();

// Admin authorization
router.use(
    adminAuthenticate,
    requireAdminRole(
        "SUPER_ADMIN",
        "ADMIN",
        "SUPPORT"
    )
);

// Read rate limiter
const monitoringLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 100,
    standardHeaders: "draft-8",
    legacyHeaders: false
});

// ==========================================
// TRANSACTIONS
// ==========================================

router.get(
    "/transactions",
    monitoringLimiter,
    adminTransactionsController
);

// Ledger route must be defined before transaction details
router.get(
    "/transactions/:publicId/ledger",
    monitoringLimiter,
    adminTransactionLedgerController
);

router.get(
    "/transactions/:publicId",
    monitoringLimiter,
    adminTransactionDetailsController
);

// ==========================================
// REPORTS
// ==========================================

router.get(
    "/reports/summary",
    monitoringLimiter,
    adminReportSummaryController
);

router.get(
    "/reports/daily",
    monitoringLimiter,
    adminDailyReportController
);

export default router;
