import mongoose from 'mongoose';
import { Notification } from '../models/Notification.js';
import { serializeNotification } from '../utils/notificationService.js';

/**
 * GET /api/notifications
 */
export const listNotifications = async (req, res, next) => {
  try {
    const limit = Math.min(50, Math.max(1, Number(req.query.limit || 25)));
    const [docs, unreadCount] = await Promise.all([
      Notification.find({ userId: req.user._id })
        .sort({ createdAt: -1 })
        .limit(limit),
      Notification.countDocuments({ userId: req.user._id, isRead: false }),
    ]);

    res.json({
      success: true,
      notifications: docs.map(serializeNotification),
      unreadCount,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * PATCH /api/notifications/:id/read
 */
export const markNotificationRead = async (req, res, next) => {
  try {
    const id = String(req.params.id || '').trim();
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid notification ID.' });
    }

    const existing = await Notification.findById(id);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Notification not found.' });
    }

    if (existing.userId.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: You can only manage your own notifications.',
      });
    }

    if (!existing.isRead) {
      existing.isRead = true;
      existing.readAt = new Date();
      await existing.save();
    }

    const unreadCount = await Notification.countDocuments({
      userId: req.user._id,
      isRead: false,
    });

    res.json({
      success: true,
      notification: serializeNotification(existing),
      unreadCount,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * PATCH /api/notifications/read-all
 */
export const markAllNotificationsRead = async (req, res, next) => {
  try {
    const now = new Date();
    await Notification.updateMany(
      { userId: req.user._id, isRead: false },
      { $set: { isRead: true, readAt: now } }
    );

    res.json({
      success: true,
      unreadCount: 0,
    });
  } catch (err) {
    next(err);
  }
};
