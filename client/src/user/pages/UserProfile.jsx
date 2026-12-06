
import { useEffect, useState } from "react";

import { useNavigate } from "react-router-dom";

import {
    UserCircle,
    Mail,
    ShieldCheck,
    Monitor,
    Smartphone,
    LogOut,
    RefreshCw,
    XCircle
} from "lucide-react";

import userApi from "../../lib/userApi.js";

import { useUserAuth } from "../../context/UserAuthContext.jsx";

export default function UserProfile() {

    const { user, logout } = useUserAuth();

    const navigate = useNavigate();

    const [sessions, setSessions] = useState([]);

    const [loading, setLoading] = useState(true);

    const [error, setError] = useState("");

    const [busyId, setBusyId] = useState("");

    async function loadSessions() {

        setLoading(true);
        setError("");

        try {

            const response = await userApi.get("/auth/sessions");

            setSessions(
                response.data.data.sessions
            );

        } catch (error) {

            setError(
                error.response?.data?.message ||
                "Unable to load device sessions"
            );

        } finally {

            setLoading(false);

        }
    }

    useEffect(() => {
        loadSessions();
    }, []);

    async function revokeSession(session) {

        if (!window.confirm(
            "Are you sure you want to logout this device?"
        )) {
            return;
        }

        setBusyId(session.sessionId);
        setError("");

        try {

            await userApi.delete(
                `/auth/sessions/${session.sessionId}`
            );

            if (session.isCurrent) {

                try {
                    await logout();
                } finally {
                    navigate("/login", {
                        replace: true
                    });
                }

                return;
            }

            await loadSessions();

        } catch (error) {

            setError(
                error.response?.data?.message ||
                "Unable to revoke device session"
            );

        } finally {

            setBusyId("");

        }
    }

    async function handleLogoutAll() {

        if (!window.confirm(
            "Logout from all active devices?"
        )) {
            return;
        }

        setBusyId("all");

        try {

            await userApi.post("/auth/logout-all");

            await logout();

        } finally {

            navigate("/login", {
                replace: true
            });

            setBusyId("");
        }
    }

    return (
        <div className="mx-auto max-w-3xl space-y-6">

            <div>
                <h1 className="text-2xl font-bold text-slate-900">
                    My Profile
                </h1>

                <p className="mt-1 text-sm text-slate-500">
                    Manage your account and active devices.
                </p>
            </div>

            {/* Profile details */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6">

                <div className="flex items-center gap-4">

                    <div className="flex h-16 w-16 items-center justify-center rounded-full bg-blue-50 text-blue-600">
                        <UserCircle size={39} />
                    </div>

                    <div>
                        <h2 className="text-xl font-bold text-slate-900">
                            {user?.name}
                        </h2>

                        <p className="mt-1 text-sm text-slate-500">
                            NOVA Wallet User
                        </p>
                    </div>

                </div>

                <div className="mt-7 space-y-4 border-t border-slate-100 pt-6">

                    <div className="flex items-center gap-3">

                        <Mail
                            size={19}
                            className="text-slate-400"
                        />

                        <div>
                            <p className="text-xs text-slate-400">
                                Email Address
                            </p>

                            <p className="mt-1 text-sm font-medium text-slate-800">
                                {user?.email}
                            </p>
                        </div>

                    </div>

                    <div className="flex items-center gap-3">

                        <ShieldCheck
                            size={19}
                            className="text-emerald-600"
                        />

                        <div>
                            <p className="text-xs text-slate-400">
                                Authentication
                            </p>

                            <p className="mt-1 text-sm font-medium text-emerald-700">
                                Email verified
                            </p>
                        </div>

                    </div>

                </div>

            </div>

            {/* Device sessions */}
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">

                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-5">

                    <div>
                        <h2 className="font-bold text-slate-900">
                            Active Devices
                        </h2>

                        <p className="mt-1 text-xs text-slate-500">
                            Manage your active login sessions.
                        </p>
                    </div>

                    <button
                        onClick={loadSessions}
                        disabled={loading}
                        className="flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm hover:bg-slate-50"
                    >
                        <RefreshCw size={15} />
                        Refresh
                    </button>

                </div>

                {error && (
                    <div className="m-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
                        {error}
                    </div>
                )}

                {loading ? (

                    <div className="p-10 text-center text-slate-500">
                        Loading devices...
                    </div>

                ) : sessions.length === 0 ? (

                    <div className="p-10 text-center text-slate-500">
                        No active sessions found.
                    </div>

                ) : (

                    <div className="divide-y divide-slate-100">

                        {sessions.map(session => (

                            <div
                                key={session.sessionId}
                                className="flex items-center gap-3 p-5"
                            >

                                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
                                    <Monitor size={21} />
                                </div>

                                <div className="min-w-0 flex-1">

                                    <div className="flex flex-wrap items-center gap-2">

                                        <p className="text-sm font-semibold text-slate-900">
                                            {session.device || "Unknown Device"}
                                        </p>

                                        {session.isCurrent && (
                                            <span className="rounded-full bg-emerald-50 px-2 py-1 text-[10px] font-semibold text-emerald-700">
                                                Current device
                                            </span>
                                        )}

                                    </div>

                                    <p className="mt-1 text-xs text-slate-500">
                                        IP: {session.ipAddress || "Unavailable"}
                                    </p>

                                    <p className="mt-1 text-xs text-slate-400">
                                        Login: {new Date(
                                            session.createdAt
                                        ).toLocaleString("en-IN")}
                                    </p>

                                </div>

                                <button
                                    onClick={() => revokeSession(session)}
                                    disabled={busyId !== ""}
                                    aria-label="Revoke session"
                                    className="rounded-xl p-2 text-red-500 hover:bg-red-50 disabled:opacity-40"
                                >
                                    {busyId === session.sessionId ? (
                                        <RefreshCw size={18} className="animate-spin" />
                                    ) : (
                                        <XCircle size={19} />
                                    )}
                                </button>

                            </div>

                        ))}

                    </div>

                )}

            </div>

            {/* Security action */}
            <div className="rounded-2xl border border-red-100 bg-white p-5">

                <div className="flex items-center gap-3">
                    <Smartphone size={20} className="text-red-600" />

                    <div>
                        <h3 className="font-bold text-slate-900">
                            Security & Sessions
                        </h3>

                        <p className="mt-1 text-xs text-slate-500">
                            Revoke all active NOVA Wallet sessions.
                        </p>
                    </div>
                </div>

                <button
                    onClick={handleLogoutAll}
                    disabled={busyId !== ""}
                    className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl border border-red-200 py-3 text-sm font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50"
                >
                    <LogOut size={17} />
                    Logout From All Devices
                </button>

            </div>

        </div>
    );
}
