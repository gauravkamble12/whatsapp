import { useState, useEffect, useContext, useRef } from 'react';
import axios from 'axios';
import { AuthContext } from '../context/AuthContext';
import { Search, MoreVertical, MessageSquare, Plus, Edit2, UserPlus, Check, X } from 'lucide-react';
import Logo from './Logo';
import AddFriendModal from './AddFriendModal';
import { API_BASE_URL } from '../config';
import './Sidebar.css';

const Sidebar = ({ onlineUsers, setSelectedUser, selectedUser }) => {
    const [friends, setFriends] = useState([]);
    const [requests, setRequests] = useState([]);
    const [activeTab, setActiveTab] = useState('chats'); // 'chats' or 'requests'
    const { token, user: currentUser, login, logout } = useContext(AuthContext);
    const [searchTerm, setSearchTerm] = useState('');
    const [isModalOpen, setIsModalOpen] = useState(false);
    const profileInputRef = useRef();

    const fetchData = async () => {
        try {
            const [friendsRes, requestsRes] = await Promise.all([
                axios.get(`${API_BASE_URL}/friends/list`, {
                    headers: { Authorization: `Bearer ${token}` }
                }),
                axios.get(`${API_BASE_URL}/friends/pending`, {
                    headers: { Authorization: `Bearer ${token}` }
                })
            ]);
            setFriends(friendsRes.data);
            setRequests(requestsRes.data);
        } catch (err) {
            console.error('Failed to fetch sidebar data:', err);
        }
    };

    useEffect(() => {
        fetchData();
    }, [token]);

    const handleRespond = async (requestId, status) => {
        try {
            await axios.put(`${API_BASE_URL}/friends/respond`, { requestId, status }, {
                headers: { Authorization: `Bearer ${token}` }
            });
            fetchData();
        } catch (err) {
            console.error('Failed to respond to request:', err);
        }
    };

    const currentUserObj = { ...currentUser, _id: (currentUser._id || currentUser.id)?.toString() };

    const filteredFriends = [
        currentUserObj,
        ...friends.filter(f => (f._id || f.id)?.toString() !== currentUserObj._id)
    ].filter(user =>
        user.username.toLowerCase().includes(searchTerm.toLowerCase())
    );

    const handleProfileChange = async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const formData = new FormData();
        formData.append('profile', file);
        try {
            const res = await axios.post(`${API_BASE_URL}/upload/profile`, formData, {
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'multipart/form-data'
                }
            });
            login({ ...currentUser, profilePic: res.data.profilePic }, token);
        } catch (err) {
            console.error('Profile update failed:', err);
        }
    };

    return (
        <div className="sidebar">
            <div className="sidebar-header-new">
                <button className="header-action-btn" onClick={() => setActiveTab(activeTab === 'chats' ? 'requests' : 'chats')}>
                    {activeTab === 'chats' ? `Requests (${requests.length})` : 'Back to Chats'}
                </button>
                <div className="header-title-container">
                    <Logo size="small" />
                    <div className="header-title">{activeTab === 'chats' ? 'Chats' : 'Requests'}</div>
                </div>
                <button className="header-action-btn-primary" onClick={() => setIsModalOpen(true)}>
                    <UserPlus size={18} /> Add
                </button>
            </div>

            <div className="sidebar-search">
                <div className="search-container">
                    <Search size={16} className="search-icon" />
                    <input
                        type="text"
                        placeholder="Search"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                    />
                </div>
            </div>

            <div className="chat-list-new">
                {activeTab === 'chats' ? (
                    filteredFriends.length > 0 ? (
                        filteredFriends.map((user) => {
                            const isOnline = onlineUsers.find(u => u.userId === user._id);
                            return (
                                <div
                                    key={user._id}
                                    className={`chat-item-new ${selectedUser?._id === user._id ? 'active' : ''}`}
                                    onClick={() => setSelectedUser(user)}
                                >
                                    <div className="avatar-wrapper">
                                        <img src={user.profilePic} alt={user.username} className="avatar-lg" />
                                        {isOnline && <div className="online-badge-dot" />}
                                    </div>
                                    <div className="chat-item-content">
                                        <div className="chat-item-header">
                                            <h3 className="chat-name">
                                                {(user._id === currentUser.id || user.id === currentUser.id) ? 'Saved Messages' : user.username}
                                            </h3>
                                            <span className="chat-time">3:44 pm</span>
                                        </div>
                                        <div className="chat-item-footer">
                                            <p className="latest-msg">
                                                {user._id === currentUser.id ? 'Message yourself' : "Tap to chat"}
                                            </p>
                                        </div>
                                    </div>
                                </div>
                            );
                        })
                    ) : (
                        <div className="empty-state">No friends yet. Add some!</div>
                    )
                ) : (
                    requests.length > 0 ? (
                        requests.map((req) => (
                            <div key={req._id} className="chat-item-new request-item">
                                <img src={req.sender.profilePic} alt="" className="avatar-lg" />
                                <div className="chat-item-content">
                                    <h3 className="chat-name">{req.sender.username}</h3>
                                    <div className="request-actions">
                                        <button className="accept-req-btn" onClick={() => handleRespond(req._id, 'accepted')}>
                                            <Check size={16} /> Accept
                                        </button>
                                        <button className="decline-req-btn" onClick={() => handleRespond(req._id, 'rejected')}>
                                            <X size={16} />
                                        </button>
                                    </div>
                                </div>
                            </div>
                        ))
                    ) : (
                        <div className="empty-state">No pending requests</div>
                    )
                )}
            </div>

            <div className="sidebar-footer-minimal">
                <div className="profile-tiny clickable" onClick={() => profileInputRef.current.click()}>
                    <img src={currentUser.profilePic} alt="Profile" />
                    <input type="file" ref={profileInputRef} style={{ display: 'none' }} onChange={handleProfileChange} />
                </div>
                <div className="footer-actions">
                    <MoreVertical size={18} className="clickable" onClick={logout} />
                </div>
            </div>

            <AddFriendModal
                isOpen={isModalOpen}
                onClose={() => setIsModalOpen(false)}
                token={token}
                onActionDone={fetchData}
            />
        </div>
    );
};

export default Sidebar;
