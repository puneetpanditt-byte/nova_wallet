
import {
    randomBytes,
    randomUUID,
    createHmac
} from "node:crypto";

import jwt from "jsonwebtoken";
import pool from "../../config/database.js";

// ========================================
// CONFIGURATION
// ========================================

function getRefreshDays() {
    const days = Number(process.env.REFRESH_TOKEN_DAYS || 7);

    if (!Number.isInteger(days) || days < 1 || days > 90) {
        throw new Error("REFRESH_TOKEN_DAYS must be between 1 and 90");
    }

    return days;
}

function createSessionError(message, statusCode) {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
}

// ========================================
// TOKEN HELPERS
// ========================================

function hashRefreshToken(token) {
    if (!process.env.REFRESH_TOKEN_SECRET) {
        throw new Error("REFRESH_TOKEN_SECRET is not configured");
    }

    return createHmac(
        "sha256",
        process.env.REFRESH_TOKEN_SECRET
    )
        .update(token)
        .digest("hex");
}

function generateRefreshToken() {
    return randomBytes(48).toString("base64url");
}

function generateAccessToken(user, familyId) {
    if (!process.env.JWT_SECRET) {
        throw new Error("JWT_SECRET is not configured");
    }

    return jwt.sign(
        {
            email: user.email,
            sid: familyId
        },
        process.env.JWT_SECRET,
        {
            subject: String(user.id),
            expiresIn: process.env.JWT_ACCESS_EXPIRES_IN || "15m",
            issuer: "nova-wallet",
            audience: "nova-wallet-api"
        }
    );
}

// ========================================
// CREATE NEW SESSION
// ========================================

