const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const User = require('../models/User');

const generateToken = (userId) => {
    return jwt.sign({ id: userId }, process.env.JWT_SECRET, { expiresIn: '7d' });
};

// Register
router.post('/register', async (req, res) => {
    try {
        const { username, email, password } = req.body;
        const existingUser = await User.findOne({ $or: [{ email }, { username }] });
        if (existingUser) return res.status(400).json({ message: 'User already exists' });

        const user = await User.create({ username, email, password });
        const token = generateToken(user._id);
        res.status(201).json({ user: { id: user._id, _id: user._id, username, email, profilePic: user.profilePic }, token });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// Login
router.post('/login', async (req, res) => {
    try {
        const { email, password } = req.body;
        const user = await User.findOne({ email });
        if (!user || !(await user.comparePassword(password))) {
            return res.status(401).json({ message: 'Invalid credentials' });
        }

        const token = generateToken(user._id);
        res.status(200).json({ user: { id: user._id, _id: user._id, username: user.username, email, profilePic: user.profilePic }, token });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// Get all users (for searching friends)
router.get('/users', async (req, res) => {
    try {
        const users = await User.find({}, 'username profilePic');
        res.json(users);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

module.exports = router;
