const express = require('express');
const router = express.Router();
const User = require('../models/User');
const Message = require('../models/Message');
const authMiddleware = require('../middleware/authMiddleware');

// Send Message (HTTP fallback or recording)
router.post('/', authMiddleware, async (req, res) => {
    try {
        const { receiver, content, fileUrl, fileType } = req.body;
        const senderId = req.user.id;

        // Verify friendship (allow self-messaging)
        const user = await User.findById(senderId);
        const isSelf = receiver.toString() === senderId.toString();
        const isFriend = user.friends.some(f => f.toString() === receiver.toString());

        if (!isSelf && !isFriend) {
            return res.status(403).json({ message: "You can only message friends" });
        }

        const message = await Message.create({
            sender: senderId,
            receiver,
            content,
            fileUrl,
            fileType
        });
        res.status(201).json(message);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// Get messages between two users
router.get('/:userId', authMiddleware, async (req, res) => {
    try {
        const messages = await Message.find({
            $or: [
                { sender: req.user.id, receiver: req.params.userId },
                { sender: req.params.userId, receiver: req.user.id }
            ]
        }).sort({ createdAt: 1 });
        res.json(messages);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// Add reaction
router.post('/:id/react', authMiddleware, async (req, res) => {
    try {
        const { emoji } = req.body;
        const messageId = req.params.id;
        const userId = req.user.id;

        const message = await Message.findById(messageId);
        if (!message) return res.status(404).json({ message: "Message not found" });

        // Remove existing reaction from this user if any
        message.reactions = message.reactions.filter(r => r.user.toString() !== userId);

        if (emoji) {
            message.reactions.push({ user: userId, emoji });
        }

        await message.save();
        res.json(message);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

module.exports = router;
