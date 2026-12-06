
import pool from "../../config/database.js";

// ==========================================
// BUILD DATE FILTER
// ==========================================

function addDateFilters(conditions, params, from, to) {

    if (from && to) {

        conditions.push(
            "t.created_at >= ? AND t.created_at < DATE_ADD(?, INTERVAL 1 DAY)"
        );

        params.push(
            `${from} 00:00:00`,
            `${to} 00:00:00`
        );

    }
}

// ==========================================
// FORMAT AMOUNT
// ==========================================

function formatPaise(paise) {

    const value = String(paise);

    if (!/^\d+$/.test(value)) {
        throw new Error("Invalid transaction amount");
    }

    const normalized = value.padStart(3, "0");

    return `${normalized.slice(0, -2)}.${normalized.slice(-2)}`;
}

// ==========================================
// COMMON TRANSACTION JOINS
// ==========================================

const transactionJoins = `
    FROM transactions t

    INNER JOIN wallets sw
        ON sw.id = t.sender_wallet_id

    INNER JOIN users su
        ON su.id = sw.user_id

    INNER JOIN wallets rw
        ON rw.id = t.receiver_wallet_id

    INNER JOIN users ru
        ON ru.id = rw.user_id
`;

// ==========================================
// GET ALL TRANSACTIONS
// ==========================================

