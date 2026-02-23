import { useState, useEffect, useContext, useRef } from 'react';
import { AuthContext } from '../context/AuthContext';
import { io } from 'socket.io-client';
import axios from 'axios';
import Peer from 'simple-peer';
import Sidebar from '../components/Sidebar';
import ChatWindow from '../components/ChatWindow';
import MessageInput from '../components/MessageInput';
import Logo from '../components/Logo';
import { API_BASE_URL, SOCKET_URL } from '../config';
import './Chat.css';

const Chat = () => {
    const { user, token } = useContext(AuthContext);
    const [selectedUser, setSelectedUser] = useState(null);
    const [messages, setMessages] = useState([]);
    const [onlineUsers, setOnlineUsers] = useState([]);
    const [isTyping, setIsTyping] = useState(false);

    // Calling states
    const [call, setCall] = useState({ isReceivingCall: false, from: "", name: "", signal: null });
    const [callAccepted, setCallAccepted] = useState(false);
    const [callEnded, setCallEnded] = useState(false);
    const [stream, setStream] = useState(null);

    // Responsiveness state
    const [isMobile, setIsMobile] = useState(window.innerWidth <= 768);
    const [showSidebar, setShowSidebar] = useState(true);

    const socket = useRef();
    const myVideo = useRef();
    const userVideo = useRef();
    const connectionRef = useRef();
    const typingTimeoutRef = useRef(null);

    useEffect(() => {
        const handleResize = () => setIsMobile(window.innerWidth <= 768);
        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, []);

    useEffect(() => {
        socket.current = io(SOCKET_URL);
        const userId = user.id || user._id;
        socket.current.emit('join', userId);

        socket.current.on('getUsers', (users) => {
            setOnlineUsers(users);
        });

        socket.current.on('getMessage', (data) => {
            const currentSelectedId = (selectedUser?._id || selectedUser?.id)?.toString();
            if (currentSelectedId && (currentSelectedId === data.senderId?.toString())) {
                setMessages((prev) => [...prev, {
                    ...data,
                    sender: data.senderId, // for internal consistency
                    createdAt: new Date()
                }]);
            }
        });

        socket.current.on('displayTyping', (data) => {
            const currentSelectedId = (selectedUser?._id || selectedUser?.id)?.toString();
            if (currentSelectedId && currentSelectedId === data.senderId?.toString()) {
                setIsTyping(true);
            }
        });

        socket.current.on('hideTyping', (data) => {
            const currentSelectedId = (selectedUser?._id || selectedUser?.id)?.toString();
            if (currentSelectedId && currentSelectedId === data.senderId?.toString()) {
                setIsTyping(false);
            }
        });

        socket.current.on('reactionUpdate', (data) => {
            setMessages(prev => prev.map(m => m._id === data.messageId ? {
                ...m,
                reactions: [...(m.reactions || []).filter(r => r.user !== data.senderId), { user: data.senderId, emoji: data.emoji }]
            } : m));
        });

        socket.current.on("callUser", ({ from, name, signal }) => {
            setCall({ isReceivingCall: true, from, name, signal });
        });

        socket.current.on("callAccepted", (signal) => {
            setCallAccepted(true);
            if (connectionRef.current) {
                connectionRef.current.signal(signal);
            }
        });

        return () => {
            if (socket.current) socket.current.disconnect();
        };
    }, [user.id, user._id, selectedUser]);

    useEffect(() => {
        if (selectedUser) {
            const fetchMessages = async () => {
                const targetId = selectedUser._id || selectedUser.id;
                try {
                    const res = await axios.get(`${API_BASE_URL}/messages/${targetId}`, {
                        headers: { Authorization: `Bearer ${token}` }
                    });
                    setMessages(res.data);
                } catch (err) {
                    console.error("Failed to fetch messages:", err);
                }
            };
            fetchMessages();
            if (isMobile) setShowSidebar(false);
            setIsTyping(false); // Reset typing status when switching users
        }
    }, [selectedUser, token, isMobile]);

    const handleSendMessage = async (msgObj) => {
        if (!selectedUser) return;
        const receiverId = (selectedUser._id || selectedUser.id)?.toString();
        const currentUserId = (user.id || user._id)?.toString();

        const msgData = { receiver: receiverId, ...msgObj };
        try {
            const res = await axios.post(`${API_BASE_URL}/messages`, msgData, {
                headers: { Authorization: `Bearer ${token}` }
            });
            socket.current.emit('sendMessage', {
                senderId: currentUserId,
                receiverId: receiverId,
                ...msgObj
            });
            setMessages((prev) => [...prev, res.data]);
        } catch (err) {
            console.error("Send message failed:", err);
        }
    };

    const handleStartTyping = () => {
        if (!selectedUser) return;
        socket.current.emit('typing', {
            senderId: user.id || user._id,
            receiverId: selectedUser._id || selectedUser.id
        });

        if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);

        typingTimeoutRef.current = setTimeout(() => {
            handleStopTyping();
        }, 3000);
    };

    const handleStopTyping = () => {
        if (!selectedUser) return;
        socket.current.emit('stopTyping', {
            senderId: user.id || user._id,
            receiverId: selectedUser._id || selectedUser.id
        });
    };

    const handleReact = async (messageId, emoji) => {
        try {
            const res = await axios.post(`${API_BASE_URL}/messages/${messageId}/react`, { emoji }, {
                headers: { Authorization: `Bearer ${token}` }
            });
            setMessages(prev => prev.map(m => m._id === messageId ? res.data : m));
            socket.current.emit('reactMessage', {
                messageId,
                emoji,
                senderId: user.id || user._id,
                receiverId: selectedUser._id || selectedUser.id
            });
        } catch (err) {
            console.error("Reaction failed:", err);
        }
    };

    const handleCallUser = async (type) => {
        try {
            const currentStream = await navigator.mediaDevices.getUserMedia({
                video: type === 'video',
                audio: true
            });
            setStream(currentStream);

            const peer = new Peer({
                initiator: true,
                trickle: false,
                stream: currentStream,
                config: { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] }
            });

            peer.on("signal", (data) => {
                socket.current.emit("callUser", {
                    userToCall: selectedUser._id || selectedUser.id,
                    signalData: data,
                    from: user.id || user._id,
                    name: user.username
                });
            });

            peer.on("stream", (remoteStream) => {
                if (userVideo.current) {
                    userVideo.current.srcObject = remoteStream;
                }
            });

            connectionRef.current = peer;
            setCallEnded(false);

            setTimeout(() => {
                if (myVideo.current) myVideo.current.srcObject = currentStream;
            }, 500);

        } catch (err) {
            console.error("Call initiation failed:", err);
            alert("Could not start call: " + err.message);
        }
    };

    const answerCall = async () => {
        try {
            setCallAccepted(true);
            const currentStream = await navigator.mediaDevices.getUserMedia({
                video: true,
                audio: true
            });
            setStream(currentStream);

            const peer = new Peer({
                initiator: false,
                trickle: false,
                stream: currentStream,
                config: { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] }
            });

            peer.on("signal", (data) => {
                socket.current.emit("answerCall", { signal: data, to: call.from });
            });

            peer.on("stream", (remoteStream) => {
                if (userVideo.current) {
                    userVideo.current.srcObject = remoteStream;
                }
            });

            peer.signal(call.signal);
            connectionRef.current = peer;

            setTimeout(() => {
                if (myVideo.current) myVideo.current.srcObject = currentStream;
            }, 500);

        } catch (err) {
            console.error("Answer call failed:", err);
        }
    };

    const leaveCall = () => {
        setCallEnded(true);
        if (connectionRef.current) connectionRef.current.destroy();
        if (stream) stream.getTracks().forEach(track => track.stop());

        socket.current.emit("callEnded", selectedUser ? (selectedUser._id || selectedUser.id) : call.from);
        setCall({ isReceivingCall: false, from: "", name: "", signal: null });
        setCallAccepted(false);

        setTimeout(() => {
            window.location.reload();
        }, 500);
    };

    return (
        <div className={`premium-container chat-app ${isMobile && selectedUser ? 'mobile-chat-active' : ''}`}>
            <div className={`sidebar-section ${isMobile && selectedUser ? 'mobile-hidden' : ''}`}>
                <Sidebar
                    onlineUsers={onlineUsers}
                    setSelectedUser={setSelectedUser}
                    selectedUser={selectedUser}
                />
            </div>
            <div className={`chat-section ${isMobile && !selectedUser ? 'mobile-hidden' : ''}`}>
                {selectedUser ? (
                    <div className="chat-content fade-in">
                        <ChatWindow
                            selectedUser={selectedUser}
                            messages={messages}
                            currentUser={user}
                            onCallUser={handleCallUser}
                            onBack={() => {
                                setSelectedUser(null);
                            }}
                            isMobile={isMobile}
                            isTyping={isTyping}
                            onlineUsers={onlineUsers}
                            onReact={handleReact}
                        />
                        <MessageInput
                            onSendMessage={handleSendMessage}
                            token={token}
                            onTyping={handleStartTyping}
                            onStopTyping={handleStopTyping}
                        />
                    </div>
                ) : (
                    <div className="welcome-screen">
                        <div className="welcome-content fade-in">
                            <Logo size="large" />
                            <p>Select a chat to start messaging</p>
                        </div>
                    </div>
                )}
            </div>

            {/* Calling UI */}
            {call.isReceivingCall && !callAccepted && (
                <div className="call-notification fade-in">
                    <div className="call-info">
                        <div className="avatar-placeholder">{call.name ? call.name[0] : "?"}</div>
                        <div>
                            <h4>{call.name}</h4>
                            <p>Incoming Call...</p>
                        </div>
                    </div>
                    <div className="call-actions">
                        <button className="accept-btn" onClick={answerCall}>Answer</button>
                        <button className="decline-btn" onClick={leaveCall}>Decline</button>
                    </div>
                </div>
            )}

            {(callAccepted || (call.from === (user.id || user._id) && !callEnded)) && (
                <div className="active-call-overlay fade-in">
                    <div className="active-call-content">
                        <div className="video-container">
                            <video playsInline ref={userVideo} autoPlay className="remote-video" style={{ display: callAccepted ? 'block' : 'none' }} />
                            {stream && (
                                <video playsInline muted ref={myVideo} autoPlay className="local-video" />
                            )}
                            {!callAccepted && <div className="calling-placeholder">Calling {call.name}...</div>}
                        </div>
                        <div className="call-footer">
                            <h2>{call.name}</h2>
                            <p>{callAccepted ? "Call Active" : "Ringing..."}</p>
                            <button className="decline-btn" onClick={leaveCall}>End Call</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Chat;
