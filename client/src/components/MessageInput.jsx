import { useState, useRef } from 'react';
import { Smile, Paperclip, Send, Mic, Image as ImageIcon, FileText } from 'lucide-react';
import EmojiPicker from 'emoji-picker-react';
import axios from 'axios';
import { API_BASE_URL } from '../config';
import './MessageInput.css';

const MessageInput = ({ onSendMessage, token, onTyping, onStopTyping }) => {
    const [text, setText] = useState('');
    const [showEmojiPicker, setShowEmojiPicker] = useState(false);
    const [showAttachMenu, setShowAttachMenu] = useState(false);
    const fileInputRef = useRef();

    const handleSend = () => {
        if (text.trim()) {
            onSendMessage({ content: text });
            setText('');
            setShowEmojiPicker(false);
        }
    };

    const handleFileChange = async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        const formData = new FormData();
        formData.append('file', file);

        try {
            const res = await axios.post(`${API_BASE_URL}/upload/message`, formData, {
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'multipart/form-data'
                }
            });

            onSendMessage({
                content: file.name,
                fileUrl: res.data.fileUrl,
                fileType: res.data.fileType
            });
            setShowAttachMenu(false);
        } catch (err) {
            console.error('File upload failed:', err);
        }
    };

    const handleTyping = (e) => {
        setText(e.target.value);
        if (onTyping) onTyping();
    };

    return (
        <div className="message-input-container-new">
            <div className="input-actions-new">
                <Smile
                    size={24}
                    className="action-icon-new clickable"
                    onClick={() => setShowEmojiPicker(!showEmojiPicker)}
                />

                <div className="attach-wrapper-new">
                    <Paperclip
                        size={24}
                        className="action-icon-new clickable"
                        onClick={() => setShowAttachMenu(!showAttachMenu)}
                    />
                    {showAttachMenu && (
                        <div className="attach-menu-new fade-in">
                            <div className="menu-item-new clickable" onClick={() => fileInputRef.current.click()}>
                                <ImageIcon size={20} color="#40a7e3" />
                                <span>Photo or Video</span>
                            </div>
                            <div className="menu-item-new clickable" onClick={() => fileInputRef.current.click()}>
                                <FileText size={20} color="#4cd964" />
                                <span>File</span>
                            </div>
                        </div>
                    )}
                </div>
            </div>

            <div className="input-field-wrapper-new">
                <input
                    type="text"
                    placeholder="Message"
                    value={text}
                    onChange={handleTyping}
                    onKeyPress={(e) => e.key === 'Enter' && handleSend()}
                    onBlur={() => onStopTyping && onStopTyping()}
                />
            </div>

            <div className="send-action-new">
                {text.trim() ? (
                    <div className="send-btn-new clickable" onClick={handleSend}>
                        <Send size={20} color="white" />
                    </div>
                ) : (
                    <Mic size={24} className="action-icon-new clickable" />
                )}
            </div>

            {showEmojiPicker && (
                <div className="emoji-picker-container-new">
                    <EmojiPicker onEmojiClick={(emoji) => setText(prev => prev + emoji.emoji)} />
                </div>
            )}

            <input
                type="file"
                ref={fileInputRef}
                style={{ display: 'none' }}
                onChange={handleFileChange}
            />
        </div>
    );
};

export default MessageInput;