export async function getAdminTransactions({
    page,
    limit,
    search,
    status,
    from,
    to
}) {

    const conditions = [];
    const params = [];

    if (status) {

        conditions.push("t.status = ?");
        params.push(status);

    }

    addDateFilters(
        conditions,
        params,
        from,
        to
    );

    if (search) {

        const value = `%${search}%`;

        conditions.push(`
            (
                t.public_id LIKE ?
                OR CAST(t.id AS CHAR) LIKE ?
                OR CAST(sw.id AS CHAR) = ?
                OR CAST(rw.id AS CHAR) = ?
                OR su.name LIKE ?
                OR su.email LIKE ?
                OR ru.name LIKE ?
                OR ru.email LIKE ?
            )
        `);

        params.push(
            value,
            value,
            search,
            search,
            value,
            value,
            value,
            value
        );

    }

    const whereClause = conditions.length
        ? `WHERE ${conditions.join(" AND ")}`
        : "";

    // Count matching records
    const [countRows] = await pool.execute(
        `SELECT COUNT(*) AS total
         ${transactionJoins}
         ${whereClause}`,
        params
    );

    const total = Number(countRows[0].total);

    const offset = (page - 1) * limit;

    // Fetch transactions
    const [rows] = await pool.execute(
        `SELECT

            CAST(t.id AS CHAR) AS id,

            t.public_id AS publicId,

            CAST(t.sender_wallet_id AS CHAR) AS senderWalletId,

            CAST(t.receiver_wallet_id AS CHAR) AS receiverWalletId,

            CAST(t.amount_paise AS CHAR) AS amountPaise,

            t.currency,

            t.status,

            t.description,

            t.created_at AS createdAt,

            su.name AS senderName,

            su.email AS senderEmail,

            ru.name AS receiverName,

            ru.email AS receiverEmail

         ${transactionJoins}

         ${whereClause}

         ORDER BY t.created_at DESC, t.id DESC

         LIMIT ? OFFSET ?`,
        [
            ...params,
            limit,
            offset
        ]
    );

    const transactions = rows.map(row => ({
        ...row,

        amount: formatPaise(row.amountPaise),

        sender: {
            walletId: row.senderWalletId,
            name: row.senderName,
            email: row.senderEmail
        },

        receiver: {
            walletId: row.receiverWalletId,
            name: row.receiverName,
            email: row.receiverEmail
        }
    }));

    // Remove duplicate top-level fields
    transactions.forEach(item => {
        delete item.senderWalletId;
        delete item.receiverWalletId;
        delete item.senderName;
        delete item.senderEmail;
        delete item.receiverName;
        delete item.receiverEmail;
    });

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

// ==========================================
// GET TRANSACTION DETAILS
// ==========================================

export async function getAdminTransactionDetails(publicId) {

    const [rows] = await pool.execute(
        `SELECT

            CAST(t.id AS CHAR) AS id,

            t.public_id AS publicId,

            CAST(t.sender_wallet_id AS CHAR) AS senderWalletId,

            CAST(t.receiver_wallet_id AS CHAR) AS receiverWalletId,

            CAST(t.amount_paise AS CHAR) AS amountPaise,

            t.currency,

            t.status,

            t.description,

            t.created_at AS createdAt,

            t.updated_at AS updatedAt,

            su.name AS senderName,

            su.email AS senderEmail,

            ru.name AS receiverName,

            ru.email AS receiverEmail

         ${transactionJoins}

         WHERE t.public_id = ?

         LIMIT 1`,
        [publicId]
    );

    if (rows.length === 0) {

        const error = new Error("Transaction not found");
        error.statusCode = 404;

        throw error;
    }

    const row = rows[0];

    return {

        id: row.id,

        publicId: row.publicId,

        amountPaise: row.amountPaise,

        amount: formatPaise(row.amountPaise),

        currency: row.currency,

        status: row.status,

        description: row.description,

        createdAt: row.createdAt,

        updatedAt: row.updatedAt,

        sender: {
            walletId: row.senderWalletId,
            name: row.senderName,
            email: row.senderEmail
        },

        receiver: {
            walletId: row.receiverWalletId,
            name: row.receiverName,
            email: row.receiverEmail
        }

    };
}

// ==========================================
// VERIFY TRANSACTION LEDGER
// ==========================================

export async function verifyAdminTransactionLedger(publicId) {

    const [transactions] = await pool.execute(
        `SELECT
            id,
            public_id,
            CAST(amount_paise AS CHAR) AS amount_paise,
            currency,
            status
         FROM transactions
         WHERE public_id = ?
         LIMIT 1`,
        [publicId]
    );

    if (transactions.length === 0) {

        const error = new Error("Transaction not found");
        error.statusCode = 404;

        throw error;
    }

    const transaction = transactions[0];

    const [entries] = await pool.execute(
        `SELECT

            CAST(le.id AS CHAR) AS id,

            CAST(le.wallet_id AS CHAR) AS walletId,

            le.entry_type AS entryType,

            CAST(le.amount_paise AS CHAR) AS amountPaise,

            u.name AS accountName

         FROM ledger_entries le

         INNER JOIN wallets w
            ON w.id = le.wallet_id

         INNER JOIN users u
            ON u.id = w.user_id

         WHERE le.transaction_id = ?

         ORDER BY le.id ASC`,
        [transaction.id]
    );

    let debitTotal = 0n;
    let creditTotal = 0n;

    let debitCount = 0;
    let creditCount = 0;

    for (const entry of entries) {

        const amount = BigInt(entry.amountPaise);

        if (entry.entryType === "DEBIT") {

            debitTotal += amount;
            debitCount++;

        } else if (entry.entryType === "CREDIT") {

            creditTotal += amount;
            creditCount++;

        }

    }

    const transactionAmount = BigInt(
        transaction.amount_paise
    );

    const isBalanced =
        entries.length === 2 &&
        debitCount === 1 &&
        creditCount === 1 &&
        debitTotal === creditTotal &&
        debitTotal === transactionAmount;

    return {

        transactionId: transaction.public_id,

        transactionStatus: transaction.status,

        expectedAmountPaise: String(transactionAmount),

        debitTotalPaise: String(debitTotal),

        creditTotalPaise: String(creditTotal),

        isBalanced,

        ledgerEntries: entries,

        verificationNote:
            "This checks the original transaction's recorded debit and credit entries. Separate reversal accounting must be verified independently."

    };
}

// ==========================================
// REPORT SUMMARY
// ==========================================

export async function getAdminReportSummary({ from, to }) {

    const [rows] = await pool.execute(
        `SELECT

            COUNT(*) AS totalTransactions,

            COALESCE(
                SUM(status = 'COMPLETED'),
                0
            ) AS completedTransactions,

            COALESCE(
                SUM(status = 'REVERSED'),
                0
            ) AS reversedTransactions,

            COALESCE(
                SUM(
                    CASE
                        WHEN status = 'COMPLETED'
                        THEN amount_paise
                        ELSE 0
                    END
                ),
                0
            ) AS completedVolumePaise,

            COALESCE(
                SUM(
                    CASE
                        WHEN status = 'REVERSED'
                        THEN amount_paise
                        ELSE 0
                    END
                ),
                0
            ) AS reversedVolumePaise

         FROM transactions t

         WHERE t.created_at >= ?
         AND t.created_at < DATE_ADD(?, INTERVAL 1 DAY)`,
        [
            `${from} 00:00:00`,
            `${to} 00:00:00`
        ]
    );

    const stats = rows[0];

    return {

        from,
        to,

        totalTransactions: Number(stats.totalTransactions),

        completedTransactions:
            Number(stats.completedTransactions),

        reversedTransactions:
            Number(stats.reversedTransactions),

        completedVolumePaise:
            String(stats.completedVolumePaise),

        completedVolume:
            formatPaise(stats.completedVolumePaise),

        reversedVolumePaise:
            String(stats.reversedVolumePaise),

        reversedVolume:
            formatPaise(stats.reversedVolumePaise),

        note: "Gross recorded transaction volume includes internal demo top-ups and wallet transfers. It is not bank settlement, customer deposits or revenue."

    };
}

// ==========================================
// DAILY REPORT
// ==========================================

export async function getAdminDailyReport({ from, to }) {

    const [rows] = await pool.execute(
        `SELECT

            DATE(t.created_at) AS reportDate,

            COUNT(*) AS totalTransactions,

            COALESCE(
                SUM(t.status = 'COMPLETED'),
                0
            ) AS completedTransactions,

            COALESCE(
                SUM(t.status = 'REVERSED'),
                0
            ) AS reversedTransactions,

            COALESCE(
                SUM(
                    CASE
                        WHEN t.status = 'COMPLETED'
                        THEN t.amount_paise
                        ELSE 0
                    END
                ),
                0
            ) AS completedVolumePaise

         FROM transactions t

         WHERE t.created_at >= ?
         AND t.created_at < DATE_ADD(?, INTERVAL 1 DAY)

         GROUP BY DATE(t.created_at)

         ORDER BY reportDate DESC`,
        [
            `${from} 00:00:00`,
            `${to} 00:00:00`
        ]
    );

    return rows.map(row => ({

        date: row.reportDate,

        totalTransactions: Number(row.totalTransactions),

        completedTransactions:
            Number(row.completedTransactions),

        reversedTransactions:
            Number(row.reversedTransactions),

        completedVolumePaise:
            String(row.completedVolumePaise),

        completedVolume:
            formatPaise(row.completedVolumePaise)

    }));
}
