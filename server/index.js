require('dotenv').config();
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const mongoose = require('mongoose');
const cors = require('cors');

const authRoutes = require('./routes/auth');
const messageRoutes = require('./routes/message');
const uploadRoutes = require('./routes/upload');
const friendRoutes = require('./routes/friend');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
    cors: {
        origin: "*",
        methods: ["GET", "POST"]
    }
});

app.use(cors());
app.use(express.json());

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/messages', messageRoutes);
app.use('/api/upload', uploadRoutes);
app.use('/api/friends', friendRoutes);

// Static Files
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Serve Frontend in Production
if (process.env.NODE_ENV === 'production') {
    app.use(express.static(path.join(__dirname, '../client/dist')));

    app.get('*', (req, res) => {
        if (!req.path.startsWith('/api') && !req.path.startsWith('/uploads')) {
            res.sendFile(path.join(__dirname, '../client/dist/index.html'));
        }
    });
}

// Socket.io logic
let users = [];

io.on('connection', (socket) => {
    console.log('A user connected:', socket.id);

    socket.on('join', (userId) => {
        const user = { userId, socketId: socket.id };
        users = users.filter(u => u.userId !== userId);
        users.push(user);
        io.emit('getUsers', users);
        console.log(`User ${userId} joined with socket ${socket.id}`);
    });

    socket.on('typing', ({ senderId, receiverId }) => {
        const receiver = users.find(u => u.userId === receiverId);
        if (receiver) {
            io.to(receiver.socketId).emit('displayTyping', { senderId });
        }
    });

    socket.on('stopTyping', ({ senderId, receiverId }) => {
        const receiver = users.find(u => u.userId === receiverId);
        if (receiver) {
            io.to(receiver.socketId).emit('hideTyping', { senderId });
        }
    });

    socket.on('reactMessage', ({ messageId, emoji, senderId, receiverId }) => {
        const receiver = users.find(u => u.userId === receiverId);
        if (receiver) {
            io.to(receiver.socketId).emit('reactionUpdate', { messageId, emoji, senderId });
        }
    });

    socket.on('sendMessage', ({ senderId, receiverId, content, fileUrl, fileType }) => {
        const receiver = users.find(u => u.userId === receiverId);
        if (receiver) {
            io.to(receiver.socketId).emit('getMessage', {
                senderId,
                content,
                fileUrl,
                fileType
            });
        }
    });

    // Calling logic
    socket.on("callUser", ({ userToCall, signalData, from, name }) => {
        const receiver = users.find(u => u.userId === userToCall);
        if (receiver) {
            io.to(receiver.socketId).emit("callUser", { signal: signalData, from, name });
        }
    });

    socket.on("answerCall", (data) => {
        const caller = users.find(u => u.userId === data.to);
        if (caller) {
            io.to(caller.socketId).emit("callAccepted", data.signal);
        }
    });

    socket.on("callEnded", (to) => {
        const receiver = users.find(u => u.userId === to);
        if (receiver) {
            io.to(receiver.socketId).emit("callEnded");
        }
    });

    socket.on('disconnect', () => {
        users = users.filter(u => u.socketId !== socket.id);
        io.emit('getUsers', users);
        console.log('User disconnected');
    });
});

// Database Connection
mongoose.connect(process.env.MONGO_URI)
    .then(() => console.log('MongoDB Connected'))
    .catch(err => console.log('MongoDB Connection Error:', err));

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => console.log(`Server running on port ${PORT}`));
