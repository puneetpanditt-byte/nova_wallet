
import { randomUUID } from "node:crypto";

import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";

import pool from "../../config/database.js";

// ==========================================
// HELPERS
// ==========================================

function createAdminError(message, statusCode) {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
}

async function writeAuditLog(
    connection,
    adminId,
    action,
    metadata = {},
    targetType = null,
    targetId = null,
    details = null
) {
    await connection.execute(
        `INSERT INTO admin_audit_logs
        (
            admin_id,
            action,
            target_type,
            target_id,
            details,
            ip_address,
            user_agent
        )
        VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
            adminId,
            action,
            targetType,
            targetId ? String(targetId) : null,
            details ? JSON.stringify(details) : null,
            metadata.ipAddress || null,
            metadata.userAgent
                ? String(metadata.userAgent).slice(0, 500)
                : null
        ]
    );
}

// ==========================================
// ROLE MIDDLEWARE
// ==========================================

export function requireAdminRole(...allowedRoles) {
    return function (req, res, next) {

        if (
            !req.admin ||
            !allowedRoles.includes(req.admin.role)
        ) {
            return res.status(403).json({
                success: false,
                message: "You do not have permission for this action"
            });
        }

        next();
    };
}

// ==========================================
// ADMIN LOGIN
// ==========================================

export async function loginAdmin(email, password, metadata = {}) {

    if (!process.env.JWT_ADMIN_SECRET) {
        throw new Error("JWT_ADMIN_SECRET is not configured");
    }

    const [admins] = await pool.execute(
        `SELECT
            id,
            name,
            email,
            password_hash,
            role,
            is_active
         FROM admin_accounts
         WHERE email = ?
         LIMIT 1`,
        [email]
    );

    if (admins.length === 0) {
        throw createAdminError(
            "Invalid email or password",
            401
        );
    }

    const admin = admins[0];

    if (Number(admin.is_active) !== 1) {
        throw createAdminError(
            "Admin account is inactive",
            403
        );
    }

    const passwordValid = await bcrypt.compare(
        password,
        admin.password_hash
    );

    if (!passwordValid) {
        throw createAdminError(
            "Invalid email or password",
            401
        );
    }

    const connection = await pool.getConnection();
    let transactionOpen = false;

    try {
        await connection.beginTransaction();
        transactionOpen = true;

        const jti = randomUUID();

        const accessToken = jwt.sign(
            {
                role: admin.role
            },
            process.env.JWT_ADMIN_SECRET,
            {
                subject: String(admin.id),
                jwtid: jti,
                expiresIn: "15m",
                issuer: "nova-wallet-admin",
                audience: "nova-wallet-admin-api"
            }
        );

        await connection.execute(
            `INSERT INTO admin_sessions
            (
                admin_id,
                jti,
                ip_address,
                user_agent,
                expires_at
            )
            VALUES (
                ?,
                ?,
                ?,
                ?,
                DATE_ADD(UTC_TIMESTAMP(), INTERVAL 15 MINUTE)
            )`,
            [
                admin.id,
                jti,
                metadata.ipAddress || null,
                metadata.userAgent
                    ? String(metadata.userAgent).slice(0, 500)
                    : null
            ]
        );

        await connection.execute(
            `UPDATE admin_accounts
             SET last_login_at = UTC_TIMESTAMP()
             WHERE id = ?`,
            [admin.id]
        );

        await writeAuditLog(
            connection,
            admin.id,
            "ADMIN_LOGIN",
            metadata,
            "ADMIN",
            admin.id,
            { role: admin.role }
        );

        await connection.commit();
        transactionOpen = false;

        return {
            admin: {
                id: String(admin.id),
                name: admin.name,
                email: admin.email,
                role: admin.role
            },
            accessToken
        };

    } catch (error) {

        if (transactionOpen) {
            await connection.rollback();
        }

        throw error;

    } finally {
        connection.release();
    }
}

// ==========================================
// ADMIN LOGOUT
// ==========================================

export async function logoutAdmin(admin, metadata = {}) {

    const connection = await pool.getConnection();
    let transactionOpen = false;

    try {
        await connection.beginTransaction();
        transactionOpen = true;

        await connection.execute(
            `UPDATE admin_sessions
             SET revoked_at = COALESCE(
                revoked_at,
                UTC_TIMESTAMP()
             )
             WHERE admin_id = ?
             AND jti = ?
             AND revoked_at IS NULL`,
            [admin.id, admin.jti]
        );

        await writeAuditLog(
            connection,
            admin.id,
            "ADMIN_LOGOUT",
            metadata,
            "ADMIN",
            admin.id
        );

        await connection.commit();
        transactionOpen = false;

        return true;

    } catch (error) {

        if (transactionOpen) {
            await connection.rollback();
        }

        throw error;

    } finally {
        connection.release();
    }
}

// ==========================================
// DASHBOARD STATISTICS
// ==========================================

export async function getAdminDashboardStats() {

    const [rows] = await pool.execute(
        `SELECT

            (SELECT COUNT(*)
             FROM users) AS total_users,

            (SELECT COUNT(*)
             FROM users
             WHERE is_active = TRUE) AS active_users,

            (SELECT COUNT(*)
             FROM wallets) AS total_wallets,

            (SELECT COUNT(*)
             FROM wallets
             WHERE status = 'ACTIVE') AS active_wallets,

            (SELECT COUNT(*)
             FROM transactions) AS total_transactions,

            (SELECT COUNT(*)
             FROM transactions
             WHERE status = 'COMPLETED') AS completed_transactions,

            (SELECT COUNT(*)
             FROM transactions
             WHERE status = 'REVERSED') AS reversed_transactions,

            (SELECT COALESCE(SUM(amount_paise), 0)
             FROM transactions
             WHERE status = 'COMPLETED') AS total_transaction_volume_paise
        `
    );

    const stats = rows[0];

    return {
        totalUsers: Number(stats.total_users),
        activeUsers: Number(stats.active_users),
        totalWallets: Number(stats.total_wallets),
        activeWallets: Number(stats.active_wallets),
        totalTransactions: Number(stats.total_transactions),
        completedTransactions: Number(stats.completed_transactions),
        reversedTransactions: Number(stats.reversed_transactions),
        totalTransactionVolumePaise:
            String(stats.total_transaction_volume_paise)
    };
}

// ==========================================
// LIST USERS WITH SEARCH AND PAGINATION
// ==========================================

export async function getAdminUsers({
    page,
    limit,
    search,
    status
}) {

    const conditions = [];
    const params = [];

    if (search) {

        const searchValue = `%${search}%`;

        conditions.push(
            `(u.name LIKE ? OR u.email LIKE ? OR CAST(u.id AS CHAR) = ?)`
        );

        params.push(searchValue, searchValue, search);
    }

    if (status === "ACTIVE") {
        conditions.push("u.is_active = TRUE");
    }

    if (status === "SUSPENDED") {
        conditions.push("u.is_active = FALSE");
    }

    const whereClause = conditions.length
        ? `WHERE ${conditions.join(" AND ")}`
        : "";

    const [countRows] = await pool.execute(
        `SELECT COUNT(*) AS total
         FROM users u
         ${whereClause}`,
        params
    );

    const total = Number(countRows[0].total);

    const offset = (page - 1) * limit;

    const [users] = await pool.execute(
        `SELECT
            CAST(u.id AS CHAR) AS id,
            u.name,
            u.email,
            u.is_verified,
            u.is_active,
            u.created_at,

            CAST(w.id AS CHAR) AS wallet_id,
            CAST(w.balance_paise AS CHAR) AS balance_paise,
            w.currency,
            w.status AS wallet_status

         FROM users u

         LEFT JOIN wallets w
            ON w.user_id = u.id

         ${whereClause}

         ORDER BY u.id DESC

         LIMIT ? OFFSET ?`,
        [...params, limit, offset]
    );

    return {
        users: users.map(user => ({
            id: user.id,
            name: user.name,
            email: user.email,
            isVerified: Boolean(user.is_verified),
            isActive: Boolean(user.is_active),
            createdAt: user.created_at,

            wallet: user.wallet_id
                ? {
                    id: user.wallet_id,
                    balancePaise: user.balance_paise,
                    currency: user.currency,
                    status: user.wallet_status
                }
                : null
        })),

        pagination: {
            currentPage: page,
            perPage: limit,
            totalRecords: total,
            totalPages: Math.ceil(total / limit)
        }
    };
}

// ==========================================
// GET USER DETAILS
// ==========================================

export async function getAdminUserDetails(userId) {

    const [rows] = await pool.execute(
        `SELECT
            CAST(u.id AS CHAR) AS id,
            u.name,
            u.email,
            u.is_verified,
            u.is_active,
            u.created_at,
            u.updated_at,

            CAST(w.id AS CHAR) AS wallet_id,
            CAST(w.balance_paise AS CHAR) AS balance_paise,
            w.currency,
            w.status AS wallet_status

         FROM users u

         LEFT JOIN wallets w
            ON w.user_id = u.id

         WHERE u.id = ?

         LIMIT 1`,
        [userId]
    );

    if (rows.length === 0) {
        throw createAdminError("User not found", 404);
    }

    const user = rows[0];

    return {
        id: user.id,
        name: user.name,
        email: user.email,
        isVerified: Boolean(user.is_verified),
        isActive: Boolean(user.is_active),
        createdAt: user.created_at,
        updatedAt: user.updated_at,

        wallet: user.wallet_id
            ? {
                id: user.wallet_id,
                balancePaise: user.balance_paise,
                currency: user.currency,
                status: user.wallet_status
            }
            : null
    };
}

// ==========================================
// SUSPEND OR REACTIVATE USER
// ==========================================

export async function updateAdminUserStatus(
    admin,
    userId,
    status,
    metadata = {}
) {

    const isActive = status === "ACTIVE";

    const connection = await pool.getConnection();
    let transactionOpen = false;

    try {

        await connection.beginTransaction();
        transactionOpen = true;

        const [users] = await connection.execute(
            `SELECT id, is_active
             FROM users
             WHERE id = ?
             LIMIT 1
             FOR UPDATE`,
            [userId]
        );

        if (users.length === 0) {
            throw createAdminError("User not found", 404);
        }

        const previousStatus = Number(users[0].is_active) === 1
            ? "ACTIVE"
            : "SUSPENDED";

        // Update user status
        await connection.execute(
            `UPDATE users
             SET is_active = ?
             WHERE id = ?`,
            [isActive, userId]
        );

        // Revoke all user's refresh sessions when suspended.
        // Existing access tokens are also rejected by auth middleware
        // because it checks users.is_active.
        if (!isActive) {

            await connection.execute(
                `UPDATE refresh_tokens
                 SET revoked_at = COALESCE(
                    revoked_at,
                    UTC_TIMESTAMP()
                 )
                 WHERE user_id = ?`,
                [userId]
            );
        }

        const action = isActive
            ? "USER_REACTIVATED"
            : "USER_SUSPENDED";

        await writeAuditLog(
            connection,
            admin.id,
            action,
            metadata,
            "USER",
            userId,
            {
                previousStatus,
                newStatus: status
            }
        );

        await connection.commit();
        transactionOpen = false;

        return {
            userId: String(userId),
            previousStatus,
            newStatus: status
        };

    } catch (error) {

        if (transactionOpen) {
            await connection.rollback();
        }

        throw error;

    } finally {
        connection.release();
    }
}

// ==========================================
// FREEZE OR UNFREEZE WALLET
// ==========================================

export async function updateAdminWalletStatus(
    admin,
    walletId,
    status,
    metadata = {}
) {

    const connection = await pool.getConnection();
    let transactionOpen = false;

    try {

        await connection.beginTransaction();
        transactionOpen = true;

        const [wallets] = await connection.execute(
            `SELECT
                CAST(id AS CHAR) AS id,
                status
             FROM wallets
             WHERE id = ?
             LIMIT 1
             FOR UPDATE`,
            [walletId]
        );

        if (wallets.length === 0) {
            throw createAdminError("Wallet not found", 404);
        }

        const previousStatus = wallets[0].status;

        await connection.execute(
            `UPDATE wallets
             SET status = ?
             WHERE id = ?`,
            [status, walletId]
        );

        const action = status === "FROZEN"
            ? "WALLET_FROZEN"
            : "WALLET_UNFROZEN";

        await writeAuditLog(
            connection,
            admin.id,
            action,
            metadata,
            "WALLET",
            walletId,
            {
                previousStatus,
                newStatus: status
            }
        );

        await connection.commit();
        transactionOpen = false;

        return {
            walletId: String(walletId),
            previousStatus,
            newStatus: status
        };

    } catch (error) {

        if (transactionOpen) {
            await connection.rollback();
        }

        throw error;

    } finally {
        connection.release();
    }
}

// ==========================================
// GET ADMIN AUDIT LOGS
// ==========================================

export async function getAdminAuditLogs({
    page,
    limit,
    action
}) {

    const conditions = [];
    const params = [];

    if (action) {
        conditions.push("l.action = ?");
        params.push(action);
    }

    const whereClause = conditions.length
        ? `WHERE ${conditions.join(" AND ")}`
        : "";

    const [countRows] = await pool.execute(
        `SELECT COUNT(*) AS total
         FROM admin_audit_logs l
         ${whereClause}`,
        params
    );

    const total = Number(countRows[0].total);

    const offset = (page - 1) * limit;

    const [rows] = await pool.execute(
        `SELECT
            CAST(l.id AS CHAR) AS id,
            CAST(l.admin_id AS CHAR) AS adminId,
            a.name AS adminName,
            l.action,
            l.target_type AS targetType,
            l.target_id AS targetId,
            l.details,
            l.ip_address AS ipAddress,
            l.created_at AS createdAt

         FROM admin_audit_logs l

         INNER JOIN admin_accounts a
            ON a.id = l.admin_id

         ${whereClause}

         ORDER BY l.id DESC

         LIMIT ? OFFSET ?`,
        [...params, limit, offset]
    );

    return {
        logs: rows,
        pagination: {
            currentPage: page,
            perPage: limit,
            totalRecords: total,
            totalPages: Math.ceil(total / limit)
        }
    };
}


export async function addFundsToUserWallet(userId, amountRupees) {
    const amount = Number(amountRupees);
    if (!Number.isFinite(amount) || amount <= 0 || amount > 1000000) {
        throw new Error("Invalid amount");
    }
    const paise = Math.round(amount * 100);
    const [result] = await pool.execute(
        "UPDATE wallets SET balance_paise = balance_paise + ? WHERE user_id = ?",
        [paise, userId]
    );
    if (result.affectedRows === 0) {
        throw new Error("User wallet not found");
    }
    return { userId, addedRupees: amount };
}
