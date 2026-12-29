import { io } from 'socket.io-client';
import { AUTH_TOKEN_STORAGE_KEY } from './apiClient';

const API_BASE_URL =
  (import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api').replace(/\/+$/, '');

const SOCKET_BASE_URL =
  import.meta.env.VITE_SOCKET_URL || API_BASE_URL.replace(/\/api$/, '');

let socketInstance = null;

export const getSocketInstance = () => socketInstance;

export const connectSocket = (tokenOverride = null) => {
  const token = tokenOverride || localStorage.getItem(AUTH_TOKEN_STORAGE_KEY) || undefined;

  if (socketInstance) {
    socketInstance.auth = { token };
    if (!socketInstance.connected) {
      socketInstance.connect();
    }
    return socketInstance;
  }

  socketInstance = io(SOCKET_BASE_URL, {
    auth: { token },
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 10000,
  });

  return socketInstance;
};

export const reconnectSocketWithToken = (token) => {
  if (socketInstance) {
    socketInstance.disconnect();
    socketInstance = null;
  }
  return connectSocket(token);
};

export const disconnectSocket = () => {
  if (socketInstance) {
    socketInstance.disconnect();
    socketInstance = null;
  }
};
