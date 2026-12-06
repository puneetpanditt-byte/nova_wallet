
import pool from "../../config/database.js";

// ========================================
// FORMAT PAISE
// ========================================

function formatPaise(paise) {
    const value = String(paise);

    if (!/^\d+$/.test(value)) {
        throw new Error("Invalid wallet balance");
    }

    const normalized = value.padStart(3, "0");

    return `${normalized.slice(0, -2)}.${normalized.slice(-2)}`;
}

// ========================================
// ERROR HELPER
// ========================================

function createWalletError(message, statusCode) {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
}

// ========================================
// GET USER WALLET
// ========================================

export async function getUserWallet(userId) {

    const [wallets] = await pool.execute(
        `SELECT
            CAST(id AS CHAR) AS id,
            CAST(balance_paise AS CHAR) AS balance_paise,
            currency,
            status,
            created_at,
            updated_at
         FROM wallets
         WHERE user_id = ?
         LIMIT 1`,
        [userId]
    );

    if (wallets.length === 0) {
        throw createWalletError("Wallet not found", 404);
    }

    const wallet = wallets[0];

    return {
        id: wallet.id,
        balancePaise: wallet.balance_paise,
        balance: formatPaise(wallet.balance_paise),
        currency: wallet.currency,
        status: wallet.status,
        createdAt: wallet.created_at,
        updatedAt: wallet.updated_at
    };
}

// ========================================
// DEMO WALLET TOP-UP
// ========================================

