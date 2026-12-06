
import {
    randomUUID,
    createHmac
} from "node:crypto";

import pool from "../../config/database.js";

// ========================================
// HELPERS
// ========================================

function createTransferError(message, statusCode) {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
}

function hashQrToken(payload) {

    if (!process.env.QR_SECRET) {
        throw new Error("QR_SECRET is not configured");
    }

    const match = /^NOVA1:([A-Za-z0-9_-]{43})$/.exec(payload);

    if (!match) {
        throw createTransferError("Invalid QR payload", 400);
    }

    return createHmac("sha256", process.env.QR_SECRET)
        .update(match[1])
        .digest("hex");
}

function createRequestHash({
    qrPayload,
    amountPaise,
    description
}) {

    return createHmac(
        "sha256",
        process.env.QR_SECRET
    )
        .update(JSON.stringify({
            qrPayload,
            amountPaise,
            description
        }))
        .digest("hex");
}

function formatPaise(paise) {

    const value = String(paise);

    if (!/^\d+$/.test(value)) {
        throw new Error("Invalid wallet balance");
    }

    const normalized = value.padStart(3, "0");

    return `${normalized.slice(0, -2)}.${normalized.slice(-2)}`;
}

function compareRequest(existing, requestHash) {

    return (
        existing.request_hash !== null &&
        existing.request_hash === requestHash
    );
}

// ========================================
// CHECK PREVIOUS IDEMPOTENT REQUEST
// ========================================

async function getPreviousTransfer(
    senderWalletId,
    idempotencyKey,
    requestHash
) {

    const [rows] = await pool.execute(
        `SELECT
            public_id,
            request_hash,
            CAST(amount_paise AS CHAR) AS amount_paise,
            currency,
            status
         FROM transactions
         WHERE sender_wallet_id = ?
         AND idempotency_key = ?
         LIMIT 1`,
        [
            senderWalletId,
            idempotencyKey
        ]
    );

    if (rows.length === 0) {
        return null;
    }

    const existing = rows[0];

    if (!compareRequest(existing, requestHash)) {
        throw createTransferError(
            "Idempotency key was already used for another request",
            409
        );
    }

    if (existing.status !== "COMPLETED") {
        throw createTransferError(
            "Previous transaction is not completed",
            409
        );
    }

    const [wallets] = await pool.execute(
        `SELECT CAST(balance_paise AS CHAR) AS balance_paise
         FROM wallets
         WHERE id = ?
         LIMIT 1`,
        [senderWalletId]
    );

    if (wallets.length === 0) {
        throw createTransferError("Sender wallet not found", 404);
    }

    return {
        transactionId: existing.public_id,
        amountPaise: existing.amount_paise,
        amount: formatPaise(existing.amount_paise),
        currency: existing.currency,
        status: existing.status,
        senderBalancePaise: wallets[0].balance_paise,
        senderBalance: formatPaise(wallets[0].balance_paise),
        replayed: true
    };
}

// ========================================
// QR MONEY TRANSFER
// ========================================

