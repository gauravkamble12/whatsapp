import { useRef, useEffect } from 'react';
import { MoreVertical, Search, Phone, Video, Download, ChevronLeft, CheckCheck, Smile } from 'lucide-react';
import './ChatWindow.css';

const ChatWindow = ({ selectedUser, messages, currentUser, onCallUser, onBack, isMobile, isTyping, onlineUsers, onReact }) => {
    const scrollRef = useRef();

    useEffect(() => {
        scrollRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages]);

    const isOnline = onlineUsers?.some(u => u.userId?.toString() === (selectedUser._id || selectedUser.id)?.toString());

    const handleDownload = async (url, filename) => {
        try {
            const response = await fetch(url);
            const blob = await response.blob();
            const blobUrl = window.URL.createObjectURL(blob);

            const link = document.createElement('a');
            link.href = blobUrl;
            link.download = filename || 'download';
            document.body.appendChild(link);
            link.click();

            // Cleanup
            document.body.removeChild(link);
            window.URL.revokeObjectURL(blobUrl);
        } catch (error) {
            console.error("Download failed:", error);
            // Fallback for cross-origin or other errors
            window.open(url, '_blank');
        }
    };

    return (
        <div className="chat-window-new">
            <div className="chat-header-new">
                <div className="user-info-new">
                    {isMobile && <ChevronLeft className="back-btn-new clickable" onClick={onBack} size={28} />}
                    <img src={selectedUser.profilePic} alt="" className="avatar-header" />
                    <div className="user-details-new">
                        <h3>{selectedUser.username}</h3>
                        {isTyping ? (
                            <p className="typing-status">typing...</p>
                        ) : (
                            <p className={`status-text ${isOnline ? 'online' : 'offline'}`}>
                                {isOnline ? 'online' : 'last seen recently'}
                            </p>
                        )}
                    </div>
                </div>
                <div className="header-icons-new">
                    <Video size={20} className="clickable" onClick={() => onCallUser('video')} />
                    <Phone size={20} className="clickable" onClick={() => onCallUser('voice')} />
                    <MoreVertical size={20} className="clickable" />
                </div>
            </div>

            <div className="message-list-new">
                <div className="date-badge">Tuesday, 15</div>

                {messages.map((m, i) => (
                    <div
                        key={i}
                        className={`message-wrapper-new ${(m.sender?.toString() === (currentUser._id || currentUser.id)?.toString()) ? 'sent' : 'received'}`}
                        ref={i === messages.length - 1 ? scrollRef : null}
                    >
                        <div className="message-bubble-new">
                            {m.fileUrl ? (
                                <div className="file-message-new">
                                    {m.fileType?.startsWith('image/') ? (
                                        <div className="image-container-new">
                                            <img src={m.fileUrl} alt="attachment" className="chat-image-new" />
                                            <div className="image-overlay-new">
                                                <Download size={20} className="download-icon-new" onClick={() => handleDownload(m.fileUrl, m.content)} />
                                            </div>
                                        </div>
                                    ) : (
                                        <div className="document-box-new">
                                            <div className="doc-info-new">
                                                <div className="doc-icon-new">📄</div>
                                                <div className="doc-details-new">
                                                    <span className="doc-name-new">{m.content || 'Document'}</span>
                                                </div>
                                            </div>
                                            <Download size={20} className="download-icon-new clickable" onClick={() => handleDownload(m.fileUrl, m.content)} />
                                        </div>
                                    )}
                                </div>
                            ) : (
                                <p className="message-content-new">{m.content}</p>
                            )}
                            <div className="message-meta-new">
                                <span>11:59 am</span>
                                {m.sender?.toString() === (currentUser._id || currentUser.id)?.toString() && <CheckCheck size={14} className="seen-status seen" />}
                            </div>

                            {/* Reactions display */}
                            {m.reactions?.length > 0 && (
                                <div className="reactions-container-new">
                                    {Array.from(new Set(m.reactions.map(r => r.emoji))).map(emoji => (
                                        <span key={emoji} className="reaction-badge-new">{emoji}</span>
                                    ))}
                                </div>
                            )}

                            {/* Reaction button */}
                            <div className="reaction-action-new">
                                <Smile
                                    size={16}
                                    className="clickable"
                                    onClick={() => onReact(m._id, '❤️')} // Simple one-click reaction for demo
                                />
                            </div>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
};

export default ChatWindow;
