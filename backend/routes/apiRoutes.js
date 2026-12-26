import express from "express";
import { Transfer } from "../models/Transfer.js";
import { Room } from "../models/Room.js";

const router = express.Router();

router.get("/health", async (req, res) => {
  try {
    const activeRooms = await Room.countDocuments({
      expiresAt: { $gt: new Date() },
    });

    res.json({
      status: "ok",
      database: "mongodb",
      activeRooms,
      uptime: process.uptime(),
      timestamp: Date.now(),
    });
  } catch (error) {
    console.log("Health check error:", error.message);
    res.status(500).json({ status: "error", message: "Database error" });
  }
});

router.get("/transfers", async (req, res) => {
  try {
    const records = await Transfer.find().sort({ createdAt: -1 }).limit(100);
    res.json(records);
  } catch (error) {
    console.log("Get transfers error:", error.message);
    res.status(500).json({ message: "Failed to load transfers" });
  }
});

router.post("/transfers", async (req, res) => {
  try {
    const data = req.body || {};
    const record = await Transfer.create({
      code: data.code || "000000",
      fileName: data.fileName || "Unknown File",
      fileSize: Number(data.fileSize) || 0,
      fileType: data.fileType || "application/octet-stream",
      fileCount: Number(data.fileCount) || 1,
      direction: data.direction === "receive" ? "receive" : "send",
      status: data.status || "completed",
      duration: Number(data.duration) || 0,
    });

    res.status(201).json(record);
  } catch (error) {
    console.log("Save transfer error:", error.message);
    res.status(500).json({ message: "Failed to save transfer" });
  }
});

router.delete("/transfers", async (req, res) => {
  try {
    await Transfer.deleteMany({});
    res.json({ message: "Transfer history cleared" });
  } catch (error) {
    console.log("Clear transfers error:", error.message);
    res.status(500).json({ message: "Failed to clear transfer history" });
  }
});

router.get("/rooms/:code", async (req, res) => {
  try {
    const code = req.params.code ? req.params.code.trim() : "";
    const room = await Room.findOne({ code });

    if (!room || room.expiresAt.getTime() < Date.now()) {
      return res.status(404).json({
        exists: false,
        message: "Transfer code not found or expired",
      });
    }

    res.json({
      exists: true,
      code: room.code,
      hasReceiver: Boolean(room.receiverSocketId),
      fileMeta: room.fileMeta,
      expiresIn: Math.max(
        0,
        Math.floor((room.expiresAt.getTime() - Date.now()) / 1000)
      ),
    });
  } catch (error) {
    console.log("Room lookup error:", error.message);
    res.status(500).json({ exists: false, message: "Database error" });
  }
});

export default router;
