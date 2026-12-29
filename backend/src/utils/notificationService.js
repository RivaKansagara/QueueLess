import { Notification } from '../models/Notification.js';
import { emitToUser } from '../config/socket.js';
import { formatISTDateTime } from './dateTimeUtils.js';

export const serializeNotification = (doc) => ({
  id: doc._id.toString(),
  bookingId: doc.bookingId ? doc.bookingId.toString() : null,
  tokenCode: doc.tokenCode || '',
  type: doc.type,
  title: doc.title,
  message: doc.message,
  isRead: Boolean(doc.isRead),
  readAt: doc.readAt || null,
  createdAt: doc.createdAt,
  createdAtIST: formatISTDateTime(doc.createdAt),
});

export const createCustomerNotification = async ({
  userId,
  bookingId = null,
  tokenCode = '',
  type,
  title,
  message,
}) => {
  if (!userId) return null;

  const doc = await Notification.create({
    userId,
    bookingId,
    tokenCode,
    type,
    title,
    message,
  });

  const payload = serializeNotification(doc);
  emitToUser(userId, 'notification:new', payload);
  return payload;
};
