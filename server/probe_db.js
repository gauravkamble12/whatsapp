const mongoose = require('mongoose');
require('dotenv').config();

const User = mongoose.model('User', new mongoose.Schema({
    username: String,
    friends: Array
}));

const checkUsers = async () => {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        console.log('Connected to DB');
        const fs = require('fs');
        const users = await User.find({});
        const results = JSON.stringify(users.map(u => ({
            id: u._id,
            username: u.username,
            friendsCount: u.friends?.length || 0
        })), null, 2);
        fs.writeFileSync('probe_results.json', results);
        console.log('Results written to probe_results.json');
        await mongoose.disconnect();
    } catch (err) {
        console.error('Error:', err);
    }
};

checkUsers();
