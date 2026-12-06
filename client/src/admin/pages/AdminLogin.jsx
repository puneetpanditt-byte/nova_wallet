
import { useState } from "react";

import { Navigate, useNavigate } from "react-router-dom";

import {
    Wallet,
    LockKeyhole,
    Mail,
    ShieldCheck,
    LoaderCircle
} from "lucide-react";

import { useAdminAuth } from "../../context/AdminAuthContext.jsx";

export default function AdminLogin() {

    const navigate = useNavigate();

    const { login, isAuthenticated, loading } = useAdminAuth();

    const [email, setEmail] = useState("");

    const [password, setPassword] = useState("");

    const [error, setError] = useState("");

    async function handleSubmit(event) {

        event.preventDefault();

        setError("");

        try {

            await login({
                email,
                password
            });

            navigate("/admin", {
                replace: true
            });

        } catch (error) {

            setError(
                error.response?.data?.message ||
                "Unable to login. Check your connection and credentials."
            );

        }
    }

    if (isAuthenticated) {
        return <Navigate to="/admin" replace />;
    }

    return (
        <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">

            <div className="w-full max-w-md">

                {/* Logo */}
                <div className="flex justify-center mb-8">

                    <div className="flex items-center gap-3">

                        <div className="h-12 w-12 bg-blue-600 rounded-2xl flex items-center justify-center text-white">
                            <Wallet size={27} />
                        </div>

                        <div>
                            <h1 className="text-white text-2xl font-bold">
                                NOVA Wallet
                            </h1>

                            <p className="text-slate-400 text-xs">
                                Administration Portal
                            </p>
                        </div>

                    </div>

                </div>

                {/* Login card */}
                <div className="bg-white rounded-2xl shadow-2xl p-7 sm:p-9">

                    <div className="mb-7">

                        <div className="h-12 w-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center mb-4">
                            <ShieldCheck size={25} />
                        </div>

                        <h2 className="text-2xl font-bold text-slate-900">
                            Admin Sign In
                        </h2>

                        <p className="text-sm text-slate-500 mt-2">
                            Sign in to manage NOVA Wallet.
                        </p>

                    </div>

                    {error && (
                        <div className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                            {error}
                        </div>
                    )}

                    <form onSubmit={handleSubmit} className="space-y-5">

                        {/* Email */}
                        <div>

                            <label className="block text-sm font-medium text-slate-700 mb-2">
                                Admin Email
                            </label>

                            <div className="relative">

                                <Mail
                                    size={18}
                                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                                />

                                <input
                                    type="email"
                                    value={email}
                                    onChange={event =>
                                        setEmail(event.target.value)
                                    }
                                    placeholder="admin@example.com"
                                    autoComplete="username"
                                    required
                                    maxLength={150}
                                    className="w-full rounded-xl border border-slate-200 bg-slate-50 py-3 pl-10 pr-4 text-sm outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
                                />

                            </div>

                        </div>

                        {/* Password */}
                        <div>

                            <label className="block text-sm font-medium text-slate-700 mb-2">
                                Password
                            </label>

                            <div className="relative">

                                <LockKeyhole
                                    size={18}
                                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                                />

                                <input
                                    type="password"
                                    value={password}
                                    onChange={event =>
                                        setPassword(event.target.value)
                                    }
                                    placeholder="Enter admin password"
                                    autoComplete="current-password"
                                    required
                                    maxLength={72}
                                    className="w-full rounded-xl border border-slate-200 bg-slate-50 py-3 pl-10 pr-4 text-sm outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
                                />

                            </div>

                        </div>

                        {/* Submit */}
                        <button
                            type="submit"
                            disabled={loading}
                            className="w-full flex items-center justify-center gap-2 rounded-xl bg-blue-600 py-3.5 font-semibold text-white transition hover:bg-blue-700 disabled:opacity-60"
                        >

                            {loading ? (
                                <>
                                    <LoaderCircle className="animate-spin" size={19} />
                                    Signing in...
                                </>
                            ) : (
                                "Sign In"
                            )}

                        </button>

                    </form>

                    <div className="mt-7 border-t border-slate-100 pt-5 text-center">

                        <p className="text-xs text-slate-400">
                            Authorized administrators only.
                        </p>

                    </div>

                </div>

                <p className="text-center text-xs text-slate-500 mt-7">
                    © {new Date().getFullYear()} NOVA Wallet. Admin Portal.
                </p>

            </div>

        </div>
    );
}
