
import { randomUUID } from "node:crypto";

import pool from "../../config/database.js";

// ========================================
// ERROR HELPER
// ========================================

function createTransferError(message, statusCode) {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
}

// ========================================
// FORMAT PAISE
// ========================================

function formatPaise(paise) {
    const value = String(paise);

    if (!/^\d+$/.test(value)) {
        throw new Error("Invalid balance value");
    }

    const normalized = value.padStart(3, "0");

    return `${normalized.slice(0, -2)}.${normalized.slice(-2)}`;
}

// ========================================
// CREATE MONEY TRANSFER
// ========================================

export async function createTransfer({
    senderUserId,
    recipientWalletId,
    amountPaise,
    description,
    idempotencyKey
}) {

    const amount = BigInt(amountPaise);

    if (amount <= 0n || amount > 10000000n) {
        throw createTransferError(
            "Invalid transfer amount",
            400
        );
    }

    const connection = await pool.getConnection();

    let transactionOpen = false;

    try {

        // Start MySQL transaction
        await connection.beginTransaction();

        transactionOpen = true;

        // =================================
        // 1. FIND SENDER WALLET
        // =================================

        const [senderRows] = await connection.execute(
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

        // =================================
        // 2. PREVENT SELF TRANSFER
        // =================================

        if (senderWalletId === recipientWalletId) {
            throw createTransferError(
                "You cannot transfer money to your own wallet",
                400
            );
        }

        // =================================
        // 3. LOCK BOTH WALLETS
        // =================================

        const [walletRows] = await connection.execute(
            `SELECT
                CAST(id AS CHAR) AS id,
                CAST(user_id AS CHAR) AS user_id,
                CAST(balance_paise AS CHAR) AS balance_paise,
                currency,
                status
             FROM wallets
             WHERE id IN (?, ?)
             ORDER BY id ASC
             FOR UPDATE`,
            [
                senderWalletId,
                recipientWalletId
            ]
        );

        if (walletRows.length !== 2) {
            throw createTransferError(
                "Recipient wallet not found",
                404
            );
        }

        const sender = walletRows.find(
            wallet => wallet.id === senderWalletId
        );

        const receiver = walletRows.find(
            wallet => wallet.id === recipientWalletId
        );

        if (!sender || !receiver) {
            throw createTransferError(
                "Wallet not found",
                404
            );
        }

        // =================================
        // 4. CHECK WALLET OWNERSHIP
        // =================================

        if (sender.user_id !== String(senderUserId)) {
            throw createTransferError(
                "Unauthorized sender wallet",
                403
            );
        }

        // =================================
        // 5. CHECK WALLET STATUS
        // =================================

        if (sender.status !== "ACTIVE") {
            throw createTransferError(
                "Your wallet is not active",
                403
            );
        }

        if (receiver.status !== "ACTIVE") {
            throw createTransferError(
                "Recipient wallet is not active",
                403
            );
        }

        // =================================
        // 6. CHECK CURRENCY
        // =================================

        if (sender.currency !== receiver.currency) {
            throw createTransferError(
                "Wallet currencies do not match",
                409
            );
        }

        // =================================
        // 7. CHECK IDEMPOTENCY
        // =================================

        const [existingTransactions] = await connection.execute(
            `SELECT
                CAST(id AS CHAR) AS id,
                public_id,
                CAST(sender_wallet_id AS CHAR) AS sender_wallet_id,
                CAST(receiver_wallet_id AS CHAR) AS receiver_wallet_id,
                CAST(amount_paise AS CHAR) AS amount_paise,
                currency,
                status,
                description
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

        if (existingTransactions.length > 0) {

            const existing = existingTransactions[0];

            const sameRequest =
                existing.receiver_wallet_id === recipientWalletId &&
                existing.amount_paise === amountPaise &&
                (existing.description || "") === description;

            if (!sameRequest) {
                throw createTransferError(
                    "Idempotency key was already used for another request",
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
                replayed: true
            };
        }

        // =================================
        // 8. CHECK BALANCE
        // =================================

        const currentBalance = BigInt(sender.balance_paise);

        if (currentBalance < amount) {
            throw createTransferError(
                "Insufficient wallet balance",
                400
            );
        }

        // =================================
        // 9. DEBIT SENDER
        // =================================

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

        // =================================
        // 10. CREDIT RECEIVER
        // =================================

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
                "Unable to credit receiver wallet",
                400
            );
        }

        // =================================
        // 11. CREATE TRANSACTION RECORD
        // =================================

        const publicId = randomUUID();

        const [transactionResult] = await connection.execute(
            `INSERT INTO transactions
            (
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
                idempotencyKey,
                senderWalletId,
                recipientWalletId,
                amountPaise,
                sender.currency,
                description || null
            ]
        );

        const transactionId = transactionResult.insertId;

        // =================================
        // 12. CREATE DOUBLE ENTRY LEDGER
        // =================================

        await connection.execute(
            `INSERT INTO ledger_entries
            (
                transaction_id,
                wallet_id,
                entry_type,
                amount_paise
            )
            VALUES
            (?, ?, 'DEBIT', ?),
            (?, ?, 'CREDIT', ?)`,
            [
                transactionId,
                senderWalletId,
                amountPaise,

                transactionId,
                recipientWalletId,
                amountPaise
            ]
        );

        // =================================
        // 13. GET UPDATED BALANCE
        // =================================

        const [updatedWallet] = await connection.execute(
            `SELECT CAST(balance_paise AS CHAR) AS balance_paise
             FROM wallets
             WHERE id = ?
             LIMIT 1`,
            [senderWalletId]
        );

        // =================================
        // 14. COMMIT DATABASE CHANGES
        // =================================

        await connection.commit();

        transactionOpen = false;

        // Return receipt
        return {
            transactionId: publicId,
            amountPaise,
            amount: formatPaise(amountPaise),
            currency: sender.currency,
            status: "COMPLETED",
            senderBalancePaise: updatedWallet[0].balance_paise,
            senderBalance: formatPaise(
                updatedWallet[0].balance_paise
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