export async function createQrTransfer({
    senderUserId,
    qrPayload,
    amountPaise,
    description,
    idempotencyKey
}) {

    if (!process.env.QR_SECRET) {
        throw new Error("QR_SECRET is not configured");
    }

    const amount = BigInt(amountPaise);

    if (amount < 100n || amount > 10000000n) {
        throw createTransferError(
            "Transfer amount is outside the allowed limit",
            400
        );
    }

    const cleanDescription = description || "";

    const tokenHash = hashQrToken(qrPayload);

    const requestHash = createRequestHash({
        qrPayload,
        amountPaise,
        description: cleanDescription
    });

    // Find the sender's wallet
    const [senderRows] = await pool.execute(
        `SELECT CAST(id AS CHAR) AS id
         FROM wallets
         WHERE user_id = ?
         LIMIT 1`,
        [senderUserId]
    );

    if (senderRows.length === 0) {
        throw createTransferError(
            "Sender wallet not found",
            404
        );
    }

    const senderWalletId = senderRows[0].id;

    // Return the previous result for an identical retry.
    // This also works after the original QR has been rotated.
    const previous = await getPreviousTransfer(
        senderWalletId,
        idempotencyKey,
        requestHash
    );

    if (previous) {
        return previous;
    }

    // Preliminary QR lookup. The token will be rechecked
    // under a row lock before money is moved.
    const [qrRows] = await pool.execute(
        `SELECT CAST(wallet_id AS CHAR) AS wallet_id
         FROM wallet_qr_codes
         WHERE token_hash = ?
         AND revoked_at IS NULL
         LIMIT 1`,
        [tokenHash]
    );

    if (qrRows.length === 0) {
        throw createTransferError(
            "QR code is invalid or revoked",
            404
        );
    }

    const recipientWalletId = qrRows[0].wallet_id;

    if (senderWalletId === recipientWalletId) {
        throw createTransferError(
            "You cannot transfer money to your own wallet",
            400
        );
    }

    const connection = await pool.getConnection();

    let transactionOpen = false;

    try {

        // Start atomic financial operation
        await connection.beginTransaction();
        transactionOpen = true;

        // Lock sender and receiver wallets in consistent ID order
        const [walletRows] = await connection.execute(
            `SELECT
                CAST(w.id AS CHAR) AS id,
                CAST(w.user_id AS CHAR) AS user_id,
                CAST(w.balance_paise AS CHAR) AS balance_paise,
                w.currency,
                w.status,
                u.is_active,
                u.is_verified
             FROM wallets w
             INNER JOIN users u ON u.id = w.user_id
             WHERE w.id IN (?, ?)
             ORDER BY w.id ASC
             FOR UPDATE`,
            [
                senderWalletId,
                recipientWalletId
            ]
        );

        if (walletRows.length !== 2) {
            throw createTransferError(
                "Sender or recipient wallet not found",
                404
            );
        }

        const sender = walletRows.find(
            row => row.id === senderWalletId
        );

        const receiver = walletRows.find(
            row => row.id === recipientWalletId
        );

        if (!sender || !receiver) {
            throw createTransferError(
                "Wallet details unavailable",
                404
            );
        }

        // Check authenticated sender ownership
        if (
            sender.user_id !== String(senderUserId) ||
            Number(sender.is_active) !== 1 ||
            Number(sender.is_verified) !== 1
        ) {
            throw createTransferError(
                "Sender account is unavailable",
                403
            );
        }

        // Check recipient account
        if (
            Number(receiver.is_active) !== 1 ||
            Number(receiver.is_verified) !== 1
        ) {
            throw createTransferError(
                "Recipient account is unavailable",
                403
            );
        }

        // Check wallet status
        if (
            sender.status !== "ACTIVE" ||
            receiver.status !== "ACTIVE"
        ) {
            throw createTransferError(
                "One of the wallets is not active",
                403
            );
        }

        // Check currency
        if (sender.currency !== receiver.currency) {
            throw createTransferError(
                "Wallet currency mismatch",
                409
            );
        }

        // Check idempotency again inside transaction.
        // Wallet locks serialize concurrent requests for the sender.
        const [existingRows] = await connection.execute(
            `SELECT
                public_id,
                request_hash,
                CAST(amount_paise AS CHAR) AS amount_paise,
                currency,
                status
             FROM transactions
             WHERE sender_wallet_id = ?
             AND idempotency_key = ?
             LIMIT 1
             FOR UPDATE`,
            [
                senderWalletId,
                idempotencyKey
            ]
        );

        if (existingRows.length > 0) {

            const existing = existingRows[0];

            if (!compareRequest(existing, requestHash)) {
                throw createTransferError(
                    "Idempotency key was already used for another request",
                    409
                );
            }

            if (existing.status !== "COMPLETED") {
                throw createTransferError(
                    "Previous transaction is not completed",
                    409
                );
            }

            await connection.commit();
            transactionOpen = false;

            return {
                transactionId: existing.public_id,
                amountPaise: existing.amount_paise,
                amount: formatPaise(existing.amount_paise),
                currency: existing.currency,
                status: existing.status,
                senderBalancePaise: sender.balance_paise,
                senderBalance: formatPaise(sender.balance_paise),
                replayed: true
            };
        }

        // Verify QR is still active and unchanged.
        // Wallet rows are already locked, matching QR generation's
        // wallet-then-QR locking order.
        const [activeQrRows] = await connection.execute(
            `SELECT id
             FROM wallet_qr_codes
             WHERE wallet_id = ?
             AND token_hash = ?
             AND revoked_at IS NULL
             LIMIT 1
             FOR UPDATE`,
            [
                recipientWalletId,
                tokenHash
            ]
        );

        if (activeQrRows.length === 0) {
            throw createTransferError(
                "QR code is no longer active",
                404
            );
        }

        // Check sender balance
        if (BigInt(sender.balance_paise) < amount) {
            throw createTransferError(
                "Insufficient wallet balance",
                400
            );
        }

        // DEBIT sender
        const [debitResult] = await connection.execute(
            `UPDATE wallets
             SET balance_paise = balance_paise - ?
             WHERE id = ?
             AND balance_paise >= ?
             AND status = 'ACTIVE'`,
            [
                amountPaise,
                senderWalletId,
                amountPaise
            ]
        );

        if (debitResult.affectedRows !== 1) {
            throw createTransferError(
                "Unable to debit sender wallet",
                400
            );
        }

        // CREDIT receiver
        const [creditResult] = await connection.execute(
            `UPDATE wallets
             SET balance_paise = balance_paise + ?
             WHERE id = ?
             AND status = 'ACTIVE'`,
            [
                amountPaise,
                recipientWalletId
            ]
        );

        if (creditResult.affectedRows !== 1) {
            throw createTransferError(
                "Unable to credit recipient wallet",
                400
            );
        }

        // Create transaction record
        const publicId = randomUUID();

        const [transactionResult] = await connection.execute(
            `INSERT INTO transactions (
                public_id,
                idempotency_key,
                request_hash,
                sender_wallet_id,
                receiver_wallet_id,
                amount_paise,
                currency,
                status,
                description
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, 'COMPLETED', ?)`,
            [
                publicId,
                idempotencyKey,
                requestHash,
                senderWalletId,
                recipientWalletId,
                amountPaise,
                sender.currency,
                cleanDescription || null
            ]
        );

        // Double-entry ledger
        await connection.execute(
            `INSERT INTO ledger_entries (
                transaction_id,
                wallet_id,
                entry_type,
                amount_paise
            )
            VALUES
            (?, ?, 'DEBIT', ?),
            (?, ?, 'CREDIT', ?)`,
            [
                transactionResult.insertId,
                senderWalletId,
                amountPaise,
                transactionResult.insertId,
                recipientWalletId,
                amountPaise
            ]
        );

        // Fetch updated sender balance
        const [updatedRows] = await connection.execute(
            `SELECT CAST(balance_paise AS CHAR) AS balance_paise
             FROM wallets
             WHERE id = ?
             LIMIT 1`,
            [senderWalletId]
        );

        await connection.commit();
        transactionOpen = false;

        return {
            transactionId: publicId,
            amountPaise,
            amount: formatPaise(amountPaise),
            currency: sender.currency,
            status: "COMPLETED",
            senderBalancePaise: updatedRows[0].balance_paise,
            senderBalance: formatPaise(
                updatedRows[0].balance_paise
            ),
            replayed: false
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
