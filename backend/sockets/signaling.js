import { Room } from "../models/Room.js";

const ROOM_EXPIRY_MS = 15 * 60 * 1000;

const generateUniqueCode = async () => {
  for (let i = 0; i < 100; i++) {
    const code = Math.floor(100000 + Math.random() * 900000).toString();
    const existing = await Room.findOne({ code });

    if (!existing || existing.expiresAt.getTime() < Date.now()) {
      if (existing) {
        await Room.deleteOne({ _id: existing._id });
      }
      return code;
    }
  }

  return Math.floor(100000 + Math.random() * 900000).toString();
};

const registerSignaling = (io) => {
  io.on("connection", (socket) => {
    console.log("Socket connected:", socket.id);

    socket.on("create-room", async (data, callback) => {
      try {
        const code = await generateUniqueCode();
        const expiresAt = new Date(Date.now() + ROOM_EXPIRY_MS);

        await Room.create({
          code,
          senderSocketId: socket.id,
          fileMeta: data?.fileMeta || null,
          expiresAt,
        });

        socket.join(`room-${code}`);
        callback?.({ success: true, code, expiresAt: expiresAt.getTime() });
      } catch (error) {
        console.log("Create room error:", error.message);
        callback?.({ success: false, error: "Failed to create room" });
      }
    });

    socket.on("validate-code", async (data, callback) => {
      try {
        const code = data?.code?.trim();

        if (!/^\d{6}$/.test(code || "")) {
          return callback?.({
            valid: false,
            error: "Please enter a valid 6-digit code.",
          });
        }

        const room = await Room.findOne({ code });

        if (!room || room.expiresAt.getTime() < Date.now()) {
          return callback?.({
            valid: false,
            error: "Transfer code does not exist or has expired.",
          });
        }

        if (room.receiverSocketId && room.receiverSocketId !== socket.id) {
          return callback?.({
            valid: false,
            error: "This transfer is already connected to another receiver.",
          });
        }

        callback?.({
          valid: true,
          fileMeta: room.fileMeta,
          expiresIn: Math.max(
            0,
            Math.floor((room.expiresAt.getTime() - Date.now()) / 1000)
          ),
        });
      } catch (error) {
        console.log("Validate code error:", error.message);
        callback?.({ valid: false, error: "Could not check code." });
      }
    });

    socket.on("join-room", async (data, callback) => {
      try {
        const code = data?.code?.trim();
        const room = await Room.findOne({ code });

        if (!room || room.expiresAt.getTime() < Date.now()) {
          return callback?.({
            success: false,
            error: "Transfer code expired or invalid.",
          });
        }

        room.receiverSocketId = socket.id;
        await room.save();

        socket.join(`room-${code}`);
        socket.to(`room-${code}`).emit("receiver-joined", {
          receiverId: socket.id,
        });

        callback?.({ success: true, code, fileMeta: room.fileMeta });
      } catch (error) {
        console.log("Join room error:", error.message);
        callback?.({ success: false, error: "Failed to join room." });
      }
    });

    // WebRTC signaling messages
    socket.on("offer", (data) => {
      socket.to(`room-${data?.code}`).emit("offer", {
        offer: data?.offer,
        senderId: socket.id,
      });
    });

    socket.on("answer", (data) => {
      socket.to(`room-${data?.code}`).emit("answer", {
        answer: data?.answer,
        receiverId: socket.id,
      });
    });

    socket.on("ice-candidate", (data) => {
      socket.to(`room-${data?.code}`).emit("ice-candidate", {
        candidate: data?.candidate,
        from: socket.id,
      });
    });

    socket.on("cancel-transfer", async (data) => {
      try {
        socket.to(`room-${data?.code}`).emit("peer-cancelled", {
          reason: data?.reason || "Cancelled",
        });
        await Room.deleteOne({ code: data?.code });
      } catch (error) {
        console.log("Cancel room error:", error.message);
      }
    });

    socket.on("transfer-done", async (data) => {
      try {
        await Room.deleteOne({ code: data?.code });
      } catch (error) {
        console.log("Delete room error:", error.message);
      }
    });

    socket.on("disconnect", async () => {
      console.log("Socket disconnected:", socket.id);

      try {
        const room = await Room.findOneAndDelete({
          $or: [
            { senderSocketId: socket.id },
            { receiverSocketId: socket.id },
          ],
        });

        if (room) {
          const role =
            room.senderSocketId === socket.id ? "sender" : "receiver";
          socket.to(`room-${room.code}`).emit("peer-disconnected", { role });
        }
      } catch (error) {
        console.log("Disconnect cleanup error:", error.message);
      }
    });
  });
};

export default registerSignaling;
