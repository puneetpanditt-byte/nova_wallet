
import { useEffect, useState } from "react";

import {
    ArrowDownLeft,
    ArrowUpRight,
    Receipt,
    ChevronLeft,
    ChevronRight,
    RefreshCw,
    X
} from "lucide-react";

import userApi from "../../lib/userApi.js";

function formatPaise(value) {

    const amount = BigInt(value || "0");

    return `₹${(amount / 100n).toLocaleString("en-IN")}.${String(
        amount % 100n
    ).padStart(2, "0")}`;
}

export default function Transactions() {

    const [transactions, setTransactions] = useState([]);

    const [pagination, setPagination] = useState(null);

    const [page, setPage] = useState(1);

    const [loading, setLoading] = useState(true);

    const [error, setError] = useState("");

    const [selectedTransaction, setSelectedTransaction] = useState(null);

    const [receiptLoading, setReceiptLoading] = useState(false);

    async function loadTransactions() {

        setLoading(true);
        setError("");

        try {

            const response = await userApi.get(
                "/transactions",
                {
                    params: {
                        page,
                        limit: 10
                    }
                }
            );

            setTransactions(
                response.data.data.transactions
            );

            setPagination(
                response.data.data.pagination
            );

        } catch (error) {

            setError(
                error.response?.data?.message ||
                "Unable to load transactions"
            );

        } finally {

            setLoading(false);

        }
    }

    useEffect(() => {
        loadTransactions();
    }, [page]);

    async function openReceipt(transactionId) {

        setReceiptLoading(true);
        setSelectedTransaction(null);
        setError("");

        try {

            const response = await userApi.get(
                `/transactions/${transactionId}`
            );

            setSelectedTransaction(
                response.data.data.transaction
            );

        } catch (error) {

            setError(
                error.response?.data?.message ||
                "Unable to fetch receipt"
            );

        } finally {

            setReceiptLoading(false);

        }
    }

    return (
        <div className="space-y-6">

            <div className="flex items-center justify-between gap-3">

                <div>
                    <h1 className="text-2xl font-bold text-slate-900">
                        Transactions
                    </h1>

                    <p className="mt-1 text-sm text-slate-500">
                        Your wallet activity and payment receipts.
                    </p>
                </div>

                <button
                    onClick={loadTransactions}
                    className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium hover:bg-slate-50"
                >
                    <RefreshCw size={16} />
                    Refresh
                </button>

            </div>

            {error && (
                <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                    {error}
                </div>
            )}

            {/* Transaction list */}
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">

                <div className="border-b border-slate-200 p-5">

                    <div className="flex items-center gap-2">
                        <Receipt size={19} className="text-blue-600" />

                        <h2 className="font-bold">
                            Transaction History
                        </h2>
                    </div>

                    {pagination && (
                        <p className="mt-1 text-xs text-slate-500">
                            {pagination.totalRecords} total records
                        </p>
                    )}

                </div>

                {loading ? (

                    <div className="p-12 text-center text-slate-500">
                        Loading transactions...
                    </div>

                ) : transactions.length === 0 ? (

                    <div className="p-12 text-center">

                        <Receipt
                            size={36}
                            className="mx-auto text-slate-300"
                        />

                        <p className="mt-3 font-semibold text-slate-700">
                            No transactions found
                        </p>

                        <p className="mt-1 text-sm text-slate-400">
                            Your wallet transactions will appear here.
                        </p>

                    </div>

                ) : (

                    <div className="divide-y divide-slate-100">

                        {transactions.map(item => {

                            const isSent = item.direction === "SENT";

                            return (

                                <div
                                    key={item.transactionId}
                                    className="flex items-center gap-3 p-5"
                                >

                                    <div className={`
                                        flex h-11 w-11 shrink-0
                                        items-center justify-center
                                        rounded-full
                                        ${isSent
                                            ? "bg-red-50 text-red-600"
                                            : "bg-emerald-50 text-emerald-600"
                                        }
                                    `}>

                                        {isSent
                                            ? <ArrowUpRight size={21} />
                                            : <ArrowDownLeft size={21} />
                                        }

                                    </div>

                                    <div className="min-w-0 flex-1">

                                        <p className="text-sm font-semibold text-slate-900">
                                            Money {isSent ? "Sent" : "Received"}
                                        </p>

                                        <p className="mt-1 truncate text-xs text-slate-500">
                                            {item.counterparty?.name || "Wallet"}
                                        </p>

                                        <p className="mt-1 text-[11px] text-slate-400">
                                            {new Date(item.createdAt).toLocaleString("en-IN")}
                                        </p>

                                    </div>

                                    <div className="shrink-0 text-right">

                                        <p className={`text-sm font-bold ${
                                            isSent
                                                ? "text-red-600"
                                                : "text-emerald-600"
                                        }`}>
                                            {isSent ? "−" : "+"}
                                            {formatPaise(item.amountPaise)}
                                        </p>

                                        <p className="mt-1 text-[11px] text-slate-400">
                                            {item.status}
                                        </p>

                                        <button
                                            onClick={() => openReceipt(item.transactionId)}
                                            className="mt-2 text-xs font-semibold text-blue-600 hover:underline"
                                        >
                                            View Receipt
                                        </button>

                                    </div>

                                </div>

                            );

                        })}

                    </div>

                )}

            </div>

            {/* Pagination */}
            {pagination && pagination.totalPages > 1 && (

                <div className="flex items-center justify-between">

                    <p className="text-xs text-slate-500">
                        Page {pagination.currentPage} of {pagination.totalPages}
                    </p>

                    <div className="flex gap-2">

                        <button
                            disabled={page <= 1 || loading}
                            onClick={() => setPage(old => old - 1)}
                            className="rounded-xl border border-slate-200 bg-white p-2 disabled:opacity-40"
                            aria-label="Previous page"
                        >
                            <ChevronLeft size={19} />
                        </button>

                        <button
                            disabled={page >= pagination.totalPages || loading}
                            onClick={() => setPage(old => old + 1)}
                            className="rounded-xl border border-slate-200 bg-white p-2 disabled:opacity-40"
                            aria-label="Next page"
                        >
                            <ChevronRight size={19} />
                        </button>

                    </div>

                </div>

            )}

            {/* Receipt modal */}
            {(receiptLoading || selectedTransaction) && (

                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">

                    <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">

                        <div className="flex items-center justify-between">

                            <h2 className="text-lg font-bold">
                                Transaction Receipt
                            </h2>

                            <button
                                onClick={() => setSelectedTransaction(null)}
                                className="rounded-lg p-2 hover:bg-slate-100"
                                aria-label="Close receipt"
                            >
                                <X size={19} />
                            </button>

                        </div>

                        {receiptLoading ? (

                            <div className="py-12 text-center text-slate-500">
                                Loading receipt...
                            </div>

                        ) : (

                            <>
                                <div className="py-7 text-center">

                                    <Receipt
                                        size={33}
                                        className="mx-auto text-blue-600"
                                    />

                                    <p className="mt-4 text-sm text-slate-500">
                                        Transaction Amount
                                    </p>

                                    <h3 className="mt-2 text-3xl font-bold">
                                        {formatPaise(selectedTransaction.amountPaise)}
                                    </h3>

                                    <span className="mt-3 inline-block rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                                        {selectedTransaction.status}
                                    </span>

                                </div>

                                <div className="space-y-4 border-t border-slate-100 pt-5 text-sm">

                                    <div className="flex justify-between gap-3">
                                        <span className="text-slate-500">
                                            Transaction ID
                                        </span>

                                        <span className="break-all text-right font-medium">
                                            {selectedTransaction.transactionId}
                                        </span>
                                    </div>

                                    <div className="flex justify-between gap-3">
                                        <span className="text-slate-500">
                                            Direction
                                        </span>

                                        <span className="font-medium">
                                            {selectedTransaction.direction}
                                        </span>
                                    </div>

                                    <div className="flex justify-between gap-3">
                                        <span className="text-slate-500">
                                            Other Wallet
                                        </span>

                                        <span className="font-medium">
                                            {selectedTransaction.counterparty?.name}
                                        </span>
                                    </div>

                                    <div className="flex justify-between gap-3">
                                        <span className="text-slate-500">
                                            Date
                                        </span>

                                        <span className="text-right font-medium">
                                            {new Date(selectedTransaction.createdAt).toLocaleString("en-IN")}
                                        </span>
                                    </div>

                                    <div className="flex justify-between gap-3">
                                        <span className="text-slate-500">
                                            Description
                                        </span>

                                        <span className="text-right font-medium">
                                            {selectedTransaction.description || "Wallet transfer"}
                                        </span>
                                    </div>

                                </div>

                            </>

                        )}

                    </div>

                </div>

            )}

        </div>
    );
}
