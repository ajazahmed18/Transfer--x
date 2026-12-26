import express from "express";
import dotenv from "dotenv";
import cors from "cors";
import path from "path";
import fs from "fs";
import { createServer } from "http";
import { Server } from "socket.io";

import connectDB from "./config/db.js";
import apiRoutes from "./routes/apiRoutes.js";
import registerSignaling from "./sockets/signaling.js";

dotenv.config({ override: true });
if (!process.env.MONGO_URI) {
    dotenv.config({ path: "../.env", override: true });
}

const app = express();
const httpServer = createServer(app);

const PORT = process.env.PORT || 8000;
const configuredOrigins = (process.env.CLIENT_ORIGINS || process.env.CLIENT_URL || "")
    .split(",")
    .map((origin) => origin.trim().replace(/\/$/, ""))
    .filter(Boolean);
const allowedOrigins = [...new Set([
    "http://localhost:5173",
    "http://localhost:3000",
    ...configuredOrigins
])];
const corsOptions = {
    origin: allowedOrigins,
    credentials: true
};

// SOCKET.IO CONFIGURATION
const io = new Server(httpServer, {
    cors: {
        origin: allowedOrigins,
        methods: ["GET", "POST"],
        credentials: true
    },
    maxHttpBufferSize: 1e6
});

app.set("io", io);
registerSignaling(io);

// MIDDLEWARE
app.use(cors(corsOptions));
app.use(express.json());

// ROUTES
app.use("/api", apiRoutes);

// START SERVER
const startServer = async () => {
    try {
        await connectDB();

        // Only mount the frontend when started from the root folder or on Render
        if (process.env.SERVE_FRONTEND === "true") {
            const distPath = path.join(process.cwd(), "dist");
            const indexPath = path.join(distPath, "index.html");

            if (process.env.NODE_ENV === "production" && fs.existsSync(indexPath)) {
                app.use(express.static(distPath));
                app.get("*", (req, res) => {
                    res.sendFile(indexPath);
                });
            } else {
                const { createServer: createViteServer } = await import("vite");
                const vite = await createViteServer({
                    server: { middlewareMode: true },
                    appType: "spa"
                });
                app.use(vite.middlewares);
            }
        }

        // ERROR HANDLING
        app.use((error, req, res, next) => {
            console.log("SERVER ERROR:", error);

            return res.status(500).json({
                message: "Something went wrong"
            });
        });

        httpServer.listen(PORT, () => {
            console.log(`Server is running on port ${PORT}`);
            console.log("Socket.IO server is ready");
        });
    } catch (error) {
        console.log("Database connection failed:", error);
        process.exit(1);
    }
};

startServer();
