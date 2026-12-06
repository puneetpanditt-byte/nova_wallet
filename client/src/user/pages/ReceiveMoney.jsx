
import { useState } from "react";

import { QRCodeSVG } from "qrcode.react";

import {
    QrCode,
    Copy,
    RefreshCw,
    ShieldCheck,
    Wallet,
    Ban
} from "lucide-react";

import userApi from "../../lib/userApi.js";

export default function ReceiveMoney() {

    const [qr, setQr] = useState(null);

    const [loading, setLoading] = useState(false);

    const [error, setError] = useState("");

    const [message, setMessage] = useState("");

    async function generateQr() {

        setLoading(true);
        setError("");
        setMessage("");

        try {

            const response = await userApi.post("/qr/create");

            setQr(response.data.data.qr);

            setMessage("Your wallet QR is ready.");

        } catch (error) {

            setError(
                error.response?.data?.message ||
                "Unable to generate QR code"
            );

        } finally {

            setLoading(false);

        }
    }

    async function revokeQr() {

        if (!window.confirm(
            "Revoke this QR? The existing QR will stop working."
        )) {
            return;
        }

        setLoading(true);
        setError("");
        setMessage("");

        try {

            await userApi.post("/qr/revoke");

            setQr(null);

            setMessage("Your wallet QR has been revoked.");

        } catch (error) {

            setError(
                error.response?.data?.message ||
                "Unable to revoke QR"
            );

        } finally {

            setLoading(false);

        }
    }

    async function copyPayload() {

        if (!qr?.payload) return;

        try {

            await navigator.clipboard.writeText(qr.payload);

            setMessage("QR payload copied.");

        } catch {

            setError("Clipboard access is unavailable.");

        }
    }

    return (
        <div className="mx-auto max-w-2xl space-y-6">

            <div>
                <h1 className="text-2xl font-bold text-slate-900">
                    Receive Money
                </h1>

                <p className="mt-1 text-sm text-slate-500">
                    Generate your personal NOVA Wallet QR code.
                </p>
            </div>

            {error && (
                <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                    {error}
                </div>
            )}

            {message && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">
                    {message}
                </div>
            )}

            <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-9">

                {!qr ? (

                    <div className="py-8 text-center">

                        <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
                            <QrCode size={38} />
                        </div>

                        <h2 className="mt-5 text-xl font-bold">
                            Your Wallet QR
                        </h2>

                        <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-slate-500">
                            Generate a secure QR code. Other NOVA Wallet users can scan it to identify your wallet.
                        </p>

                        <button
                            onClick={generateQr}
                            disabled={loading}
                            className="mt-7 flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 py-3.5 font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                        >

                            <QrCode size={19} />

                            {loading ? "Generating..." : "Generate My QR"}

                        </button>

                    </div>

                ) : (

                    <div className="text-center">

                        <div className="mb-5 flex items-center justify-center gap-2 text-emerald-700">
                            <ShieldCheck size={20} />

                            <span className="text-sm font-semibold">
                                Active Wallet QR
                            </span>
                        </div>

                        <div className="mx-auto inline-flex rounded-2xl border border-slate-200 bg-white p-4">
                            <QRCodeSVG
                                value={qr.payload}
                                size={250}
                                level="M"
                                includeMargin={true}
                            />
                        </div>

                        <h2 className="mt-5 text-xl font-bold">
                            Scan to identify my wallet
                        </h2>

                        <p className="mt-2 text-sm text-slate-500">
                            Wallet ID: #{qr.walletId}
                        </p>

                        <button
                            onClick={copyPayload}
                            className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 py-3 text-sm font-semibold hover:bg-slate-50"
                        >
                            <Copy size={17} />
                            Copy QR Payload
                        </button>

                        <button
                            onClick={generateQr}
                            disabled={loading}
                            className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                        >
                            <RefreshCw size={17} />
                            Generate New QR
                        </button>

                        <button
                            onClick={revokeQr}
                            disabled={loading}
                            className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-red-200 py-3 text-sm font-semibold text-red-600 hover:bg-red-50 disabled:opacity-60"
                        >
                            <Ban size={17} />
                            Revoke QR
                        </button>

                    </div>

                )}

            </div>

            <div className="rounded-xl border border-blue-100 bg-blue-50 p-4">

                <div className="flex items-center gap-2 text-blue-800">
                    <Wallet size={19} />

                    <h3 className="font-semibold text-sm">
                        QR Security
                    </h3>
                </div>

                <p className="mt-2 text-xs leading-6 text-blue-700">
                    This QR identifies your demo wallet. It does not authorize a payment. Every transfer still requires sender authentication and confirmation.
                </p>

            </div>

        </div>
    );
}
