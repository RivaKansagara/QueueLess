import mongoose from 'mongoose';
import { Booking } from '../models/Booking.js';
import { Business } from '../models/Business.js';
import { Service } from '../models/Service.js';
import { formatISTDateTime, getISTDateKey } from '../utils/dateTimeUtils.js';
import { generateQrDataUrl, verifySignedQrToken } from '../utils/qrUtils.js';
import {
  assertCustomerActionAllowed,
  computeQueueMetricsMap,
  serializeBookingForCustomer,
  syncQueueAndNotifyAffected,
} from '../utils/queueEngine.js';
import { createCustomerNotification } from '../utils/notificationService.js';
import { emitToUser } from '../config/socket.js';

/**
 * GET /api/bookings/:id/qr
 * Returns the authenticated customer's own booking QR code payload & PNG data URL.
 */
export const getBookingQrCode = async (req, res, next) => {
  try {
    const clean = String(req.params.id || '').trim();
    const orConditions = [{ bookingRef: clean }, { tokenCode: clean.toUpperCase() }];
    if (mongoose.Types.ObjectId.isValid(clean)) {
      orConditions.unshift({ _id: clean });
    }

    const booking = await Booking.findOne({ $or: orConditions });
    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found.' });
    }

    if (booking.customerId.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: You cannot access another customer’s QR ticket.',
      });
    }

    const qrDataUrl = await generateQrDataUrl(booking.qrToken);

    res.json({
      success: true,
      qr: {
        bookingId: booking._id.toString(),
        bookingRef: booking.bookingRef,
        tokenCode: booking.tokenCode,
        businessName: booking.businessName,
        serviceName: booking.serviceName,
        status: booking.status,
        checkedIn: Boolean(booking.checkedIn),
        checkedInAt: booking.checkedInAt || null,
        checkedInAtIST: booking.checkedInAt ? formatISTDateTime(booking.checkedInAt) : null,
        qrUsed: Boolean(booking.qrUsed),
        qrToken: booking.qrToken,
        qrDataUrl,
      },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/qr/validate
 * Validates a signed QR token one-time, prevents reuse, rejects cancelled/completed/expired bookings,
 * enforces customer ownership isolation, and marks checked-in in MongoDB.
 */
export const validateQrCheckIn = async (req, res, next) => {
  try {
    const rawQr = String(req.body?.qrToken || req.body?.qrCodeData || '').trim();
    const expectedBookingId = req.body?.bookingId ? String(req.body.bookingId).trim() : null;

    if (!rawQr) {
      return res.status(400).json({
        success: false,
        message: 'QR code payload is required for check-in verification.',
      });
    }

    const verification = verifySignedQrToken(rawQr);
    if (!verification.valid) {
      return res.status(400).json({
        success: false,
        message: verification.reason || 'Invalid or tampered QR code.',
      });
    }

    const booking = await Booking.findOne({ qrTokenHash: verification.qrTokenHash });
    if (!booking) {
      return res.status(404).json({
        success: false,
        message: 'QR code does not match any valid booking record.',
      });
    }

    if (
      expectedBookingId &&
      booking._id.toString() !== expectedBookingId &&
      booking.bookingRef !== expectedBookingId &&
      booking.tokenCode !== expectedBookingId.toUpperCase()
    ) {
      return res.status(400).json({
        success: false,
        message: 'QR code does not belong to the specified booking.',
      });
    }

    if (booking.customerId.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: You cannot validate or access another customer’s QR ticket.',
      });
    }

    if (booking.qrUsed || booking.checkedIn) {
      return res.status(409).json({
        success: false,
        message: `QR code for token ${booking.tokenCode} has already been used for check-in.`,
      });
    }

    assertCustomerActionAllowed(booking.status, 'check_in');

    const todayIST = getISTDateKey();
    const now = new Date();

    if (
      (booking.bookingType === 'scheduled' && booking.slotEndAt && now > new Date(booking.slotEndAt)) ||
      booking.dateKey < todayIST
    ) {
      return res.status(400).json({
        success: false,
        message: 'This booking QR code has expired and can no longer be checked in.',
      });
    }

    const nextStatus =
      booking.status === 'Confirmed' && booking.dateKey === todayIST
        ? 'Waiting'
        : booking.status;

    const updated = await Booking.findOneAndUpdate(
      {
        _id: booking._id,
        qrUsed: false,
        checkedIn: false,
      },
      {
        $set: {
          checkedIn: true,
          checkedInAt: now,
          qrUsed: true,
          qrUsedAt: now,
          status: nextStatus,
        },
      },
      { new: true }
    );

    if (!updated) {
      return res.status(409).json({
        success: false,
        message: 'QR code was already redeemed concurrently.',
      });
    }

    const [business, service] = await Promise.all([
      Business.findById(updated.businessId),
      Service.findById(updated.serviceId),
    ]);

    let metrics = null;
    if (business && service) {
      const queueResult = await syncQueueAndNotifyAffected({
        business,
        service,
        bookingType: updated.bookingType,
        dateKey: updated.dateKey,
        notifyPositionChanges: false,
      });
      metrics = queueResult.metricsMap.get(updated._id.toString());
    } else {
      const queueResult = await computeQueueMetricsMap({
        businessId: updated.businessId,
        serviceId: updated.serviceId,
        bookingType: updated.bookingType,
        dateKey: updated.dateKey,
        durationMinutes: updated.durationMinutes,
      });
      metrics = queueResult.metricsMap.get(updated._id.toString());
    }

    const serialized = serializeBookingForCustomer(updated, metrics);

    await createCustomerNotification({
      userId: req.user._id,
      bookingId: updated._id,
      tokenCode: updated.tokenCode,
      type: 'check_in_verified',
      title: 'QR Check-In Verified!',
      message: `Check-in confirmed at ${updated.businessName} (${updated.counterName}) for token ${updated.tokenCode}.`,
    });

    emitToUser(req.user._id, 'booking:updated', serialized);

    res.json({
      success: true,
      message: `Token ${updated.tokenCode} checked in successfully.`,
      booking: serialized,
    });
  } catch (err) {
    next(err);
  }
};
