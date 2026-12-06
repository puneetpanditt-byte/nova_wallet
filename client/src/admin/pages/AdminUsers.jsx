
import { useEffect, useState } from "react";

import {
    Search,
    RefreshCw,
    ShieldBan,
    Wallet,
    Unlock
} from "lucide-react";

import api from "../../lib/api.js";

function formatPaise(value) {

    const amount = BigInt(value || "0");

    return `₹${(amount / 100n).toLocaleString("en-IN")}.${String(
        amount % 100n
    ).padStart(2, "0")}`;
}

export default function AdminUsers() {

    const [users, setUsers] = useState([]);

    const [searchInput, setSearchInput] = useState("");

    const [loading, setLoading] = useState(true);

    const [error, setError] = useState("");

    const [busyId, setBusyId] = useState("");

    async function loadUsers(search = "") {

        setLoading(true);
        setError("");

        try {

            const response = await api.get("/admin/users", {
                params: {
                    page: 1,
                    limit: 50,
                    search: search || undefined
                }
            });

            setUsers(response.data.data.users);

        } catch (error) {

            setError(
                error.response?.data?.message ||
                "Unable to load users"
            );

        } finally {

            setLoading(false);

        }
    }

    useEffect(() => {
        loadUsers();
    }, []);

    async function updateUserStatus(user) {

        const nextStatus = user.isActive
            ? "SUSPENDED"
            : "ACTIVE";

        if (!window.confirm(
            `Are you sure you want to ${nextStatus.toLowerCase()} this user?`
        )) {
            return;
        }

        setBusyId(`user-${user.id}`);

        try {

            await api.patch(
                `/admin/users/${user.id}/status`,
                { status: nextStatus }
            );

            await loadUsers(searchInput);

        } catch (error) {

            setError(
                error.response?.data?.message ||
                "Unable to update user status"
            );

        } finally {

            setBusyId("");

        }
    }

    async function addFundsToWallet(user) {
        const input = window.prompt(`Enter amount (in ₹) to add to ${user.name}'s wallet:`);
        if (!input) return;
        const amount = Number(input);
        if (!Number.isFinite(amount) || amount <= 0) {
            window.alert("Please enter a valid positive amount.");
            return;
        }
        try {
            setBusyId(user.id);
            await api.post(`/admin/users/${user.id}/add-funds`, { amount });
            await fetchUsers();
        } catch (err) {
            window.alert(err.response?.data?.message || "Unable to add funds");
        } finally {
            setBusyId("");
        }
    }

    async function updateWalletStatus(user) {

        if (!user.wallet) return;

        const nextStatus = user.wallet.status === "ACTIVE"
            ? "FROZEN"
            : "ACTIVE";

        if (!window.confirm(
            `Are you sure you want to ${nextStatus.toLowerCase()} this wallet?`
        )) {
            return;
        }

        setBusyId(`wallet-${user.wallet.id}`);

        try {

            await api.patch(
                `/admin/wallets/${user.wallet.id}/status`,
                { status: nextStatus }
            );

            await loadUsers(searchInput);

        } catch (error) {

            setError(
                error.response?.data?.message ||
                "Unable to update wallet status"
            );

        } finally {

            setBusyId("");

        }
    }

    return (
        <div className="space-y-6">

            <div>
                <h1 className="text-2xl font-bold text-slate-900">
                    User Management
                </h1>

                <p className="text-sm text-slate-500 mt-1">
                    Search and manage registered wallet accounts.
                </p>
            </div>

            {/* Search */}
            <form
                onSubmit={event => {
                    event.preventDefault();
                    loadUsers(searchInput.trim());
                }}
                className="flex flex-col sm:flex-row gap-3"
            >

                <div className="relative flex-1">

                    <Search
                        size={18}
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                    />

                    <input
                        value={searchInput}
                        onChange={event =>
                            setSearchInput(event.target.value)
                        }
                        placeholder="Search name, email or user ID..."
                        className="w-full rounded-xl border border-slate-200 bg-white py-3 pl-10 pr-4 text-sm outline-none focus:border-blue-500"
                    />

                </div>

                <button
                    type="submit"
                    className="rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700"
                >
                    Search Users
                </button>

                <button
                    type="button"
                    onClick={() => {
                        setSearchInput("");
                        loadUsers("");
                    }}
                    className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium"
                >
                    <RefreshCw size={16} />
                    Reset
                </button>

            </form>

            {error && (
                <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                    {error}
                </div>
            )}

            {/* Users table */}
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">

                <div className="border-b border-slate-200 p-5">
                    <h3 className="font-bold text-slate-900">
                        Registered Users
                    </h3>

                    <p className="text-xs text-slate-500 mt-1">
                        {users.length} records on this page
                    </p>
                </div>

                {loading ? (

                    <div className="p-12 text-center text-slate-500">
                        Loading users...
                    </div>

                ) : users.length === 0 ? (

                    <div className="p-12 text-center text-slate-500">
                        No users found.
                    </div>

                ) : (

                    <div className="overflow-x-auto">

                        <table className="w-full text-left text-sm">

                            <thead className="bg-slate-50 text-xs uppercase text-slate-500">

                                <tr>
                                    <th className="px-5 py-4">User</th>
                                    <th className="px-5 py-4">Wallet</th>
                                    <th className="px-5 py-4">Account</th>
                                    <th className="px-5 py-4">Wallet Status</th>
                                    <th className="px-5 py-4">Actions</th>
                                </tr>

                            </thead>

                            <tbody className="divide-y divide-slate-100">

                                {users.map(user => (

                                    <tr key={user.id} className="hover:bg-slate-50">

                                        <td className="px-5 py-4">

                                            <p className="font-semibold text-slate-900">
                                                {user.name}
                                            </p>

                                            <p className="text-xs text-slate-500 mt-1">
                                                {user.email}
                                            </p>

                                            <p className="text-xs text-slate-400 mt-1">
                                                ID: {user.id}
                                            </p>

                                        </td>

                                        <td className="px-5 py-4">

                                            {user.wallet ? (
                                                <>
                                                    <p className="font-semibold">
                                                        {formatPaise(user.wallet.balancePaise)}
                                                    </p>

                                                    <p className="text-xs text-slate-400 mt-1">
                                                        Wallet #{user.wallet.id}
                                                    </p>
                                                </>
                                            ) : (
                                                <span className="text-slate-400">
                                                    Not available
                                                </span>
                                            )}

                                        </td>

                                        <td className="px-5 py-4">

                                            <span className={`
                                                rounded-full px-3 py-1 text-xs font-semibold
                                                ${user.isActive
                                                    ? "bg-emerald-50 text-emerald-700"
                                                    : "bg-red-50 text-red-700"
                                                }
                                            `}>
                                                {user.isActive ? "ACTIVE" : "SUSPENDED"}
                                            </span>

                                            <p className="text-xs text-slate-400 mt-2">
                                                {user.isVerified ? "Verified" : "Unverified"}
                                            </p>

                                        </td>

                                        <td className="px-5 py-4">

                                            {user.wallet ? (
                                                <span className={
                                                    user.wallet.status === "ACTIVE"
                                                        ? "text-emerald-700"
                                                        : "text-red-700"
                                                }>
                                                    {user.wallet.status}
                                                </span>
                                            ) : (
                                                "—"
                                            )}

                                        </td>

                                        <td className="px-5 py-4">

                                            <div className="flex flex-wrap gap-2">

                                                <button
                                                    disabled={busyId !== ""}
                                                    onClick={() => updateUserStatus(user)}
                                                    title="Change account status"
                                                    className="flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium hover:bg-slate-100 disabled:opacity-50"
                                                >
                                                    <ShieldBan size={14} />
                                                    {user.isActive ? "Suspend" : "Activate"}
                                                </button>

                                                {user.wallet && (
                                                    <>
                                                    <button
                                                        disabled={busyId !== ""}
                                                        onClick={() => addFundsToWallet(user)}
                                                        title="Add money to wallet"
                                                        className="flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700 hover:bg-emerald-100 disabled:opacity-50"
                                                    >
                                                        Add ₹
                                                    </button>

                                                    <button
                                                        disabled={busyId !== ""}
                                                        onClick={() => updateWalletStatus(user)}
                                                        title="Change wallet status"
                                                        className="flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium hover:bg-slate-100 disabled:opacity-50"
                                                    >

                                                        {user.wallet.status === "ACTIVE"
                                                            ? <Wallet size={14} />
                                                            : <Unlock size={14} />
                                                        }

                                                        {user.wallet.status === "ACTIVE"
                                                            ? "Freeze"
                                                            : "Unfreeze"
                                                        }

                                                    </button>
                                                    </>
                                                )}

                                            </div>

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
