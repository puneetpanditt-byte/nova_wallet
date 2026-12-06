
import { useEffect, useState } from "react";

import {
    Wallet,
    ArrowUpRight,
    ArrowDownLeft,
    RefreshCw,
    Clock,
    ShieldCheck
} from "lucide-react";

import userApi from "../../lib/userApi.js";

function formatPaise(value) {

    const amount = BigInt(value || "0");

    const rupees = amount / 100n;

    const paise = String(amount % 100n).padStart(2, "0");

    return `₹${rupees.toLocaleString("en-IN")}.${paise}`;
}

export default function UserDashboard() {

    const [wallet, setWallet] = useState(null);

    const [transactions, setTransactions] = useState([]);

    const [loading, setLoading] = useState(true);

    const [error, setError] = useState("");

    async function loadDashboard() {

        setLoading(true);
        setError("");

        try {

            const [walletResponse, transactionResponse] =
                await Promise.all([

                    userApi.get("/wallet"),

                    userApi.get("/transactions", {
                        params: {
                            page: 1,
                            limit: 5
                        }
                    })

                ]);

            setWallet(
                walletResponse.data.data.wallet
            );

            setTransactions(
                transactionResponse.data.data.transactions
            );

        } catch (error) {

            setError(
                error.response?.data?.message ||
                "Unable to load wallet dashboard"
            );

        } finally {

            setLoading(false);

        }
    }

    useEffect(() => {
        loadDashboard();
    }, []);

    if (loading) {

        return (
            <div className="py-24 text-center text-slate-500">
                Loading your wallet...
            </div>
        );
    }

    if (error) {

        return (
            <div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-red-700">

                <p>{error}</p>

                <button
                    onClick={loadDashboard}
                    className="mt-3 flex items-center gap-2 text-sm font-semibold underline"
                >
                    <RefreshCw size={15} />
                    Try again
                </button>

            </div>
        );
    }

    const sentCount = transactions.filter(
        item => item.direction === "SENT"
    ).length;

    const receivedCount = transactions.filter(
        item => item.direction === "RECEIVED"
    ).length;

    return (
        <div className="space-y-6">

            {/* Welcome */}
            <div className="flex flex-wrap justify-between items-center gap-4">

                <div>
                    <p className="text-sm text-slate-500">
                        Welcome back
                    </p>

                    <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 mt-1">
                        Your Wallet
                    </h2>
                </div>

                <button
                    onClick={loadDashboard}
                    className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-100"
                >
                    <RefreshCw size={16} />
                    Refresh
                </button>

            </div>

            {/* Balance card */}
            <div className="relative overflow-hidden rounded-3xl bg-slate-950 p-7 sm:p-9 text-white">

                <div className="absolute -right-10 -top-16 h-64 w-64 rounded-full bg-blue-600/20 blur-2xl" />

                <div className="relative">

                    <div className="flex items-center gap-2 text-slate-300">

                        <Wallet size={19} />

                        <span className="text-sm">
                            Available Wallet Balance
                        </span>

                    </div>

                    <h3 className="mt-5 text-4xl sm:text-5xl font-bold tracking-tight">
                        {formatPaise(wallet.balancePaise)}
                    </h3>

                    <div className="mt-7 flex flex-wrap justify-between gap-4">

                        <div>
                            <p className="text-xs text-slate-400">
                                Wallet ID
                            </p>

                            <p className="text-sm font-semibold mt-1">
                                #{wallet.id}
                            </p>
                        </div>

                        <div>
                            <p className="text-xs text-slate-400">
                                Currency
                            </p>

                            <p className="text-sm font-semibold mt-1">
                                {wallet.currency}
                            </p>
                        </div>

                        <div>
                            <p className="text-xs text-slate-400">
                                Wallet Status
                            </p>

                            <p className="flex items-center gap-1 text-sm font-semibold text-emerald-400 mt-1">
                                <ShieldCheck size={15} />
                                {wallet.status}
                            </p>
                        </div>

                    </div>

                </div>

            </div>

            {/* Quick stats */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">

                <div className="rounded-2xl border border-slate-200 bg-white p-5">

                    <div className="h-10 w-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                        <Wallet size={21} />
                    </div>

                    <p className="text-sm text-slate-500 mt-4">
                        Wallet Balance
                    </p>

                    <h3 className="text-xl font-bold mt-1">
                        {formatPaise(wallet.balancePaise)}
                    </h3>

                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5">

                    <div className="h-10 w-10 rounded-xl bg-red-50 text-red-600 flex items-center justify-center">
                        <ArrowUpRight size={21} />
                    </div>

                    <p className="text-sm text-slate-500 mt-4">
                        Recent Sent
                    </p>

                    <h3 className="text-xl font-bold mt-1">
                        {sentCount}
                    </h3>

                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5">

                    <div className="h-10 w-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                        <ArrowDownLeft size={21} />
                    </div>

                    <p className="text-sm text-slate-500 mt-4">
                        Recent Received
                    </p>

                    <h3 className="text-xl font-bold mt-1">
                        {receivedCount}
                    </h3>

                </div>

            </div>

            {/* Recent transactions */}
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">

                <div className="flex items-center justify-between border-b border-slate-200 p-5">

                    <div className="flex items-center gap-2">

                        <Clock size={19} className="text-blue-600" />

                        <h3 className="font-bold text-slate-900">
                            Recent Transactions
                        </h3>

                    </div>

                    <span className="text-xs text-slate-400">
                        Latest 5 records
                    </span>

                </div>

                {transactions.length === 0 ? (

                    <div className="p-10 text-center">

                        <Wallet
                            size={35}
                            className="mx-auto text-slate-300"
                        />

                        <p className="mt-3 text-sm font-medium text-slate-700">
                            No transactions yet
                        </p>

                        <p className="mt-1 text-xs text-slate-400">
                            Your wallet activity will appear here.
                        </p>

                    </div>

                ) : (

                    <div className="divide-y divide-slate-100">

                        {transactions.map(item => {

                            const isSent = item.direction === "SENT";

                            return (

                                <div
                                    key={item.transactionId}
                                    className="flex items-center justify-between gap-3 p-5"
                                >

                                    <div className="flex items-center gap-3 min-w-0">

                                        <div className={`
                                            h-10 w-10 shrink-0 rounded-full
                                            flex items-center justify-center
                                            ${isSent
                                                ? "bg-red-50 text-red-600"
                                                : "bg-emerald-50 text-emerald-600"
                                            }
                                        `}>

                                            {isSent
                                                ? <ArrowUpRight size={20} />
                                                : <ArrowDownLeft size={20} />
                                            }

                                        </div>

                                        <div className="min-w-0">

                                            <p className="text-sm font-semibold text-slate-900">
                                                {isSent ? "Money Sent" : "Money Received"}
                                            </p>

                                            <p className="text-xs text-slate-500 truncate mt-1">
                                                {item.counterparty.name}
                                            </p>

                                            <p className="text-[11px] text-slate-400 mt-1">
                                                {new Date(item.createdAt).toLocaleString("en-IN")}
                                            </p>

                                        </div>

                                    </div>

                                    <div className="text-right shrink-0">

                                        <p className={`
                                            text-sm font-bold
                                            ${isSent
                                                ? "text-red-600"
                                                : "text-emerald-600"
                                            }
                                        `}>

                                            {isSent ? "−" : "+"}
                                            {formatPaise(item.amountPaise)}

                                        </p>

                                        <p className="text-[11px] text-slate-400 mt-1">
                                            {item.status}
                                        </p>

                                    </div>

                                </div>

                            );

                        })}

                    </div>

                )}

            </div>

            <p className="text-xs text-slate-400">
                NOVA Wallet is currently a simulated wallet application. Displayed balances are not bank deposits or withdrawable funds.
            </p>

        </div>
    );
}
