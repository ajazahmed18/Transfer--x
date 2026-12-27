import express from "express";
import dotenv from "dotenv";
import cors from "cors";
import path from "path";
import fs from "fs";
import { createServer } from "http";
import mongoose from "mongoose";
import { Server } from "socket.io";
import { createAdapter } from "@socket.io/mongo-adapter";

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
let databaseConnectionPromise;
let socketAdapterPromise;
const ensureDatabaseConnection = () => {
    if (!databaseConnectionPromise) {
        databaseConnectionPromise = connectDB().catch((error) => {
            databaseConnectionPromise = undefined;
            throw error;
        });
    }
    return databaseConnectionPromise;
};

const ensureSocketAdapter = async () => {
    await ensureDatabaseConnection();

    if (!socketAdapterPromise) {
        socketAdapterPromise = (async () => {
            const isVercelDeployment = ["production", "preview"].includes(
                process.env.VERCEL_ENV
            );
            const database = mongoose.connection.db;
            const topology = await database.admin().command({ hello: 1 });
            const supportsChangeStreams = Boolean(topology.setName || topology.msg === "isdbgrid");

            if (!supportsChangeStreams) {
                if (isVercelDeployment) {
                    throw new Error(
                        "Vercel Socket.IO signaling requires MONGO_URI to point to a MongoDB replica set or sharded cluster."
                    );
                }
                return;
            }

            const events = database.collection("socket.io-adapter-events");
            await events.createIndex(
                { createdAt: 1 },
                { expireAfterSeconds: 3600 }
            );
            io.adapter(createAdapter(events, { addCreatedAtField: true }));
            console.log("Socket.IO MongoDB adapter is ready");
        })().catch((error) => {
            socketAdapterPromise = undefined;
            throw error;
        });
    }

    return socketAdapterPromise;
};

io.use(async (socket, next) => {
    try {
        await ensureSocketAdapter();
        next();
    } catch (error) {
        next(error);
    }
});
registerSignaling(io);

// MIDDLEWARE
app.use(cors(corsOptions));
app.use(express.json());
app.use(async (req, res, next) => {
    try {
        await ensureDatabaseConnection();
        next();
    } catch (error) {
        if (req.path === "/api/health") {
            const code = !process.env.MONGO_URI
                ? "MONGO_URI_MISSING"
                : error?.code === 8000 || error?.codeName === "AtlasError"
                    ? "MONGO_AUTH_FAILED"
                    : ["ENOTFOUND", "ECONNREFUSED", "ETIMEDOUT"].includes(error?.code)
                        ? "MONGO_NETWORK_ERROR"
                        : "MONGO_CONNECTION_FAILED";

            console.error("Database health check failed:", code);
            res.set("Cache-Control", "no-store");
            return res.status(503).json({
                status: "error",
                database: "unavailable",
                code
            });
        }

        next(error);
    }
});

// ROUTES
app.use("/api", apiRoutes);

// ERROR HANDLING
app.use((error, req, res, next) => {
    console.log("SERVER ERROR:", error);

    if (res.headersSent) {
        return next(error);
    }

    return res.status(500).json({
        message: "Something went wrong"
    });
});

// START SERVER
const startServer = async () => {
    try {
        await ensureDatabaseConnection();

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

        httpServer.listen(PORT, () => {
            console.log(`Server is running on port ${PORT}`);
            console.log("Socket.IO server is ready");
        });
    } catch (error) {
        console.log("Database connection failed:", error);
        process.exit(1);
    }
};

if (!process.env.VERCEL) {
    startServer();
}

export default httpServer;
