import "dotenv/config";

import app from "./app.js";
import { testDatabaseConnection } from "./config/database.js";

const PORT = process.env.PORT || 5000;

async function startServer() {
    try {
        await testDatabaseConnection();

        app.listen(PORT, () => {
            console.log(`NOVA Wallet server running on port ${PORT}`);
        });

    } catch (error) {
        console.error("Server startup failed:", error.message);
        process.exit(1);
    }
}

startServer();