import React from 'react';
import './Logo.css';

const Logo = ({ size = 'large' }) => (
    <div className={`gk-logo-css ${size}`}>
        <div className="bubble">
            <span className="gk-text">GK</span>
            <div className="tail"></div>
        </div>
        {size === 'large' && (
            <div className="gk-brand">
                <span className="gk-msg">gk</span>
                <span className="wa-msg">WhatsApp</span>
            </div>
        )}
    </div>
);

export default Logo;
