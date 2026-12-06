
import {
    transactionHistorySchema,
    transactionIdSchema
} from "./transactions.validation.js";

import {
    getTransactionHistory,
    getTransactionDetails
} from "./transactions.service.js";

// ========================================
// GET TRANSACTION HISTORY
// ========================================

export async function getTransactionsController(req, res) {

    const validation = transactionHistorySchema.safeParse(req.query);

    if (!validation.success) {

        return res.status(400).json({
            success: false,
            message: "Invalid pagination parameters",
            errors: validation.error.issues.map(issue => ({
                field: issue.path.join("."),
                message: issue.message
            }))
        });
    }

    try {

        const result = await getTransactionHistory(
            req.user.id,
            validation.data
        );

        return res.status(200).json({
            success: true,
            message: "Transaction history fetched successfully",
            data: result
        });

    } catch (error) {

        console.error("Transaction History Error:", error.message);

        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.statusCode
                ? error.message
                : "Unable to fetch transactions"
        });
    }
}

// ========================================
// GET SINGLE TRANSACTION RECEIPT
// ========================================

export async function getTransactionDetailsController(req, res) {

    const validation = transactionIdSchema.safeParse(req.params);

    if (!validation.success) {

        return res.status(400).json({
            success: false,
            message: "Invalid transaction ID"
        });
    }

    try {

        const transaction = await getTransactionDetails(
            req.user.id,
            validation.data.publicId
        );

        return res.status(200).json({
            success: true,
            message: "Transaction details fetched successfully",
            data: {
                transaction
            }
        });

    } catch (error) {

        console.error("Transaction Details Error:", error.message);

        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.statusCode
                ? error.message
                : "Unable to fetch transaction details"
        });
    }
}
