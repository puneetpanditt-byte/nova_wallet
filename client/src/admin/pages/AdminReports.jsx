
import { useState } from "react";

import {
    Download,
    FileBarChart,
    RefreshCw
} from "lucide-react";

import api from "../../lib/api.js";

function getLocalDate() {

    const date = new Date();

    const year = date.getFullYear();

    const month = String(date.getMonth() + 1).padStart(2, "0");

    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}

function formatPaise(value) {

    const amount = BigInt(value || "0");

    return `₹${(amount / 100n).toLocaleString("en-IN")}.${String(
        amount % 100n
    ).padStart(2, "0")}`;
}

export default function AdminReports() {

    const today = getLocalDate();

    const [from, setFrom] = useState(today);

    const [to, setTo] = useState(today);

    const [summary, setSummary] = useState(null);

    const [records, setRecords] = useState([]);

    const [loading, setLoading] = useState(false);

    const [error, setError] = useState("");

    async function loadReports(event) {

        event?.preventDefault();

        if (!from || !to || from > to) {
            setError("Please select a valid date range.");
            return;
        }

        setLoading(true);
        setError("");

        try {

            const params = { from, to };

            const [summaryResponse, dailyResponse] = await Promise.all([

                api.get(
                    "/admin/monitoring/reports/summary",
                    { params }
                ),

                api.get(
                    "/admin/monitoring/reports/daily",
                    { params }
                )

            ]);

            setSummary(
                summaryResponse.data.data.summary
            );

            setRecords(
                dailyResponse.data.data.records
            );

        } catch (error) {

            setError(
                error.response?.data?.message ||
                "Unable to generate reports"
            );

        } finally {

            setLoading(false);

        }
    }

    function downloadCSV() {

        if (records.length === 0) return;

        const headings = [
            "Date",
            "Total Transactions",
            "Completed Transactions",
            "Reversed Transactions",
            "Completed Volume (INR)"
        ];

        const rows = records.map(record => [
            record.date,
            record.totalTransactions,
            record.completedTransactions,
            record.reversedTransactions,
            record.completedVolume
        ]);

        const csv = [
            headings,
            ...rows
        ]
            .map(row =>
                row.map(value =>
                    `"${String(value ?? "").replaceAll('"', '""')}"`
                ).join(",")
            )
            .join("\r\n");

        const blob = new Blob(
            ["\uFEFF", csv],
            { type: "text/csv;charset=utf-8" }
        );

        const url = URL.createObjectURL(blob);

        const link = document.createElement("a");

        link.href = url;

        link.download = `nova-wallet-report-${from}-to-${to}.csv`;

        link.click();

        URL.revokeObjectURL(url);
    }

    return (
        <div className="space-y-6">

            <div>
                <h1 className="text-2xl font-bold text-slate-900">
                    Financial Reports
                </h1>

                <p className="text-sm text-slate-500 mt-1">
                    Review transaction totals and daily activity.
                </p>
            </div>

            {/* Date filters */}
            <form
                onSubmit={loadReports}
                className="flex flex-col sm:flex-row sm:items-end gap-4 rounded-2xl border border-slate-200 bg-white p-5"
            >

                <div className="flex-1">

                    <label className="mb-2 block text-sm font-medium text-slate-600">
                        From Date
                    </label>

                    <input
                        type="date"
                        value={from}
                        onChange={event => setFrom(event.target.value)}
                        className="w-full rounded-xl border border-slate-200 px-3 py-3 text-sm"
                    />

                </div>

                <div className="flex-1">

                    <label className="mb-2 block text-sm font-medium text-slate-600">
                        To Date
                    </label>

                    <input
                        type="date"
                        value={to}
                        onChange={event => setTo(event.target.value)}
                        className="w-full rounded-xl border border-slate-200 px-3 py-3 text-sm"
                    />

                </div>

                <button
                    type="submit"
                    disabled={loading}
                    className="flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                >
                    <RefreshCw size={16} />
                    Generate Report
                </button>

            </form>

            {error && (
                <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                    {error}
                </div>
            )}

            {loading && (
                <div className="rounded-xl bg-white p-8 text-center text-slate-500">
                    Generating report...
                </div>
            )}

            {/* Summary */}
            {summary && !loading && (

                <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">

                        <div className="rounded-2xl border border-slate-200 bg-white p-5">
                            <p className="text-sm text-slate-500">
                                Total Transactions
                            </p>

                            <h3 className="mt-3 text-2xl font-bold">
                                {summary.totalTransactions}
                            </h3>
                        </div>

                        <div className="rounded-2xl border border-slate-200 bg-white p-5">
                            <p className="text-sm text-slate-500">
                                Completed
                            </p>

                            <h3 className="mt-3 text-2xl font-bold text-emerald-600">
                                {summary.completedTransactions}
                            </h3>
                        </div>

                        <div className="rounded-2xl border border-slate-200 bg-white p-5">
                            <p className="text-sm text-slate-500">
                                Reversed
                            </p>

                            <h3 className="mt-3 text-2xl font-bold text-red-600">
                                {summary.reversedTransactions}
                            </h3>
                        </div>

                        <div className="rounded-2xl border border-slate-200 bg-white p-5">
                            <p className="text-sm text-slate-500">
                                Completed Volume
                            </p>

                            <h3 className="mt-3 text-2xl font-bold">
                                {formatPaise(summary.completedVolumePaise)}
                            </h3>
                        </div>

                    </div>

                    {/* Daily report */}
                    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">

                        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-5">

                            <div className="flex items-center gap-3">

                                <div className="h-10 w-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                                    <FileBarChart size={20} />
                                </div>

                                <div>
                                    <h3 className="font-bold">
                                        Daily Transactions Report
                                    </h3>

                                    <p className="text-xs text-slate-500">
                                        {from} to {to}
                                    </p>
                                </div>

                            </div>

                            <button
                                onClick={downloadCSV}
                                disabled={records.length === 0}
                                className="flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium hover:bg-slate-50 disabled:opacity-50"
                            >
                                <Download size={16} />
                                Export CSV
                            </button>

                        </div>

                        {records.length === 0 ? (

                            <div className="p-10 text-center text-slate-500">
                                No transactions in this period.
                            </div>

                        ) : (

                            <div className="overflow-x-auto">

                                <table className="w-full text-sm text-left">

                                    <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                                        <tr>
                                            <th className="px-5 py-4">Date</th>
                                            <th className="px-5 py-4">Total</th>
                                            <th className="px-5 py-4">Completed</th>
                                            <th className="px-5 py-4">Reversed</th>
                                            <th className="px-5 py-4">Volume</th>
                                        </tr>
                                    </thead>

                                    <tbody className="divide-y divide-slate-100">

                                        {records.map(record => (

                                            <tr key={String(record.date)}>

                                                <td className="px-5 py-4 font-medium">
                                                    {String(record.date).slice(0, 10)}
                                                </td>

                                                <td className="px-5 py-4">
                                                    {record.totalTransactions}
                                                </td>

                                                <td className="px-5 py-4 text-emerald-700">
                                                    {record.completedTransactions}
                                                </td>

                                                <td className="px-5 py-4 text-red-600">
                                                    {record.reversedTransactions}
                                                </td>

                                                <td className="px-5 py-4 font-semibold">
                                                    {formatPaise(record.completedVolumePaise)}
                                                </td>

                                            </tr>

                                        ))}

                                    </tbody>

                                </table>

                            </div>

                        )}

                    </div>

                    <p className="text-xs text-slate-400 leading-5">
                        These figures represent recorded wallet transaction activity, including simulated demo top-ups. They are not actual banking settlements or business revenue.
                    </p>

                </>

            )}

        </div>
    );
}
