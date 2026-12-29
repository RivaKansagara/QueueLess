import { Server } from 'socket.io';
import { verifyAuthToken } from '../utils/tokenUtils.js';
import { User } from '../models/User.js';

let ioInstance = null;

export const getQueueRoomName = ({ businessSlug, serviceSlug, dateKey }) =>
  `queue:${businessSlug}:${serviceSlug || 'all'}:${dateKey || 'live'}`;

export const getBusinessRoomName = (businessSlug) => `business:${businessSlug}`;

export const getUserRoomName = (userId) => `user:${userId}`;

/**
 * Initialize Socket.IO on the shared HTTP server with optional JWT authentication
 * so private customer updates stay isolated in `user:<id>` rooms while public queue
 * rooms broadcast only sanitized queue counts and currently-serving tokens.
 */
const normalizeOrigin = (origin) => String(origin || '').trim().replace(/\/+$/, '');

export const initSocketServer = (
  httpServer,
  allowedOrigins = [
    'http://localhost:5174',
    'http://127.0.0.1:5174',
    'http://localhost:5173',
    'http://127.0.0.1:5173',
  ]
) => {
  const normalizedAllowedOrigins = (Array.isArray(allowedOrigins) ? allowedOrigins : [allowedOrigins])
    .map(normalizeOrigin)
    .filter(Boolean);

  ioInstance = new Server(httpServer, {
    cors: {
      origin: (origin, callback) => {
        if (!origin || normalizedAllowedOrigins.includes(normalizeOrigin(origin))) {
          return callback(null, true);
        }
        return callback(null, false);
      },
      methods: ['GET', 'POST', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
      credentials: true,
    },
  });

  ioInstance.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (token) {
        const decoded = verifyAuthToken(token);
        const user = await User.findById(decoded.sub).select('_id role isVerified isActive');
        const isAllowedUser =
          user &&
          user.isActive !== false &&
          (user.role === 'customer' ? user.isVerified : true);
        if (isAllowedUser) {
          socket.data.userId = user._id.toString();
        }
      }
      return next();
    } catch {
      // Allow unauthenticated visitors for public business queue counts only
      return next();
    }
  });

  ioInstance.on('connection', (socket) => {
    if (socket.data.userId) {
      socket.join(getUserRoomName(socket.data.userId));
    }

    socket.on('queue:subscribe', ({ businessSlug, serviceSlug, dateKey } = {}) => {
      if (!businessSlug) return;
      socket.join(getBusinessRoomName(String(businessSlug)));
      if (serviceSlug && dateKey) {
        socket.join(
          getQueueRoomName({
            businessSlug: String(businessSlug),
            serviceSlug: String(serviceSlug),
            dateKey: String(dateKey),
          })
        );
      }
    });

    socket.on('queue:unsubscribe', ({ businessSlug, serviceSlug, dateKey } = {}) => {
      if (!businessSlug) return;
      socket.leave(getBusinessRoomName(String(businessSlug)));
      if (serviceSlug && dateKey) {
        socket.leave(
          getQueueRoomName({
            businessSlug: String(businessSlug),
            serviceSlug: String(serviceSlug),
            dateKey: String(dateKey),
          })
        );
      }
    });
  });

  return ioInstance;
};

export const getIO = () => ioInstance;

export const emitToUser = (userId, event, payload) => {
  if (!ioInstance || !userId) return;
  ioInstance.to(getUserRoomName(userId.toString())).emit(event, payload);
};

export const emitQueueUpdate = ({ businessSlug, serviceSlug, dateKey, summary }) => {
  if (!ioInstance || !businessSlug) return;
  ioInstance.to(getBusinessRoomName(businessSlug)).emit('queue:updated', summary);
  if (serviceSlug && dateKey) {
    ioInstance
      .to(getQueueRoomName({ businessSlug, serviceSlug, dateKey }))
      .emit('queue:updated', summary);
  }
  ioInstance.emit('ticker:updated', summary);
};
