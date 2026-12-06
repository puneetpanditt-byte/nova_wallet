
import { useEffect, useState } from "react";

import { Html5QrcodeScanner } from "html5-qrcode";

import {
    Camera,
    CheckCircle2,
    ArrowRight,
    LoaderCircle,
    RefreshCw,
    ShieldCheck,
    Wallet
} from "lucide-react";

import userApi from "../../lib/userApi.js";

// Convert decimal rupees to paise without floating-point arithmetic
function rupeesToPaise(value) {

    if (!/^\d+(\.\d{1,2})?$/.test(value)) {
        throw new Error("Enter a valid amount with up to 2 decimal places");
    }

    const [rupees, paise = ""] = value.split(".");

    const amount =
        BigInt(rupees) * 100n +
        BigInt(paise.padEnd(2, "0"));

    if (amount < 100n || amount > 10000000n) {
        throw new Error("Amount must be between ₹1 and ₹100,000");
    }

    return amount.toString();
}

function formatPaise(value) {

    const amount = BigInt(value || "0");

    return `₹${(amount / 100n).toLocaleString("en-IN")}.${String(
        amount % 100n
    ).padStart(2, "0")}`;
}

export default function SendMoney() {

    const [scannerOpen, setScannerOpen] = useState(false);

    const [qrPayload, setQrPayload] = useState("");

    const [recipient, setRecipient] = useState(null);

    const [amount, setAmount] = useState("");

    const [description, setDescription] = useState("");

    const [idempotencyKey, setIdempotencyKey] = useState("");

    const [loading, setLoading] = useState(false);

    const [scanError, setScanError] = useState("");

    const [message, setMessage] = useState("");

    const [receipt, setReceipt] = useState(null);

    // ==================================
    // QR SCANNER
    // ==================================

    useEffect(() => {

        if (!scannerOpen) return;

        let scanner;
        let cancelled = false;

        try {

            scanner = new Html5QrcodeScanner(
                "nova-qr-reader",
                {
                    fps: 10,
                    qrbox: {
                        width: 250,
                        height: 250
                    },
                    aspectRatio: 1
                },
                false
            );

            scanner.render(
                async (decodedText) => {

                    if (cancelled) return;

                    setScannerOpen(false);

                    setScanError("");
                    setMessage("");

                    setQrPayload(decodedText);

                    try {

                        const response = await userApi.post(
                            "/qr/resolve",
                            {
                                payload: decodedText
                            }
                        );

                        if (!cancelled) {
                            setRecipient(response.data.data.recipient);
                        }

                    } catch (error) {

                        if (!cancelled) {
                            setRecipient(null);
                            setQrPayload("");

                            setScanError(
                                error.response?.data?.message ||
                                "Unable to verify QR code"
                            );
                        }

                    }

                },

                () => {
                    // Ignore normal scanner frame errors.
                }
            );

        } catch (error) {

            setScanError("Unable to start QR scanner.");

        }

        return () => {

            cancelled = true;

            if (scanner) {
                scanner.clear().catch(() => {});
            }

        };

    }, [scannerOpen]);

    // ==================================
    // START SCANNING
    // ==================================

    function startScanner() {

        setRecipient(null);
        setQrPayload("");
        setReceipt(null);
        setScanError("");
        setMessage("");

        setScannerOpen(true);

    }

    // ==================================
    // SEND MONEY
    // ==================================

    async function handleTransfer(event) {

        event.preventDefault();

        if (!recipient || !qrPayload) {
            setScanError("Please scan a valid recipient QR first.");
            return;
        }

        let amountPaise;

        try {

            amountPaise = rupeesToPaise(amount);

        } catch (error) {

            setScanError(error.message);
            return;
        }

        if (!window.confirm(
            `Confirm transfer of ₹${amount} to ${recipient.name}?`
        )) {
            return;
        }

        // Keep the same key for an identical retry after a failure
        const requestKey =
            idempotencyKey || crypto.randomUUID();

        setIdempotencyKey(requestKey);

        setLoading(true);
        setScanError("");
        setMessage("");

        try {

            const response = await userApi.post(
                "/transfers/qr",
                {
                    qr_payload: qrPayload,
                    amount_paise: amountPaise,
                    description
                },
                {
                    headers: {
                        "Idempotency-Key": requestKey
                    }
                }
            );

            const transaction =
                response.data.data.transaction;

            setReceipt(transaction);

            setMessage(response.data.message);

            setAmount("");
            setDescription("");

            setIdempotencyKey("");

        } catch (error) {

            setScanError(
                error.response?.data?.message ||
                "Transfer failed. Check your transaction history before retrying."
            );

        } finally {

            setLoading(false);

        }

    }

    // ==================================
    // RESET FORM
    // ==================================

    function resetTransfer() {

        setRecipient(null);
        setQrPayload("");
        setAmount("");
        setDescription("");
        setReceipt(null);
        setIdempotencyKey("");
        setScanError("");
        setMessage("");

    }

    return (

        <div className="mx-auto max-w-2xl space-y-6">

            <div>
                <h1 className="text-2xl font-bold text-slate-900">
                    Send Money
                </h1>

                <p className="mt-1 text-sm text-slate-500">
                    Scan a NOVA Wallet QR and transfer demo balance.
                </p>
            </div>

            {scanError && (
                <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                    {scanError}
                </div>
            )}

            {message && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">
                    {message}
                </div>
            )}

            {/* Success receipt */}
            {receipt && (

                <div className="rounded-2xl border border-emerald-200 bg-white p-7 text-center">

                    <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                        <CheckCircle2 size={35} />
                    </div>

                    <h2 className="mt-4 text-xl font-bold text-slate-900">
                        Transfer Successful
                    </h2>

                    <p className="mt-2 text-3xl font-bold text-emerald-600">
                        {formatPaise(receipt.amountPaise)}
                    </p>

                    <div className="mt-6 rounded-xl bg-slate-50 p-4 text-left text-sm space-y-2">

                        <div className="flex justify-between gap-2">
                            <span className="text-slate-500">
                                Transaction ID
                            </span>

                            <span className="font-medium break-all text-right">
                                {receipt.transactionId}
                            </span>
                        </div>

                        <div className="flex justify-between">
                            <span className="text-slate-500">
                                Status
                            </span>

                            <span className="font-semibold text-emerald-700">
                                {receipt.status}
                            </span>
                        </div>

                        {receipt.senderBalance && (
                            <div className="flex justify-between">
                                <span className="text-slate-500">
                                    Remaining balance
                                </span>

                                <span className="font-semibold">
                                    {formatPaise(receipt.senderBalancePaise)}
                                </span>
                            </div>
                        )}

                    </div>

                    <button
                        onClick={resetTransfer}
                        className="mt-6 w-full rounded-xl bg-blue-600 py-3 font-semibold text-white hover:bg-blue-700"
                    >
                        Make Another Transfer
                    </button>

                </div>

            )}

            {!receipt && (

                <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-7 space-y-6">

                    {/* QR scanner */}
                    {!recipient && (

                        <div className="space-y-4">

                            <div className="text-center">

                                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
                                    <Camera size={31} />
                                </div>

                                <h2 className="mt-4 text-lg font-bold">
                                    Scan Recipient QR
                                </h2>

                                <p className="mt-1 text-sm text-slate-500">
                                    Scan another NOVA Wallet user's QR code.
                                </p>

                            </div>

                            {!scannerOpen ? (

                                <button
                                    onClick={startScanner}
                                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 py-3.5 font-semibold text-white hover:bg-blue-700"
                                >
                                    <Camera size={19} />
                                    Open QR Scanner
                                </button>

                            ) : (

                                <div className="rounded-xl border border-slate-200 p-3">

                                    <div
                                        id="nova-qr-reader"
                                        className="w-full overflow-hidden"
                                    />

                                    <button
                                        onClick={() => setScannerOpen(false)}
                                        className="mt-3 w-full rounded-xl border border-slate-200 py-2.5 text-sm font-medium"
                                    >
                                        Cancel Scanning
                                    </button>

                                </div>

                            )}

                        </div>

                    )}

                    {/* Recipient details */}
                    {recipient && (

                        <>

                            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">

                                <div className="flex items-center gap-3">

                                    <div className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-emerald-600">
                                        <ShieldCheck size={22} />
                                    </div>

                                    <div className="flex-1 min-w-0">

                                        <p className="text-xs text-emerald-700">
                                            Verified recipient
                                        </p>

                                        <h3 className="font-bold text-emerald-900 truncate">
                                            {recipient.name}
                                        </h3>

                                        <p className="text-xs text-emerald-700">
                                            Wallet #{recipient.walletId}
                                        </p>

                                    </div>

                                    <CheckCircle2
                                        className="text-emerald-600"
                                        size={22}
                                    />

                                </div>

                            </div>

                            <form
                                onSubmit={handleTransfer}
                                className="space-y-5"
                            >

                                <div>

                                    <label className="mb-2 block text-sm font-semibold text-slate-700">
                                        Transfer Amount (INR)
                                    </label>

                                    <div className="relative">

                                        <span className="absolute left-4 top-1/2 -translate-y-1/2 text-2xl text-slate-400">
                                            ₹
                                        </span>

                                        <input
                                            type="text"
                                            inputMode="decimal"
                                            value={amount}
                                            onChange={event => {
                                                setAmount(event.target.value);
                                                setIdempotencyKey("");
                                            }}
                                            placeholder="0.00"
                                            required
                                            className="w-full rounded-xl border border-slate-200 py-4 pl-10 pr-4 text-2xl font-bold outline-none focus:border-blue-500"
                                        />

                                    </div>

                                    <p className="mt-2 text-xs text-slate-400">
                                        Minimum ₹1 · Maximum ₹100,000 per demo transfer.
                                    </p>

                                </div>

                                <div>

                                    <label className="mb-2 block text-sm font-semibold text-slate-700">
                                        Description (Optional)
                                    </label>

                                    <input
                                        value={description}
                                        onChange={event => {
                                            setDescription(event.target.value);
                                            setIdempotencyKey("");
                                        }}
                                        maxLength={120}
                                        placeholder="Enter payment note"
                                        className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-blue-500"
                                    />

                                </div>

                                <div className="rounded-xl bg-slate-50 p-4 text-sm">

                                    <div className="flex items-center gap-2 text-slate-600">
                                        <Wallet size={17} />
                                        Wallet-to-wallet demo transfer
                                    </div>

                                    <p className="mt-2 text-xs text-slate-500">
                                        Confirm the recipient and amount before sending.
                                    </p>

                                </div>

                                <button
                                    type="submit"
                                    disabled={loading || !amount}
                                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 py-3.5 font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                                >

                                    {loading ? (
                                        <>
                                            <LoaderCircle size={19} className="animate-spin" />
                                            Processing...
                                        </>
                                    ) : (
                                        <>
                                            Confirm & Send
                                            <ArrowRight size={19} />
                                        </>
                                    )}

                                </button>

                                <button
                                    type="button"
                                    onClick={resetTransfer}
                                    disabled={loading}
                                    className="w-full rounded-xl border border-slate-200 py-3 text-sm font-medium text-slate-600 hover:bg-slate-50"
                                >
                                    Scan Different QR
                                </button>

                            </form>

                        </>

                    )}

                </div>

            )}

            <p className="text-center text-xs text-slate-400">
                NOVA Wallet demo transfers use simulated balances, not bank funds.
            </p>

        </div>

    );
}
