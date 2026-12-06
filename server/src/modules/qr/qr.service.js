
import {
    randomBytes,
    createHmac
} from "node:crypto";

import pool from "../../config/database.js";

// ========================================
// ERROR HELPER
// ========================================

function createQrError(message, statusCode) {

    const error = new Error(message);

    error.statusCode = statusCode;

    return error;

}

// ========================================
// QR TOKEN HASH
// ========================================

function hashQrToken(token) {

    if (!process.env.QR_SECRET) {
        throw new Error("QR_SECRET is not configured");
    }

    return createHmac(
        "sha256",
        process.env.QR_SECRET
    )
        .update(token)
        .digest("hex");

}

// ========================================
// GENERATE WALLET QR
// ========================================

export async function generateWalletQr(userId) {

    const connection = await pool.getConnection();

    let transactionOpen = false;

    try {

        await connection.beginTransaction();

        transactionOpen = true;

        // Find user's wallet and account status
        const [wallets] = await connection.execute(
            `SELECT
                CAST(w.id AS CHAR) AS wallet_id,
                w.status AS wallet_status,
                u.is_active,
                u.is_verified
             FROM wallets w
             INNER JOIN users u
                ON u.id = w.user_id
             WHERE w.user_id = ?
             LIMIT 1
             FOR UPDATE`,
            [userId]
        );

        if (wallets.length === 0) {

            throw createQrError(
                "Wallet not found",
                404
            );

        }

        const wallet = wallets[0];

        // Check account status
        if (
            Number(wallet.is_active) !== 1 ||
            Number(wallet.is_verified) !== 1 ||
            wallet.wallet_status !== "ACTIVE"
        ) {

            throw createQrError(
                "Wallet is not active",
                403
            );

        }

        // Generate a secure random token
        const token = randomBytes(32).toString("base64url");

        const tokenHash = hashQrToken(token);

        // Check whether QR already exists
        const [existingQr] = await connection.execute(
            `SELECT id
             FROM wallet_qr_codes
             WHERE wallet_id = ?
             LIMIT 1
             FOR UPDATE`,
            [wallet.wallet_id]
        );

        if (existingQr.length > 0) {

            // Rotate existing QR token
            await connection.execute(
                `UPDATE wallet_qr_codes
                 SET
                    token_hash = ?,
                    created_at = CURRENT_TIMESTAMP,
                    revoked_at = NULL
                 WHERE wallet_id = ?`,
                [
                    tokenHash,
                    wallet.wallet_id
                ]
            );

        } else {

            // Create first QR token
            await connection.execute(
                `INSERT INTO wallet_qr_codes
                (
                    wallet_id,
                    token_hash
                )
                VALUES (?, ?)`,
                [
                    wallet.wallet_id,
                    tokenHash
                ]
            );

        }

        await connection.commit();

        transactionOpen = false;

        // Actual token is returned only at creation/rotation.
        // Database stores only its hash.
        return {

            walletId: wallet.wallet_id,

            payload: `NOVA1:${token}`,

            format: "NOVA1",

            message: "Wallet QR generated successfully"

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
// RESOLVE WALLET QR
// ========================================

export async function resolveWalletQr(payload) {

    if (!process.env.QR_SECRET) {
        throw new Error("QR_SECRET is not configured");
    }

    // Validate QR payload format
    const match = /^NOVA1:([A-Za-z0-9_-]{43})$/.exec(payload);

    if (!match) {

        throw createQrError(
            "Invalid QR code",
            400
        );

    }

    const token = match[1];

    const tokenHash = hashQrToken(token);

    // Find active QR, wallet and recipient
    const [rows] = await pool.execute(
        `SELECT
            CAST(w.id AS CHAR) AS wallet_id,
            u.name AS recipient_name,
            w.currency,
            w.status AS wallet_status,
            u.is_active,
            u.is_verified

         FROM wallet_qr_codes q

         INNER JOIN wallets w
            ON w.id = q.wallet_id

         INNER JOIN users u
            ON u.id = w.user_id

         WHERE q.token_hash = ?
         AND q.revoked_at IS NULL

         LIMIT 1`,
        [tokenHash]
    );

    if (rows.length === 0) {

        throw createQrError(
            "QR code is invalid, revoked or expired",
            404
        );

    }

    const recipient = rows[0];

    // Check account and wallet status
    if (
        Number(recipient.is_active) !== 1 ||
        Number(recipient.is_verified) !== 1 ||
        recipient.wallet_status !== "ACTIVE"
    ) {

        throw createQrError(
            "Recipient wallet is unavailable",
            403
        );

    }

    // Do not expose recipient email or balance
    return {

        recipient: {
            walletId: recipient.wallet_id,
            name: recipient.recipient_name,
            currency: recipient.currency
        },

        status: "ACTIVE"

    };

}

// ========================================
// REVOKE WALLET QR
// ========================================

export async function revokeWalletQr(userId) {

    const [result] = await pool.execute(
        `UPDATE wallet_qr_codes q
         INNER JOIN wallets w
            ON w.id = q.wallet_id
         SET q.revoked_at = CURRENT_TIMESTAMP
         WHERE w.user_id = ?
         AND q.revoked_at IS NULL`,
        [userId]
    );

    return result.affectedRows > 0;

}
