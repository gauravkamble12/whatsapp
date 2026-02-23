const API_BASE_URL = window.location.hostname === 'localhost'
    ? 'http://localhost:5000/api'
    : '/api';

const SOCKET_URL = window.location.hostname === 'localhost'
    ? 'http://localhost:5000'
    : window.location.origin;

export { API_BASE_URL, SOCKET_URL };