export async function createDemoTopup({
    userId,
    amountPaise,
    idempotencyKey
}) {

    // Production protection
    if (
        process.env.NODE_ENV === "production" ||
        process.env.ENABLE_DEMO_TOPUP !== "true"
    ) {
        throw createWalletError(
            "Demo top-up is disabled",
            403
        );
    }

    const amount = BigInt(amountPaise);
    const maxAmount = BigInt(
        process.env.DEMO_TOPUP_MAX_PAISE || "1000000"
    );

    if (amount < 100n || amount > maxAmount) {
        throw createWalletError(
            "Demo top-up amount is outside the allowed limit",
            400
        );
    }

    const treasuryEmail =
        process.env.DEMO_TREASURY_EMAIL ||
        "demo-treasury@nova-wallet.internal";

    // Include user ID so each user's idempotency key is independent
    const scopedIdempotencyKey =
        `${userId}:${idempotencyKey}`;

    const connection = await pool.getConnection();

    let transactionOpen = false;

    try {

        // Start MySQL transaction
        await connection.beginTransaction();

        transactionOpen = true;

        // Find treasury wallet
        const [treasuryRows] = await connection.execute(
            `SELECT
                CAST(w.id AS CHAR) AS id,
                CAST(w.user_id AS CHAR) AS user_id
             FROM wallets w
             INNER JOIN users u ON u.id = w.user_id
             WHERE u.email = ?
             LIMIT 1`,
            [treasuryEmail]
        );

        if (treasuryRows.length === 0) {
            throw createWalletError(
                "Demo treasury wallet not found",
                500
            );
        }

        const treasuryWalletId = treasuryRows[0].id;

        // Find recipient wallet
        const [recipientRows] = await connection.execute(
            `SELECT CAST(id AS CHAR) AS id
             FROM wallets
             WHERE user_id = ?
             LIMIT 1`,
            [userId]
        );

        if (recipientRows.length === 0) {
            throw createWalletError(
                "User wallet not found",
                404
            );
        }

        const recipientWalletId = recipientRows[0].id;

        // Lock both wallets in a consistent order
        const [walletRows] = await connection.execute(
            `SELECT
                CAST(id AS CHAR) AS id,
                CAST(balance_paise AS CHAR) AS balance_paise,
                currency,
                status
             FROM wallets
             WHERE id IN (?, ?)
             ORDER BY id ASC
             FOR UPDATE`,
            [treasuryWalletId, recipientWalletId]
        );

        if (walletRows.length !== 2) {
            throw createWalletError(
                "Required wallets were not found",
                404
            );
        }

        const treasury = walletRows.find(
            wallet => wallet.id === treasuryWalletId
        );

        const recipient = walletRows.find(
            wallet => wallet.id === recipientWalletId
        );

        if (!treasury || !recipient) {
            throw createWalletError(
                "Wallet details unavailable",
                404
            );
        }

        if (
            treasury.status !== "ACTIVE" ||
            recipient.status !== "ACTIVE"
        ) {
            throw createWalletError(
                "Wallet is not active",
                403
            );
        }

        if (treasury.currency !== recipient.currency) {
            throw createWalletError(
                "Wallet currency mismatch",
                409
            );
        }

        // Check previous request for idempotency
        const [existingRows] = await connection.execute(
            `SELECT
                public_id,
                CAST(receiver_wallet_id AS CHAR) AS receiver_wallet_id,
                CAST(amount_paise AS CHAR) AS amount_paise,
                currency,
                status
             FROM transactions
             WHERE sender_wallet_id = ?
             AND idempotency_key = ?
             LIMIT 1
             FOR UPDATE`,
            [treasuryWalletId, scopedIdempotencyKey]
        );

        if (existingRows.length > 0) {

            const existing = existingRows[0];

            const sameRequest =
                existing.receiver_wallet_id === recipientWalletId &&
                existing.amount_paise === amountPaise &&
                existing.status === "COMPLETED";

            if (!sameRequest) {
                throw createWalletError(
                    "Idempotency key was already used for another request",
                    409
                );
            }

            const [balanceRows] = await connection.execute(
                `SELECT CAST(balance_paise AS CHAR) AS balance_paise
                 FROM wallets
                 WHERE id = ?`,
                [recipientWalletId]
            );

            await connection.commit();
            transactionOpen = false;

            return {
                transactionId: existing.public_id,
                amountPaise: existing.amount_paise,
                amount: formatPaise(existing.amount_paise),
                currency: existing.currency,
                status: existing.status,
                balancePaise: balanceRows[0].balance_paise,
                balance: formatPaise(balanceRows[0].balance_paise),
                replayed: true
            };
        }

        // Check treasury reserve
        if (BigInt(treasury.balance_paise) < amount) {
            throw createWalletError(
                "Demo reserve is insufficient",
                400
            );
        }

        // =================================
        // DEBIT DEMO TREASURY
        // =================================

        const [debitResult] = await connection.execute(
            `UPDATE wallets
             SET balance_paise = balance_paise - ?
             WHERE id = ?
             AND balance_paise >= ?
             AND status = 'ACTIVE'`,
            [amountPaise, treasuryWalletId, amountPaise]
        );

        if (debitResult.affectedRows !== 1) {
            throw createWalletError(
                "Unable to debit demo reserve",
                400
            );
        }

        // =================================
        // CREDIT USER WALLET
        // =================================

        const [creditResult] = await connection.execute(
            `UPDATE wallets
             SET balance_paise = balance_paise + ?
             WHERE id = ?
             AND status = 'ACTIVE'`,
            [amountPaise, recipientWalletId,]
        );

        if (creditResult.affectedRows !== 1) {
            throw createWalletError(
                "Unable to credit user wallet",
                400
            );
        }

        // =================================
        // CREATE TRANSACTION
        // =================================

        const { randomUUID } = await import("node:crypto");

        const publicId = randomUUID();

        const [transactionResult] = await connection.execute(
            `INSERT INTO transactions (
                public_id,
                idempotency_key,
                sender_wallet_id,
                receiver_wallet_id,
                amount_paise,
                currency,
                status,
                description
            )
            VALUES (?, ?, ?, ?, ?, ?, 'COMPLETED', ?)`,
            [
                publicId,
                scopedIdempotencyKey,
                treasuryWalletId,
                recipientWalletId,
                amountPaise,
                treasury.currency,
                "NOVA demo wallet top-up"
            ]
        );

        // =================================
        // DOUBLE-ENTRY LEDGER
        // =================================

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
                treasuryWalletId,
                amountPaise,

                transactionResult.insertId,
                recipientWalletId,
                amountPaise
            ]
        );

        // Get updated recipient balance
        const [updatedRows] = await connection.execute(
            `SELECT CAST(balance_paise AS CHAR) AS balance_paise
             FROM wallets
             WHERE id = ?`,
            [recipientWalletId]
        );

        // Commit
        await connection.commit();

        transactionOpen = false;

        return {
            transactionId: publicId,
            amountPaise,
            amount: formatPaise(amountPaise),
            currency: treasury.currency,
            status: "COMPLETED",
            balancePaise: updatedRows[0].balance_paise,
            balance: formatPaise(updatedRows[0].balance_paise),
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
