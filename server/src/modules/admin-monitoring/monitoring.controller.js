
import {
    transactionListSchema,
    transactionIdSchema,
    reportDateSchema
} from "./monitoring.validation.js";

import {
    getAdminTransactions,
    getAdminTransactionDetails,
    verifyAdminTransactionLedger,
    getAdminReportSummary,
    getAdminDailyReport
} from "./monitoring.service.js";

// ==========================================
// GET ALL TRANSACTIONS
// ==========================================

export async function adminTransactionsController(req, res) {

    const validation = transactionListSchema.safeParse(req.query);

    if (!validation.success) {
        return res.status(400).json({
            success: false,
            message: "Invalid transaction filters",
            errors: validation.error.issues.map(issue => ({
                field: issue.path.join("."),
                message: issue.message
            }))
        });
    }

    try {

        const result = await getAdminTransactions(
            validation.data
        );

        return res.status(200).json({
            success: true,
            message: "Transactions fetched successfully",
            data: result
        });

    } catch (error) {

        console.error("Admin Transactions Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to fetch transactions"
        });
    }
}

// ==========================================
// GET TRANSACTION DETAILS
// ==========================================

export async function adminTransactionDetailsController(req, res) {

    const validation = transactionIdSchema.safeParse(req.params);

    if (!validation.success) {
        return res.status(400).json({
            success: false,
            message: "Invalid transaction ID"
        });
    }

    try {

        const result = await getAdminTransactionDetails(
            validation.data.publicId
        );

        return res.status(200).json({
            success: true,
            message: "Transaction details fetched successfully",
            data: {
                transaction: result
            }
        });

    } catch (error) {

        console.error("Admin Transaction Detail Error:", error.message);

        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.statusCode
                ? error.message
                : "Unable to fetch transaction details"
        });
    }
}

// ==========================================
// VERIFY LEDGER
// ==========================================

export async function adminTransactionLedgerController(req, res) {

    const validation = transactionIdSchema.safeParse(req.params);

    if (!validation.success) {
        return res.status(400).json({
            success: false,
            message: "Invalid transaction ID"
        });
    }

    try {

        const result = await verifyAdminTransactionLedger(
            validation.data.publicId
        );

        return res.status(200).json({
            success: true,
            message: result.isBalanced
                ? "Ledger entries are balanced"
                : "Ledger discrepancy detected",
            data: {
                verification: result
            }
        });

    } catch (error) {

        console.error("Ledger Verification Error:", error.message);

        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.statusCode
                ? error.message
                : "Unable to verify ledger"
        });
    }
}

// ==========================================
// REPORT SUMMARY
// ==========================================

export async function adminReportSummaryController(req, res) {

    const validation = reportDateSchema.safeParse(req.query);

    if (!validation.success) {
        return res.status(400).json({
            success: false,
            message: "Valid from and to dates are required"
        });
    }

    try {

        const result = await getAdminReportSummary(
            validation.data
        );

        return res.status(200).json({
            success: true,
            message: "Transaction summary generated successfully",
            data: {
                summary: result
            }
        });

    } catch (error) {

        console.error("Report Summary Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to generate report summary"
        });
    }
}

// ==========================================
// DAILY REPORT
// ==========================================

export async function adminDailyReportController(req, res) {

    const validation = reportDateSchema.safeParse(req.query);

    if (!validation.success) {
        return res.status(400).json({
            success: false,
            message: "Valid from and to dates are required"
        });
    }

    try {

        const result = await getAdminDailyReport(
            validation.data
        );

        return res.status(200).json({
            success: true,
            message: "Daily report generated successfully",
            data: {
                records: result
            }
        });

    } catch (error) {

        console.error("Daily Report Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to generate daily report"
        });
    }
}
