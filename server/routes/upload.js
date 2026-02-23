const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const User = require('../models/User');
const authMiddleware = require('../middleware/authMiddleware');

// Ensure upload directories exist
const uploadDirs = ['uploads/profiles', 'uploads/messages'];
uploadDirs.forEach(dir => {
    if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
    }
});

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        if (file.fieldname === 'profile') {
            cb(null, 'uploads/profiles');
        } else {
            cb(null, 'uploads/messages');
        }
    },
    filename: (req, file, cb) => {
        cb(null, Date.now() + path.extname(file.originalname));
    }
});

const upload = multer({ storage });

// Upload Profile Picture
router.post('/profile', authMiddleware, upload.single('profile'), async (req, res) => {
    try {
        const user = await User.findByIdAndUpdate(
            req.user.id,
            { profilePic: `http://localhost:5000/uploads/profiles/${req.file.filename}` },
            { new: true }
        );
        res.json({ profilePic: user.profilePic });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// Upload Message Attachment
router.post('/message', authMiddleware, upload.single('file'), (req, res) => {
    try {
        res.json({
            fileUrl: `http://localhost:5000/uploads/messages/${req.file.filename}`,
            fileType: req.file.mimetype
        });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

module.exports = router;
