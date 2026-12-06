
import { useState } from "react";

import {
    Link,
    Navigate,
    useNavigate
} from "react-router-dom";

import {
    Wallet,
    Mail,
    KeyRound,
    LoaderCircle
} from "lucide-react";

import {
    useUserAuth
} from "../../context/UserAuthContext.jsx";

export default function UserLogin() {

    const navigate = useNavigate();

    const {
        requestLoginOtp,
        login,
        isAuthenticated
    } = useUserAuth();

    const [email, setEmail] = useState("");

    const [otp, setOtp] = useState("");

    const [otpSent, setOtpSent] = useState(false);

    const [loading, setLoading] = useState(false);

    const [error, setError] = useState("");

    const [message, setMessage] = useState("");

    if (isAuthenticated) {
        return <Navigate to="/app" replace />;
    }

    async function handleRequestOtp(event) {

        event.preventDefault();

        setLoading(true);
        setError("");
        setMessage("");

        try {

            const result = await requestLoginOtp(email);

            setOtpSent(true);

            setMessage(result.message);

        } catch (error) {

            setError(
                error.response?.data?.message ||
                "Unable to request login OTP"
            );

        } finally {

            setLoading(false);

        }
    }

    async function handleLogin(event) {

        event.preventDefault();

        setLoading(true);
        setError("");

        try {

            await login({
                email,
                otp
            });

            navigate("/app", {
                replace: true
            });

        } catch (error) {

            setError(
                error.response?.data?.message ||
                "Login failed. Check your OTP."
            );

        } finally {

            setLoading(false);

        }
    }

    return (
        <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">

            <div className="w-full max-w-md">

                <div className="text-center mb-8">

                    <div className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-600 text-white mb-4">
                        <Wallet size={29} />
                    </div>

                    <h1 className="text-3xl text-white font-bold">
                        NOVA Wallet
                    </h1>

                    <p className="text-slate-400 mt-2 text-sm">
                        Your digital wallet account
                    </p>

                </div>

                <div className="rounded-2xl bg-white p-7 sm:p-9 shadow-2xl">

                    <h2 className="text-2xl font-bold text-slate-900">
                        Welcome Back
                    </h2>

                    <p className="text-sm text-slate-500 mt-2 mb-7">
                        Login using your registered email.
                    </p>

                    {error && (
                        <div className="mb-5 p-3 rounded-lg border border-red-200 bg-red-50 text-red-700 text-sm">
                            {error}
                        </div>
                    )}

                    {message && (
                        <div className="mb-5 p-3 rounded-lg border border-blue-200 bg-blue-50 text-blue-700 text-sm">
                            {message}
                        </div>
                    )}

                    {!otpSent ? (

                        <form
                            onSubmit={handleRequestOtp}
                            className="space-y-5"
                        >

                            <div>

                                <label className="block text-sm font-medium mb-2">
                                    Email Address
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
                                        placeholder="your@email.com"
                                        required
                                        maxLength={150}
                                        className="w-full rounded-xl border border-slate-200 bg-slate-50 py-3 pl-10 pr-4 outline-none focus:border-blue-500"
                                    />

                                </div>

                            </div>

                            <button
                                disabled={loading}
                                className="w-full rounded-xl bg-blue-600 py-3.5 font-semibold text-white hover:bg-blue-700 disabled:opacity-60 flex justify-center gap-2"
                            >

                                {loading && (
                                    <LoaderCircle
                                        size={19}
                                        className="animate-spin"
                                    />
                                )}

                                Send Login OTP

                            </button>

                        </form>

                    ) : (

                        <form
                            onSubmit={handleLogin}
                            className="space-y-5"
                        >

                            <div>

                                <label className="block text-sm font-medium mb-2">
                                    Email OTP
                                </label>

                                <div className="relative">

                                    <KeyRound
                                        size={18}
                                        className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                                    />

                                    <input
                                        value={otp}
                                        onChange={event =>
                                            setOtp(
                                                event.target.value
                                                    .replace(/\D/g, "")
                                                    .slice(0, 6)
                                            )
                                        }
                                        placeholder="Enter 6 digit OTP"
                                        inputMode="numeric"
                                        pattern="[0-9]{6}"
                                        maxLength={6}
                                        required
                                        className="w-full rounded-xl border border-slate-200 bg-slate-50 py-3 pl-10 pr-4 tracking-widest outline-none focus:border-blue-500"
                                    />

                                </div>

                            </div>

                            <button
                                disabled={loading || otp.length !== 6}
                                className="w-full rounded-xl bg-blue-600 py-3.5 font-semibold text-white hover:bg-blue-700 disabled:opacity-60 flex justify-center gap-2"
                            >

                                {loading && (
                                    <LoaderCircle
                                        size={19}
                                        className="animate-spin"
                                    />
                                )}

                                Verify & Login

                            </button>

                            <button
                                type="button"
                                onClick={() => {
                                    setOtpSent(false);
                                    setOtp("");
                                    setMessage("");
                                }}
                                className="w-full text-sm text-blue-600 font-medium"
                            >
                                Change Email
                            </button>

                        </form>

                    )}

                    <div className="mt-7 text-center text-sm text-slate-500">
                        New to NOVA Wallet?{" "}
                        <Link
                            to="/register"
                            className="font-semibold text-blue-600 hover:underline"
                        >
                            Create account
                        </Link>
                    </div>

                </div>

                <p className="text-center text-xs text-slate-500 mt-7">
                    Demo Wallet · Secure Email Authentication
                </p>

            </div>

        </div>
    );
}
