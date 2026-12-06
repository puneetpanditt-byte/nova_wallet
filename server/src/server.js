import "dotenv/config";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import bcrypt from "bcrypt";

import app from "./app.js";
import pool, { testDatabaseConnection } from "./config/database.js";

const PORT = process.env.PORT || 5000;

async function ensureMigrations() {
    await pool.query(`
        CREATE TABLE IF NOT EXISTS wallets (
            id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            user_id BIGINT UNSIGNED NOT NULL UNIQUE,
            balance_paise BIGINT NOT NULL DEFAULT 0,
            currency VARCHAR(10) NOT NULL DEFAULT 'INR',
            status ENUM('ACTIVE', 'FROZEN', 'CLOSED') NOT NULL DEFAULT 'ACTIVE',
            created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
        )
    `);
    await pool.query(`
        CREATE TABLE IF NOT EXISTS otp_challenges (
            id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            email VARCHAR(255) NOT NULL,
            purpose VARCHAR(50) NOT NULL,
            otp_hash VARCHAR(255) NOT NULL,
            expires_at TIMESTAMP NOT NULL,
            consumed_at TIMESTAMP NULL DEFAULT NULL,
            attempts INT NOT NULL DEFAULT 0,
            created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
        )
    `);

    const [rows] = await pool.query(
        "SELECT COUNT(*) AS cnt FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = 'admin_accounts'"
    );
    if (rows[0].cnt > 0) return;

    const __dirname = path.dirname(fileURLToPath(import.meta.url));
    const migrationsDir = path.resolve(__dirname, "../database/migrations");
    const files = fs.readdirSync(migrationsDir).filter((f) => f.endsWith(".sql")).sort();
    const conn = await pool.getConnection();
    try {
        await conn.query("SET FOREIGN_KEY_CHECKS = 0");
        await conn.query(`
            CREATE TABLE IF NOT EXISTS wallets (
                id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
                user_id BIGINT UNSIGNED NOT NULL UNIQUE,
                balance_paise BIGINT NOT NULL DEFAULT 0,
                currency VARCHAR(10) NOT NULL DEFAULT 'INR',
                status ENUM('ACTIVE', 'FROZEN', 'CLOSED') NOT NULL DEFAULT 'ACTIVE',
                created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
            )
        `);
        for (const file of files) {
            const sql = fs.readFileSync(path.join(migrationsDir, file), "utf8");
            for (const stmt of sql.split(/;\s*\n/).map((s) => s.trim()).filter(Boolean)) {
                if (/^(USE|CREATE\s+DATABASE)\s+/i.test(stmt)) continue;
                try {
                    await conn.query(stmt);
                } catch (err) {
                    if (err.code === "ER_TABLE_EXISTS_ERROR" || err.code === "ER_DUP_FIELDNAME") continue;
                    throw err;
                }
            }
            console.log(`Applied migration: ${file}`);
        }
        await conn.query("SET FOREIGN_KEY_CHECKS = 1");
    } finally {
        conn.release();
    }
}

async function ensureDefaultAdmin() {
    const [rows] = await pool.query("SELECT COUNT(*) AS cnt FROM admin_accounts");
    if (rows[0].cnt > 0) return;
    const hash = await bcrypt.hash("Admin@NovaWallet123", 12);
    await pool.execute(
        "INSERT INTO admin_accounts (name, email, password_hash, role, is_active) VALUES (?, ?, ?, 'SUPER_ADMIN', TRUE)",
        ["Super Admin", "admin@novawallet.com", hash]
    );
    console.log("Default admin created: admin@novawallet.com");
}

async function startServer() {
    try {
        await testDatabaseConnection();
        await ensureMigrations();
        await ensureDefaultAdmin();

        app.listen(PORT, () => {
            console.log(`NOVA Wallet server running on port ${PORT}`);
        });

    } catch (error) {
        console.error("Server startup failed:", error.message);
        process.exit(1);
    }
}

startServer();