export async function createSession(user, metadata = {}) {
    const connection = await pool.getConnection();

    let transactionOpen = false;

    try {
        await connection.beginTransaction();
        transactionOpen = true;

        const familyId = randomUUID();

        const refreshToken = generateRefreshToken();
        const tokenHash = hashRefreshToken(refreshToken);

        const days = getRefreshDays();

        const userAgent = metadata.userAgent
            ? String(metadata.userAgent).slice(0, 500)
            : null;

        const ipAddress = metadata.ipAddress || null;

        await connection.execute(
            `INSERT INTO refresh_tokens (
                user_id,
                family_id,
                token_hash,
                user_agent,
                ip_address,
                expires_at
            )
            VALUES (
                ?,
                ?,
                ?,
                ?,
                ?,
                DATE_ADD(UTC_TIMESTAMP(), INTERVAL ${days} DAY)
            )`,
            [
                user.id,
                familyId,
                tokenHash,
                userAgent,
                ipAddress
            ]
        );

        const accessToken = generateAccessToken(user, familyId);

        await connection.commit();
        transactionOpen = false;

        return {
            accessToken,
            refreshToken,
            familyId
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

// ========================================
// REFRESH TOKEN ROTATION
// ========================================

export async function rotateRefreshToken(
    oldRefreshToken,
    metadata = {}
) {
    if (!oldRefreshToken) {
        throw createSessionError(
            "Refresh token is required",
            401
        );
    }

    const oldHash = hashRefreshToken(oldRefreshToken);
    const connection = await pool.getConnection();

    let transactionOpen = false;

    try {
        await connection.beginTransaction();
        transactionOpen = true;

        // Lock the existing refresh token and user
        const [rows] = await connection.execute(
            `SELECT
                rt.id,
                rt.user_id,
                rt.family_id,
                rt.revoked_at,
                (rt.expires_at > UTC_TIMESTAMP()) AS is_not_expired,
                u.name,
                u.email,
                u.is_verified,
                u.is_active
             FROM refresh_tokens rt
             INNER JOIN users u ON u.id = rt.user_id
             WHERE rt.token_hash = ?
             LIMIT 1
             FOR UPDATE`,
            [oldHash]
        );

        if (rows.length === 0) {
            await connection.rollback();
            transactionOpen = false;

            throw createSessionError(
                "Invalid refresh token",
                401
            );
        }

        const session = rows[0];

        // Reuse detection:
        // A previously rotated/revoked token was presented again.
        if (session.revoked_at !== null) {

            await connection.execute(
                `UPDATE refresh_tokens
                 SET revoked_at = COALESCE(revoked_at, UTC_TIMESTAMP())
                 WHERE user_id = ?
                 AND family_id = ?`,
                [session.user_id, session.family_id]
            );

            await connection.commit();
            transactionOpen = false;

            throw createSessionError(
                "Session reuse detected. Please login again.",
                401
            );
        }

        // Expired session
        if (!Number(session.is_not_expired)) {

            await connection.execute(
                `UPDATE refresh_tokens
                 SET revoked_at = UTC_TIMESTAMP()
                 WHERE id = ?`,
                [session.id]
            );

            await connection.commit();
            transactionOpen = false;

            throw createSessionError(
                "Refresh token expired. Please login again.",
                401
            );
        }

        // Account status check
        if (
            Number(session.is_active) !== 1 ||
            Number(session.is_verified) !== 1
        ) {

            await connection.execute(
                `UPDATE refresh_tokens
                 SET revoked_at = COALESCE(revoked_at, UTC_TIMESTAMP())
                 WHERE user_id = ?
                 AND family_id = ?`,
                [session.user_id, session.family_id]
            );

            await connection.commit();
            transactionOpen = false;

            throw createSessionError(
                "Account is unavailable",
                403
            );
        }

        // Generate new refresh token
        const newRefreshToken = generateRefreshToken();
        const newHash = hashRefreshToken(newRefreshToken);

        const days = getRefreshDays();

        const userAgent = metadata.userAgent
            ? String(metadata.userAgent).slice(0, 500)
            : null;

        const ipAddress = metadata.ipAddress || null;

        // Create rotated refresh token
        await connection.execute(
            `INSERT INTO refresh_tokens (
                user_id,
                family_id,
                token_hash,
                user_agent,
                ip_address,
                expires_at
            )
            VALUES (
                ?,
                ?,
                ?,
                ?,
                ?,
                DATE_ADD(UTC_TIMESTAMP(), INTERVAL ${days} DAY)
            )`,
            [
                session.user_id,
                session.family_id,
                newHash,
                userAgent,
                ipAddress
            ]
        );

        // Revoke old refresh token
        await connection.execute(
            `UPDATE refresh_tokens
             SET
                revoked_at = UTC_TIMESTAMP(),
                replaced_by_hash = ?
             WHERE id = ?
             AND revoked_at IS NULL`,
            [newHash, session.id]
        );

        const accessToken = generateAccessToken(
            {
                id: session.user_id,
                email: session.email
            },
            session.family_id
        );

        await connection.commit();
        transactionOpen = false;

        return {
            accessToken,
            refreshToken: newRefreshToken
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

// ========================================
// LOGOUT CURRENT SESSION
// ========================================

export async function revokeRefreshSession(refreshToken) {
    if (!refreshToken) {
        return false;
    }

    const tokenHash = hashRefreshToken(refreshToken);

    const connection = await pool.getConnection();

    let transactionOpen = false;

    try {
        await connection.beginTransaction();
        transactionOpen = true;

        const [rows] = await connection.execute(
            `SELECT user_id, family_id
             FROM refresh_tokens
             WHERE token_hash = ?
             LIMIT 1
             FOR UPDATE`,
            [tokenHash]
        );

        if (rows.length === 0) {
            await connection.commit();
            transactionOpen = false;
            return false;
        }

        const session = rows[0];

        // Revoke all rotated tokens of this device/session
        await connection.execute(
            `UPDATE refresh_tokens
             SET revoked_at = COALESCE(revoked_at, UTC_TIMESTAMP())
             WHERE user_id = ?
             AND family_id = ?`,
            [session.user_id, session.family_id]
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

// ========================================
// GET ACTIVE SESSIONS
// ========================================

export async function listActiveSessions(userId, currentToken = null) {

    const currentHash = currentToken
        ? hashRefreshToken(currentToken)
        : null;

    const [rows] = await pool.execute(
        `SELECT
            rt.id,
            rt.token_hash,
            rt.family_id,
            rt.user_agent,
            rt.ip_address,
            rt.created_at,
            rt.expires_at
         FROM refresh_tokens rt
         INNER JOIN (
            SELECT family_id, MAX(id) AS latest_id
            FROM refresh_tokens
            WHERE user_id = ?
            GROUP BY family_id
         ) latest ON latest.latest_id = rt.id
         WHERE rt.user_id = ?
         AND rt.revoked_at IS NULL
         AND rt.expires_at > UTC_TIMESTAMP()
         ORDER BY rt.created_at DESC`,
        [userId, userId]
    );

    return rows.map(row => ({
        sessionId: String(row.id),
        device: row.user_agent,
        ipAddress: row.ip_address,
        createdAt: row.created_at,
        expiresAt: row.expires_at,
        isCurrent: currentHash
            ? row.token_hash === currentHash
            : false
    }));
}

// ========================================
// REVOKE ONE DEVICE SESSION
// ========================================

export async function revokeSessionById(userId, sessionId) {

    const connection = await pool.getConnection();

    let transactionOpen = false;

    try {
        await connection.beginTransaction();
        transactionOpen = true;

        const [rows] = await connection.execute(
            `SELECT family_id
             FROM refresh_tokens
             WHERE id = ?
             AND user_id = ?
             AND revoked_at IS NULL
             AND expires_at > UTC_TIMESTAMP()
             LIMIT 1
             FOR UPDATE`,
            [sessionId, userId]
        );

        if (rows.length === 0) {
            await connection.rollback();
            transactionOpen = false;
            return false;
        }

        await connection.execute(
            `UPDATE refresh_tokens
             SET revoked_at = COALESCE(revoked_at, UTC_TIMESTAMP())
             WHERE user_id = ?
             AND family_id = ?`,
            [userId, rows[0].family_id]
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

// ========================================
// LOGOUT ALL DEVICES
// ========================================

export async function revokeAllSessions(userId) {

    const [result] = await pool.execute(
        `UPDATE refresh_tokens
         SET revoked_at = COALESCE(revoked_at, UTC_TIMESTAMP())
         WHERE user_id = ?`,
        [userId]
    );

    return result.affectedRows;
}
