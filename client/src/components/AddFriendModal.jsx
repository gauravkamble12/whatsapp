import { useState, useEffect } from 'react';
import axios from 'axios';
import { Search, UserPlus, X, Clock, Check } from 'lucide-react';
import { API_BASE_URL } from '../config';
import './AddFriendModal.css';

const AddFriendModal = ({ isOpen, onClose, token, onActionDone }) => {
    const [users, setUsers] = useState([]);
    const [search, setSearch] = useState('');
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        if (isOpen) {
            fetchUsers();
        }
    }, [isOpen]);

    const fetchUsers = async () => {
        setLoading(true);
        try {
            const res = await axios.get(`${API_BASE_URL}/friends/search`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            console.log("Fetched users:", res.data);
            setUsers(res.data);
            setLoading(false);
        } catch (err) {
            console.error("Failed to fetch users:", err);
            alert("Error fetching users: " + (err.response?.data?.message || err.message));
            setLoading(false);
        }
    };

    const handleSendRequest = async (userId) => {
        try {
            await axios.post(`${API_BASE_URL}/friends/send`, { receiverId: userId }, {
                headers: { Authorization: `Bearer ${token}` }
            });
            fetchUsers(); // Refresh list to show 'Requested' status
            if (onActionDone) onActionDone();
        } catch (err) {
            console.error("Failed to send request:", err);
            alert(err.response?.data?.message || "Failed to send request");
        }
    };

    const filteredUsers = users.filter(user =>
        user?.username?.toLowerCase().includes(search.toLowerCase())
    );

    console.log("Filtered users count:", filteredUsers.length, "for search:", search);

    if (!isOpen) return null;

    return (
        <div className="modal-overlay fade-in">
            <div className="add-friend-modal">
                <div className="modal-header">
                    <h2>Add New Friend</h2>
                    <X className="clickable" onClick={onClose} />
                </div>

                <div className="search-box-modal">
                    <Search size={18} />
                    <input
                        type="text"
                        placeholder="Search users..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                    />
                </div>

                <div className="users-list-modal">
                    {loading ? (
                        <div className="loader-modal">Loading users...</div>
                    ) : filteredUsers.length > 0 ? (
                        filteredUsers.map(user => (
                            <div key={user._id} className="user-item-modal">
                                <img src={user.profilePic} alt="" className="avatar-modal" />
                                <div className="user-info-modal">
                                    <h4>{user.username}</h4>
                                </div>
                                {user.requestStatus === 'pending' ? (
                                    <button className="status-btn pending" disabled>
                                        <Clock size={16} /> {user.isSender ? 'Requested' : 'Check Request Tab'}
                                    </button>
                                ) : (
                                    <button
                                        className="add-btn"
                                        onClick={() => handleSendRequest(user._id)}
                                    >
                                        <UserPlus size={16} /> Add
                                    </button>
                                )}
                            </div>
                        ))
                    ) : (
                        <div className="no-users-container">
                            <p className="no-users">No users found</p>
                            <p className="no-users-hint">
                                {search.toLowerCase().includes('gaurav') ?
                                    "You cannot find yourself in search. Try searching for 'GK' or 'mauli'." :
                                    "Ensure the user is registered and not already your friend."}
                            </p>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default AddFriendModal;
