
import pool from "../../config/database.js";

// ========================================
// FORMAT AMOUNT
// ========================================

function formatPaise(paise) {

    const value = String(paise);

    if (!/^\d+$/.test(value)) {
        throw new Error("Invalid transaction amount");
    }

    const normalized = value.padStart(3, "0");

    return `${normalized.slice(0, -2)}.${normalized.slice(-2)}`;
}

// ========================================
// GET USER WALLET ID
// ========================================

async function getWalletId(userId) {

    const [wallets] = await pool.execute(
        `SELECT CAST(id AS CHAR) AS id
         FROM wallets
         WHERE user_id = ?
         LIMIT 1`,
        [userId]
    );

    if (wallets.length === 0) {

        const error = new Error("Wallet not found");

        error.statusCode = 404;

        throw error;
    }

    return wallets[0].id;
}

// ========================================
// GET TRANSACTION HISTORY
// ========================================

export async function getTransactionHistory(
    userId,
    { page, limit }
) {

    const walletId = await getWalletId(userId);

    const offset = (page - 1) * limit;

    // Count total transactions
    const [countResult] = await pool.execute(
        `SELECT COUNT(*) AS total
         FROM transactions
         WHERE sender_wallet_id = ?
         OR receiver_wallet_id = ?`,
        [
            walletId,
            walletId
        ]
    );

    const total = Number(countResult[0].total);

    // Fetch transaction records
    const [rows] = await pool.execute(
        `SELECT

            t.public_id AS transactionId,

            CAST(t.amount_paise AS CHAR) AS amountPaise,

            t.currency,

            t.status,

            t.description,

            t.created_at AS createdAt,

            CASE
                WHEN t.sender_wallet_id = ?
                THEN 'SENT'
                ELSE 'RECEIVED'
            END AS direction,

            CASE
                WHEN t.sender_wallet_id = ?
                THEN CAST(t.receiver_wallet_id AS CHAR)
                ELSE CAST(t.sender_wallet_id AS CHAR)
            END AS counterpartyWalletId,

            CASE
                WHEN t.sender_wallet_id = ?
                THEN receiver_user.name
                ELSE sender_user.name
            END AS counterpartyName

         FROM transactions t

         INNER JOIN wallets sender_wallet
            ON sender_wallet.id = t.sender_wallet_id

         INNER JOIN users sender_user
            ON sender_user.id = sender_wallet.user_id

         INNER JOIN wallets receiver_wallet
            ON receiver_wallet.id = t.receiver_wallet_id

         INNER JOIN users receiver_user
            ON receiver_user.id = receiver_wallet.user_id

         WHERE
            t.sender_wallet_id = ?
            OR t.receiver_wallet_id = ?

         ORDER BY t.created_at DESC, t.id DESC

         LIMIT ? OFFSET ?`,

        [
            walletId,
            walletId,
            walletId,
            walletId,
            walletId,
            limit,
            offset
        ]
    );

    const transactions = rows.map(transaction => ({

        transactionId: transaction.transactionId,

        amountPaise: transaction.amountPaise,

        amount: formatPaise(transaction.amountPaise),

        currency: transaction.currency,

        status: transaction.status,

        direction: transaction.direction,

        counterparty: {
            walletId: transaction.counterpartyWalletId,
            name: transaction.counterpartyName
        },

        description: transaction.description,

        createdAt: transaction.createdAt

    }));

    return {

        transactions,

        pagination: {
            currentPage: page,
            perPage: limit,
            totalRecords: total,
            totalPages: Math.ceil(total / limit)
        }

    };
}

// ========================================
// GET SINGLE TRANSACTION / RECEIPT
// ========================================

export async function getTransactionDetails(
    userId,
    publicId
) {

    const walletId = await getWalletId(userId);

    const [rows] = await pool.execute(
        `SELECT

            t.public_id AS transactionId,

            CAST(t.amount_paise AS CHAR) AS amountPaise,

            t.currency,

            t.status,

            t.description,

            t.created_at AS createdAt,

            CASE
                WHEN t.sender_wallet_id = ?
                THEN 'SENT'
                ELSE 'RECEIVED'
            END AS direction,

            CASE
                WHEN t.sender_wallet_id = ?
                THEN CAST(t.receiver_wallet_id AS CHAR)
                ELSE CAST(t.sender_wallet_id AS CHAR)
            END AS counterpartyWalletId,

            CASE
                WHEN t.sender_wallet_id = ?
                THEN receiver_user.name
                ELSE sender_user.name
            END AS counterpartyName

         FROM transactions t

         INNER JOIN wallets sender_wallet
            ON sender_wallet.id = t.sender_wallet_id

         INNER JOIN users sender_user
            ON sender_user.id = sender_wallet.user_id

         INNER JOIN wallets receiver_wallet
            ON receiver_wallet.id = t.receiver_wallet_id

         INNER JOIN users receiver_user
            ON receiver_user.id = receiver_wallet.user_id

         WHERE
            t.public_id = ?
            AND (
                t.sender_wallet_id = ?
                OR t.receiver_wallet_id = ?
            )

         LIMIT 1`,

        [
            walletId,
            walletId,
            walletId,
            publicId,
            walletId,
            walletId
        ]
    );

    if (rows.length === 0) {

        const error = new Error("Transaction not found");

        error.statusCode = 404;

        throw error;
    }

    const transaction = rows[0];

    return {

        transactionId: transaction.transactionId,

        amountPaise: transaction.amountPaise,

        amount: formatPaise(transaction.amountPaise),

        currency: transaction.currency,

        status: transaction.status,

        direction: transaction.direction,

        counterparty: {
            walletId: transaction.counterpartyWalletId,
            name: transaction.counterpartyName
        },

        description: transaction.description,

        createdAt: transaction.createdAt

    };
}
