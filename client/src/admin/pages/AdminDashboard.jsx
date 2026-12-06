
import { useEffect, useState } from "react";

import {
    Users,
    Wallet,
    ArrowLeftRight,
    Activity,
    RefreshCw,
    TrendingUp,
    ShieldCheck
} from "lucide-react";

import api from "../../lib/api.js";

function formatPaise(value) {

    const amount = BigInt(value || "0");

    const rupees = amount / 100n;

    const paise = String(amount % 100n).padStart(2, "0");

    return `₹${rupees.toLocaleString("en-IN")}.${paise}`;
}

function StatCard({
    title,
    value,
    description,
    icon: Icon
}) {

    return (
        <div className="rounded-2xl border border-slate-200 bg-white p-5">

            <div className="flex items-start justify-between">

                <div>
                    <p className="text-sm font-medium text-slate-500">
                        {title}
                    </p>

                    <h3 className="text-2xl font-bold text-slate-900 mt-3">
                        {value}
                    </h3>

                    <p className="text-xs text-slate-400 mt-2">
                        {description}
                    </p>
                </div>

                <div className="h-11 w-11 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                    <Icon size={22} />
                </div>

            </div>

        </div>
    );
}

export default function AdminDashboard() {

    const [stats, setStats] = useState(null);

    const [error, setError] = useState("");

    const [loading, setLoading] = useState(true);

    async function fetchStats() {

        setLoading(true);
        setError("");

        try {

            const response = await api.get("/admin/dashboard");

            setStats(response.data.data.statistics);

        } catch (error) {

            setError(
                error.response?.data?.message ||
                "Unable to load dashboard data"
            );

        } finally {

            setLoading(false);

        }
    }

    useEffect(() => {
        fetchStats();
    }, []);

    if (loading) {

        return (
            <div className="py-20 text-center text-slate-500">
                Loading dashboard...
            </div>
        );

    }

    if (error) {

        return (
            <div className="rounded-xl border border-red-200 bg-red-50 p-5 text-red-700">
                <p>{error}</p>

                <button
                    onClick={fetchStats}
                    className="mt-3 text-sm font-semibold underline"
                >
                    Retry
                </button>
            </div>
        );
    }

    return (
        <div className="space-y-7">

            {/* Heading */}
            <div className="flex flex-wrap items-center justify-between gap-4">

                <div>
                    <h1 className="text-2xl font-bold text-slate-900">
                        Dashboard Overview
                    </h1>

                    <p className="text-sm text-slate-500 mt-1">
                        NOVA Wallet system statistics.
                    </p>
                </div>

                <button
                    onClick={fetchStats}
                    className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                    <RefreshCw size={16} />
                    Refresh
                </button>

            </div>

            {/* Statistics */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">

                <StatCard
                    title="Total Users"
                    value={stats.totalUsers.toLocaleString("en-IN")}
                    description={`${stats.activeUsers} active users`}
                    icon={Users}
                />

                <StatCard
                    title="Total Wallets"
                    value={stats.totalWallets.toLocaleString("en-IN")}
                    description={`${stats.activeWallets} active wallets`}
                    icon={Wallet}
                />

                <StatCard
                    title="Transactions"
                    value={stats.totalTransactions.toLocaleString("en-IN")}
                    description={`${stats.completedTransactions} completed`}
                    icon={ArrowLeftRight}
                />

                <StatCard
                    title="Transaction Volume"
                    value={formatPaise(
                        stats.totalTransactionVolumePaise
                    )}
                    description="Recorded completed transaction volume"
                    icon={TrendingUp}
                />

            </div>

            {/* System overview */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">

                <div className="lg:col-span-2 rounded-2xl border border-slate-200 bg-white p-6">

                    <div className="flex items-center gap-3">

                        <div className="h-11 w-11 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                            <Activity size={23} />
                        </div>

                        <div>
                            <h3 className="font-bold text-slate-900">
                                Transaction Overview
                            </h3>

                            <p className="text-xs text-slate-500">
                                Current database totals
                            </p>
                        </div>

                    </div>

                    <div className="grid grid-cols-2 gap-4 mt-7">

                        <div className="rounded-xl bg-slate-50 p-5">
                            <p className="text-sm text-slate-500">
                                Completed
                            </p>

                            <h3 className="text-2xl font-bold text-emerald-600 mt-2">
                                {stats.completedTransactions}
                            </h3>
                        </div>

                        <div className="rounded-xl bg-slate-50 p-5">
                            <p className="text-sm text-slate-500">
                                Reversed
                            </p>

                            <h3 className="text-2xl font-bold text-red-600 mt-2">
                                {stats.reversedTransactions}
                            </h3>
                        </div>

                    </div>

                </div>

                <div className="rounded-2xl bg-slate-950 p-6 text-white">

                    <div className="h-11 w-11 rounded-xl bg-blue-600 flex items-center justify-center">
                        <ShieldCheck size={23} />
                    </div>

                    <h3 className="text-lg font-bold mt-5">
                        Admin Control Center
                    </h3>

                    <p className="text-sm leading-6 text-slate-400 mt-2">
                        Manage users, monitor wallet activity and review transaction reports.
                    </p>

                    <div className="mt-5 border-t border-white/10 pt-4">
                        <p className="text-xs text-slate-400">
                            System role
                        </p>

                        <p className="font-semibold mt-1">
                            Administrator
                        </p>
                    </div>

                </div>

            </div>

            <p className="text-xs leading-5 text-slate-400">
                Transaction volume represents recorded completed transaction amounts, including simulated demo wallet activity. It is not bank settlement or business revenue.
            </p>

        </div>
    );
}
