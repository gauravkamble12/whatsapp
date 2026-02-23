const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const User = require('../models/User');
const FriendRequest = require('../models/FriendRequest');
const authMiddleware = require('../middleware/authMiddleware');

// Send Friend Request
router.post('/send', authMiddleware, async (req, res) => {
    try {
        const { receiverId } = req.body;
        const senderId = req.user.id;
        console.log(`Send request: ${senderId} -> ${receiverId}`);

        if (senderId === receiverId) return res.status(400).json({ message: "Cannot add yourself" });

        const existingRequest = await FriendRequest.findOne({
            $or: [
                { sender: senderId, receiver: receiverId },
                { sender: receiverId, receiver: senderId }
            ]
        });

        if (existingRequest) {
            if (existingRequest.status === 'pending') {
                return res.status(400).json({ message: "Request already pending" });
            } else if (existingRequest.status === 'accepted') {
                return res.status(400).json({ message: "Already friends" });
            }
        }

        // Check if rejected, maybe allow re-send or just update status
        if (existingRequest && existingRequest.status === 'rejected') {
            existingRequest.status = 'pending';
            existingRequest.sender = senderId;
            existingRequest.receiver = receiverId;
            await existingRequest.save();
            return res.status(200).json(existingRequest);
        }

        const newRequest = await FriendRequest.create({ sender: senderId, receiver: receiverId });
        res.status(201).json(newRequest);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// Get Pending Requests
router.get('/pending', authMiddleware, async (req, res) => {
    try {
        const requests = await FriendRequest.find({ receiver: req.user.id, status: 'pending' })
            .populate('sender', 'username profilePic');
        res.json(requests);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// Respond to Request
router.put('/respond', authMiddleware, async (req, res) => {
    try {
        const { requestId, status } = req.body; // status: 'accepted' or 'rejected'
        const request = await FriendRequest.findById(requestId);

        if (!request || request.receiver.toString() !== req.user.id) {
            return res.status(404).json({ message: "Request not found" });
        }

        request.status = status;
        await request.save();

        if (status === 'accepted') {
            await User.findByIdAndUpdate(request.sender, { $addToSet: { friends: request.receiver } });
            await User.findByIdAndUpdate(request.receiver, { $addToSet: { friends: request.sender } });
        }

        res.json({ message: `Request ${status}` });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// Get Friends List
router.get('/list', authMiddleware, async (req, res) => {
    try {
        const user = await User.findById(req.user.id).populate('friends', 'username profilePic email');
        res.json(user.friends);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// Search potential friends (excluding current friends and pending requests)
router.get('/search', authMiddleware, async (req, res) => {
    try {
        const userIdRaw = req.user.id;
        console.log('Search triggered by user ID:', userIdRaw);

        const userId = new mongoose.Types.ObjectId(userIdRaw);

        // 1. Fetch ALL users except the current one
        const allOtherUsers = await User.find({
            _id: { $ne: userId }
        }, 'username profilePic');

        console.log(`Search Debug: Found ${allOtherUsers.length} other users:`, allOtherUsers.map(u => u.username));

        // 2. Fetch all requests involving the current user
        const requests = await FriendRequest.find({
            $or: [
                { sender: userId },
                { receiver: userId }
            ]
        });

        console.log(`Search Debug: Found ${requests.length} relevant requests`);

        // 3. Map statuses and filter out existing friends
        const usersWithStatus = allOtherUsers.map(u => {
            const targetIdStr = u._id.toString();
            const relevantReq = requests.find(r =>
                r.sender.toString() === targetIdStr ||
                r.receiver.toString() === targetIdStr
            );

            return {
                _id: targetIdStr,
                username: u.username,
                profilePic: u.profilePic,
                requestStatus: relevantReq ? relevantReq.status : 'none',
                isSender: relevantReq ? relevantReq.sender.toString() === userId : false
            };
        });

        // Only return users who aren't already accepted friends
        const finalResults = usersWithStatus.filter(u => u.requestStatus !== 'accepted');

        console.log(`Search by ${userId}: Returning ${finalResults.length} users`);
        res.json(finalResults);
    } catch (error) {
        console.error('Search error:', error);
        res.status(500).json({ message: error.message });
    }
});

module.exports = router;
