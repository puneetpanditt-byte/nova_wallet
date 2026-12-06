
import "dotenv/config";

import bcrypt from "bcrypt";

import pool from "../src/config/database.js";

async function createAdmin() {

    const name = process.env.ADMIN_NAME;
    const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
    const password = process.env.ADMIN_PASSWORD;

    if (!name || !email || !password) {
        throw new Error(
            "ADMIN_NAME, ADMIN_EMAIL and ADMIN_PASSWORD are required"
        );
    }

    if (password.length < 12 || Buffer.byteLength(password) > 72) {
        throw new Error(
            "Admin password must be 12 to 72 bytes long"
        );
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const [result] = await pool.execute(
        `INSERT INTO admin_accounts
        (name, email, password_hash, role, is_active)
        VALUES (?, ?, ?, 'SUPER_ADMIN', TRUE)`,
        [
            name,
            email,
            passwordHash
        ]
    );

    console.log("Admin account created successfully");
    console.log("Admin ID:", result.insertId);
    console.log("Admin Email:", email);
    console.log("Admin Role: SUPER_ADMIN");
}

try {

    await createAdmin();

} catch (error) {

    console.error("Admin setup failed:", error.message);
    process.exitCode = 1;

} finally {

    await pool.end();

}
