
import {
    adminLoginSchema,
    adminUserListSchema,
    adminUserIdSchema,
    adminWalletIdSchema,
    adminUserStatusSchema,
    adminWalletStatusSchema,
    adminAuditQuerySchema
} from "./admin.validation.js";

import {
    loginAdmin,
    logoutAdmin,
    getAdminDashboardStats,
    getAdminUsers,
    getAdminUserDetails,
    updateAdminUserStatus,
    updateAdminWalletStatus,
    getAdminAuditLogs
} from "./admin.service.js";

// Request metadata for audit logs
function getMetadata(req) {
    return {
        ipAddress: req.ip,
        userAgent: req.get("user-agent")
    };
}

// ==========================================
// ADMIN LOGIN
// ==========================================

export async function adminLoginController(req, res) {

    const validation = adminLoginSchema.safeParse(req.body);

    if (!validation.success) {
        return res.status(400).json({
            success: false,
            message: "Invalid login details"
        });
    }

    try {

        const result = await loginAdmin(
            validation.data.email,
            validation.data.password,
            getMetadata(req)
        );

        return res.status(200).json({
            success: true,
            message: "Admin login successful",
            data: result
        });

    } catch (error) {

        console.error("Admin Login Error:", error.message);

        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.statusCode
                ? error.message
                : "Admin login failed"
        });
    }
}

// ==========================================
// ADMIN LOGOUT
// ==========================================

export async function adminLogoutController(req, res) {

    try {

        await logoutAdmin(
            req.admin,
            getMetadata(req)
        );

        return res.status(200).json({
            success: true,
            message: "Admin logged out successfully"
        });

    } catch (error) {

        console.error("Admin Logout Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to logout admin"
        });
    }
}

// ==========================================
// ADMIN DASHBOARD
// ==========================================

export async function adminDashboardController(req, res) {

    try {

        const stats = await getAdminDashboardStats();

        return res.status(200).json({
            success: true,
            message: "Admin dashboard statistics fetched successfully",
            data: {
                admin: {
                    id: req.admin.id,
                    name: req.admin.name,
                    email: req.admin.email,
                    role: req.admin.role
                },
                statistics: stats
            }
        });

    } catch (error) {

        console.error("Admin Dashboard Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to fetch dashboard statistics"
        });
    }
}

// ==========================================
// LIST USERS
// ==========================================

export async function adminUsersController(req, res) {

    const validation = adminUserListSchema.safeParse(req.query);

    if (!validation.success) {
        return res.status(400).json({
            success: false,
            message: "Invalid user search parameters"
        });
    }

    try {

        const result = await getAdminUsers(
            validation.data
        );

        return res.status(200).json({
            success: true,
            message: "Users fetched successfully",
            data: result
        });

    } catch (error) {

        console.error("Admin Users Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to fetch users"
        });
    }
}

// ==========================================
// USER DETAILS
// ==========================================

export async function adminUserDetailsController(req, res) {

    const validation = adminUserIdSchema.safeParse(req.params);

    if (!validation.success) {
        return res.status(400).json({
            success: false,
            message: "Invalid user ID"
        });
    }

    try {

        const user = await getAdminUserDetails(
            validation.data.userId
        );

        return res.status(200).json({
            success: true,
            message: "User details fetched successfully",
            data: { user }
        });

    } catch (error) {

        console.error("Admin User Details Error:", error.message);

        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.statusCode
                ? error.message
                : "Unable to fetch user details"
        });
    }
}

// ==========================================
// SUSPEND / REACTIVATE USER
// ==========================================

export async function adminUpdateUserStatusController(req, res) {

    const paramsValidation = adminUserIdSchema.safeParse(req.params);
    const bodyValidation = adminUserStatusSchema.safeParse(req.body);

    if (!paramsValidation.success || !bodyValidation.success) {
        return res.status(400).json({
            success: false,
            message: "Invalid user status request"
        });
    }

    try {

        const result = await updateAdminUserStatus(
            req.admin,
            paramsValidation.data.userId,
            bodyValidation.data.status,
            getMetadata(req)
        );

        return res.status(200).json({
            success: true,
            message: "User status updated successfully",
            data: { user: result }
        });

    } catch (error) {

        console.error("User Status Error:", error.message);

        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.statusCode
                ? error.message
                : "Unable to update user status"
        });
    }
}

// ==========================================
// FREEZE / UNFREEZE WALLET
// ==========================================

export async function adminUpdateWalletStatusController(req, res) {

    const paramsValidation = adminWalletIdSchema.safeParse(req.params);
    const bodyValidation = adminWalletStatusSchema.safeParse(req.body);

    if (!paramsValidation.success || !bodyValidation.success) {
        return res.status(400).json({
            success: false,
            message: "Invalid wallet status request"
        });
    }

    try {

        const result = await updateAdminWalletStatus(
            req.admin,
            paramsValidation.data.walletId,
            bodyValidation.data.status,
            getMetadata(req)
        );

        return res.status(200).json({
            success: true,
            message: "Wallet status updated successfully",
            data: { wallet: result }
        });

    } catch (error) {

        console.error("Wallet Status Error:", error.message);

        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.statusCode
                ? error.message
                : "Unable to update wallet status"
        });
    }
}

// ==========================================
// AUDIT LOGS
// ==========================================

export async function adminAuditLogsController(req, res) {

    const validation = adminAuditQuerySchema.safeParse(req.query);

    if (!validation.success) {
        return res.status(400).json({
            success: false,
            message: "Invalid audit log filters"
        });
    }

    try {

        const result = await getAdminAuditLogs(
            validation.data
        );

        return res.status(200).json({
            success: true,
            message: "Audit logs fetched successfully",
            data: result
        });

    } catch (error) {

        console.error("Admin Audit Logs Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to fetch audit logs"
        });
    }
}

export async function adminAddFundsController(req, res) {
    try {
        const result = await adminService.addFundsToUserWallet(
            req.params.userId,
            req.body?.amount
        );
        return res.status(200).json({
            success: true,
            message: `₹${result.addedRupees} added to wallet`,
            data: result
        });
    } catch (error) {
        console.error("Admin Add Funds Error:", error.message);
        return res.status(400).json({
            success: false,
            message: error.message || "Unable to add funds"
        });
    }
}
