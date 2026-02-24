require("dotenv").config();

const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const mongoose = require("mongoose");
const cors = require("cors");
const path = require("path");

// Route Imports
const authRoutes = require("./routes/auth");
const messageRoutes = require("./routes/message");
const uploadRoutes = require("./routes/upload");
const friendRoutes = require("./routes/friend");

const app = express();
const server = http.createServer(app);

/* ----------------------------- SOCKET SETUP ----------------------------- */

const io = new Server(server, {
  cors: {
    origin: process.env.CLIENT_URL || "*",
    methods: ["GET", "POST"]
  }
});

/* ----------------------------- MIDDLEWARE ----------------------------- */

app.use(cors({
  origin: process.env.CLIENT_URL || "*",
  credentials: true
}));

app.use(express.json());

/* ----------------------------- API ROUTES ----------------------------- */

app.use("/api/auth", authRoutes);
app.use("/api/messages", messageRoutes);
app.use("/api/upload", uploadRoutes);
app.use("/api/friends", friendRoutes);

/* ----------------------------- STATIC FILES ----------------------------- */

app.use("/uploads", express.static(path.join(__dirname, "uploads")));

/* ----------------------------- FRONTEND SERVE ----------------------------- */

if (process.env.NODE_ENV === "production") {
  const clientPath = path.join(__dirname, "../client/dist");

  app.use(express.static(clientPath));

  // Catch-all route (FIXED VERSION)
  app.get("(.*)", (req, res) => {
    if (!req.path.startsWith("/api") && !req.path.startsWith("/uploads")) {
      res.sendFile(path.join(clientPath, "index.html"));
    }
  });
}

/* ----------------------------- SOCKET LOGIC ----------------------------- */

let users = [];

io.on("connection", (socket) => {
  console.log("User connected:", socket.id);

  socket.on("join", (userId) => {
    users = users.filter((u) => u.userId !== userId);
    users.push({ userId, socketId: socket.id });

    io.emit("getUsers", users);
    console.log(`User ${userId} joined`);
  });

  socket.on("typing", ({ senderId, receiverId }) => {
    const receiver = users.find((u) => u.userId === receiverId);
    if (receiver) {
      io.to(receiver.socketId).emit("displayTyping", { senderId });
    }
  });

  socket.on("stopTyping", ({ senderId, receiverId }) => {
    const receiver = users.find((u) => u.userId === receiverId);
    if (receiver) {
      io.to(receiver.socketId).emit("hideTyping", { senderId });
    }
  });

  socket.on("reactMessage", ({ messageId, emoji, senderId, receiverId }) => {
    const receiver = users.find((u) => u.userId === receiverId);
    if (receiver) {
      io.to(receiver.socketId).emit("reactionUpdate", {
        messageId,
        emoji,
        senderId
      });
    }
  });

  socket.on("sendMessage", ({ senderId, receiverId, content, fileUrl, fileType }) => {
    const receiver = users.find((u) => u.userId === receiverId);
    if (receiver) {
      io.to(receiver.socketId).emit("getMessage", {
        senderId,
        content,
        fileUrl,
        fileType
      });
    }
  });

  /* ----------------------------- CALLING ----------------------------- */

  socket.on("callUser", ({ userToCall, signalData, from, name }) => {
    const receiver = users.find((u) => u.userId === userToCall);
    if (receiver) {
      io.to(receiver.socketId).emit("callUser", {
        signal: signalData,
        from,
        name
      });
    }
  });

  socket.on("answerCall", (data) => {
    const caller = users.find((u) => u.userId === data.to);
    if (caller) {
      io.to(caller.socketId).emit("callAccepted", data.signal);
    }
  });

  socket.on("callEnded", (to) => {
    const receiver = users.find((u) => u.userId === to);
    if (receiver) {
      io.to(receiver.socketId).emit("callEnded");
    }
  });

  socket.on("disconnect", () => {
    users = users.filter((u) => u.socketId !== socket.id);
    io.emit("getUsers", users);
    console.log("User disconnected");
  });
});

/* ----------------------------- DATABASE ----------------------------- */

mongoose.connect(process.env.MONGO_URI)
  .then(() => console.log("MongoDB Connected"))
  .catch((err) => console.error("MongoDB Error:", err));

/* ----------------------------- SERVER START ----------------------------- */

const PORT = process.env.PORT || 5000;

server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
