
import { useEffect, useState } from "react";

import {
    RefreshCw,
    Search,
    ArrowDownLeft,
    ArrowUpRight
} from "lucide-react";

import api from "../../lib/api.js";

function formatPaise(value) {

    const amount = BigInt(value || "0");

    return `₹${(amount / 100n).toLocaleString("en-IN")}.${String(
        amount % 100n
    ).padStart(2, "0")}`;
}

export default function AdminTransactions() {

    const [transactions, setTransactions] = useState([]);

    const [searchInput, setSearchInput] = useState("");

    const [status, setStatus] = useState("");

    const [from, setFrom] = useState("");

    const [to, setTo] = useState("");

    const [loading, setLoading] = useState(true);

    const [error, setError] = useState("");

    async function loadTransactions(filters = {}) {

        setLoading(true);
        setError("");

        try {

            const response = await api.get(
                "/admin/monitoring/transactions",
                {
                    params: {
                        page: 1,
                        limit: 50,
                        search: filters.search || undefined,
                        status: filters.status || undefined,
                        from: filters.from || undefined,
                        to: filters.to || undefined
                    }
                }
            );

            setTransactions(
                response.data.data.transactions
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
    }, []);

    function handleSearch(event) {

        event.preventDefault();

        if (Boolean(from) !== Boolean(to)) {
            setError("Select both start and end dates.");
            return;
        }

        loadTransactions({
            search: searchInput.trim(),
            status,
            from,
            to
        });

    }

    return (
        <div className="space-y-6">

            <div>
                <h1 className="text-2xl font-bold text-slate-900">
                    Transaction Monitoring
                </h1>

                <p className="text-sm text-slate-500 mt-1">
                    Review completed and reversed wallet transactions.
                </p>
            </div>

            {/* Filters */}
            <form
                onSubmit={handleSearch}
                className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4"
            >

                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">

                    <div className="relative">

                        <Search
                            size={17}
                            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                        />

                        <input
                            value={searchInput}
                            onChange={event =>
                                setSearchInput(event.target.value)
                            }
                            placeholder="Transaction, user, wallet..."
                            className="w-full rounded-xl border border-slate-200 py-3 pl-10 pr-3 text-sm outline-none focus:border-blue-500"
                        />

                    </div>

                    <select
                        value={status}
                        onChange={event => setStatus(event.target.value)}
                        className="rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm outline-none"
                    >
                        <option value="">All statuses</option>
                        <option value="COMPLETED">Completed</option>
                        <option value="REVERSED">Reversed</option>
                    </select>

                    <input
                        type="date"
                        value={from}
                        onChange={event => setFrom(event.target.value)}
                        className="rounded-xl border border-slate-200 px-3 py-3 text-sm outline-none"
                    />

                    <input
                        type="date"
                        value={to}
                        onChange={event => setTo(event.target.value)}
                        className="rounded-xl border border-slate-200 px-3 py-3 text-sm outline-none"
                    />

                </div>

                <div className="flex flex-wrap gap-3">

                    <button
                        type="submit"
                        className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
                    >
                        Apply Filters
                    </button>

                    <button
                        type="button"
                        onClick={() => {
                            setSearchInput("");
                            setStatus("");
                            setFrom("");
                            setTo("");
                            loadTransactions();
                        }}
                        className="flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm"
                    >
                        <RefreshCw size={15} />
                        Reset
                    </button>

                </div>

            </form>

            {error && (
                <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                    {error}
                </div>
            )}

            {/* Transaction table */}
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">

                <div className="border-b border-slate-200 p-5">
                    <h3 className="font-bold">
                        Transaction Records
                    </h3>
                </div>

                {loading ? (

                    <div className="p-12 text-center text-slate-500">
                        Loading transactions...
                    </div>

                ) : transactions.length === 0 ? (

                    <div className="p-12 text-center text-slate-500">
                        No transactions found.
                    </div>

                ) : (

                    <div className="overflow-x-auto">

                        <table className="w-full text-left text-sm">

                            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                                <tr>
                                    <th className="px-5 py-4">Transaction</th>
                                    <th className="px-5 py-4">Sender</th>
                                    <th className="px-5 py-4">Receiver</th>
                                    <th className="px-5 py-4">Amount</th>
                                    <th className="px-5 py-4">Status</th>
                                    <th className="px-5 py-4">Date</th>
                                </tr>
                            </thead>

                            <tbody className="divide-y divide-slate-100">

                                {transactions.map(item => (

                                    <tr key={item.publicId}>

                                        <td className="px-5 py-4">
                                            <p className="font-medium text-slate-900">
                                                {item.publicId}
                                            </p>

                                            <p className="text-xs text-slate-400 mt-1">
                                                {item.description || "Wallet transfer"}
                                            </p>
                                        </td>

                                        <td className="px-5 py-4">
                                            {item.sender.name}
                                            <p className="text-xs text-slate-400">
                                                {item.sender.email}
                                            </p>
                                        </td>

                                        <td className="px-5 py-4">
                                            {item.receiver.name}
                                            <p className="text-xs text-slate-400">
                                                {item.receiver.email}
                                            </p>
                                        </td>

                                        <td className="px-5 py-4 font-bold">
                                            {formatPaise(item.amountPaise)}
                                        </td>

                                        <td className="px-5 py-4">
                                            <span className={
                                                item.status === "COMPLETED"
                                                    ? "rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700"
                                                    : "rounded-full bg-red-50 px-3 py-1 text-xs font-semibold text-red-700"
                                            }>
                                                {item.status}
                                            </span>
                                        </td>

                                        <td className="px-5 py-4 text-xs text-slate-500 whitespace-nowrap">
                                            {new Date(item.createdAt).toLocaleString("en-IN")}
                                        </td>

                                    </tr>

                                ))}

                            </tbody>

                        </table>

                    </div>

                )}

            </div>

        </div>
    );
}
