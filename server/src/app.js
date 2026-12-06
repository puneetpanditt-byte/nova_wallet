
import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";

import authRoutes from "./modules/auth/auth.routes.js";
import loginRoutes from "./modules/auth/login.routes.js";
import sessionRoutes from "./modules/auth/session.routes.js";

import userRoutes from "./modules/users/users.routes.js";
import walletRoutes from "./modules/wallets/wallets.routes.js";
import transferRoutes from "./modules/transfers/transfer.routes.js";
import transactionRoutes from "./modules/transactions/transactions.routes.js";
import qrRoutes from "./modules/qr/qr.routes.js";

import adminRoutes from "./modules/admin/admin.routes.js";
import adminMonitoringRoutes from "./modules/admin-monitoring/monitoring.routes.js";

const app = express();
app.set("trust proxy", 1);

app.use(helmet());

const allowedOrigins = [
    process.env.CLIENT_URL || "http://localhost:5173",
    "https://localhost",
    "http://localhost",
    "capacitor://localhost"
];

app.use(cors({
    origin(origin, callback) {
        if (!origin || allowedOrigins.includes(origin)) {
            return callback(null, true);
        }
        return callback(new Error("Not allowed by CORS"));
    },
    credentials: true
}));

app.use(express.json({
    limit: "10kb"
}));

app.use(cookieParser());

// Health check
app.get("/api/health", (req, res) => {
    res.status(200).json({
        success: true,
        message: "NOVA Wallet API is running"
    });
});

// User registration
app.use("/api/v1/auth", authRoutes);

// User login
app.use("/api/v1/auth/login", loginRoutes);

// User sessions
app.use("/api/v1/auth", sessionRoutes);

// User profile
app.use("/api/v1", userRoutes);

// Wallet
app.use("/api/v1/wallet", walletRoutes);

// Money transfer
app.use("/api/v1/transfers", transferRoutes);

// Transaction history
app.use("/api/v1/transactions", transactionRoutes);

// QR system
app.use("/api/v1/qr", qrRoutes);

// Admin management
app.use("/api/v1/admin", adminRoutes);

// Admin transaction monitoring
app.use("/api/v1/admin/monitoring", adminMonitoringRoutes);

// 404 handler
app.use((req, res) => {
    res.status(404).json({
        success: false,
        message: "API endpoint not found"
    });
});

export default app;
