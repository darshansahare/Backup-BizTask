import { io } from 'socket.io-client';
import { API_BASE_URL } from '../config/api';

const SOCKET_SERVER_URL = API_BASE_URL.replace(/\/api\/?$/, '');

let socket = null;
let currentToken = null;
let status = 'disconnected';
const statusListeners = new Set();

function setStatus(nextStatus) {
  status = nextStatus;
  statusListeners.forEach((cb) => {
    try {
      cb(status);
    } catch {
      // ignore listener error
    }
  });
}

export function getSocketStatus() {
  return status;
}

export function onSocketStatusChange(listener) {
  statusListeners.add(listener);
  listener(status);
  return () => {
    statusListeners.delete(listener);
  };
}

export function connectSocket(token, { onReconnect } = {}) {
  if (!token) {
    disconnectSocket();
    return null;
  }

  if (socket && currentToken === token) {
    return socket;
  }

  disconnectSocket();
  currentToken = token;
  setStatus('connecting');

  let hadConnectedOnce = false;

  socket = io(SOCKET_SERVER_URL, {
    auth: { token },
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 1500,
    reconnectionDelayMax: 10000,
  });

  socket.on('connect', () => {
    const isReconnect = hadConnectedOnce;
    hadConnectedOnce = true;
    setStatus('connected');
    if (isReconnect && typeof onReconnect === 'function') {
      onReconnect();
    }
  });

  socket.on('disconnect', () => {
    setStatus('disconnected');
  });

  socket.io.on('reconnect_attempt', () => {
    setStatus('reconnecting');
  });

  socket.on('connect_error', () => {
    setStatus('error');
  });

  return socket;
}

export function disconnectSocket() {
  if (socket) {
    socket.removeAllListeners();
    socket.disconnect();
    socket = null;
  }
  currentToken = null;
  setStatus('disconnected');
}

export function subscribeDomainEvents(handler) {
  if (!socket || typeof handler !== 'function') return () => {};
  socket.on('domain:event', handler);
  return () => {
    socket?.off('domain:event', handler);
  };
}
