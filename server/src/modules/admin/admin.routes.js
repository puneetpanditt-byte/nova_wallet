
import { Router } from "express";
import rateLimit from "express-rate-limit";

import {
    adminAuthenticate
} from "../../middleware/adminAuth.js";

import {
    requireAdminRole
} from "./admin.service.js";

import {
    adminLoginController,
    adminLogoutController,
    adminDashboardController,
    adminUsersController,
    adminUserDetailsController,
    adminUpdateUserStatusController,
    adminUpdateWalletStatusController,
    adminAuditLogsController,
    adminAddFundsController
} from "./admin.controller.js";

const router = Router();

// ==========================================
// RATE LIMITERS
// ==========================================

const adminLoginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 5,
    standardHeaders: "draft-8",
    legacyHeaders: false
});

const adminReadLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 100,
    standardHeaders: "draft-8",
    legacyHeaders: false
});

const adminWriteLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 30,
    standardHeaders: "draft-8",
    legacyHeaders: false
});

// ==========================================
// ROLE PERMISSIONS
// ==========================================

const canRead = requireAdminRole(
    "SUPER_ADMIN",
    "ADMIN",
    "SUPPORT"
);

const canManage = requireAdminRole(
    "SUPER_ADMIN",
    "ADMIN"
);

const superAdminOnly = requireAdminRole(
    "SUPER_ADMIN"
);

// ==========================================
// PUBLIC ADMIN LOGIN
// ==========================================

router.post(
    "/auth/login",
    adminLoginLimiter,
    adminLoginController
);

// ==========================================
// PROTECTED ADMIN ROUTES
// ==========================================

// Logout
router.post(
    "/auth/logout",
    adminAuthenticate,
    adminLogoutController
);

// Dashboard
router.get(
    "/dashboard",
    adminAuthenticate,
    canRead,
    adminReadLimiter,
    adminDashboardController
);

// List users
router.get(
    "/users",
    adminAuthenticate,
    canRead,
    adminReadLimiter,
    adminUsersController
);

// Get one user
router.get(
    "/users/:userId",
    adminAuthenticate,
    canRead,
    adminReadLimiter,
    adminUserDetailsController
);

// Suspend or reactivate user
router.patch(
    "/users/:userId/status",
    adminAuthenticate,
    canManage,
    adminWriteLimiter,
    adminUpdateUserStatusController
);

// Freeze or unfreeze wallet
router.patch(
    "/wallets/:walletId/status",
    adminAuthenticate,
    canManage,
    adminWriteLimiter,
    adminUpdateWalletStatusController
);

// Add funds to user wallet
router.post(
    "/users/:userId/add-funds",
    adminAuthenticate,
    canManage,
    adminWriteLimiter,
    adminAddFundsController
);

// Audit logs - privileged access
router.get(
    "/audit-logs",
    adminAuthenticate,
    superAdminOnly,
    adminReadLimiter,
    adminAuditLogsController
);

export default router;
