import mongoose from 'mongoose';
import { Business } from '../models/Business.js';
import { Service } from '../models/Service.js';
import { Booking, ACTIVE_BOOKING_STATUSES } from '../models/Booking.js';
import { formatINR } from '../utils/dateTimeUtils.js';
import {
  assertCustomerActionAllowed,
  computeQueueMetricsMap,
  serializeBookingForCustomer,
  syncQueueAndNotifyAffected,
} from '../utils/queueEngine.js';
import {
  finalizeConfirmedBooking,
  validateAndResolveBookingContext,
  verifyBookingAvailability,
  withBookingLocks,
} from '../utils/bookingService.js';
import { createCustomerNotification } from '../utils/notificationService.js';
import { emitToUser } from '../config/socket.js';

const findCustomerBookingByAnyId = async (identifier, customerId) => {
  const clean = String(identifier || '').trim();
  if (!clean) return null;

  const orConditions = [{ bookingRef: clean }, { tokenCode: clean.toUpperCase() }];
  if (mongoose.Types.ObjectId.isValid(clean)) {
    orConditions.unshift({ _id: clean });
  }

  const booking = await Booking.findOne({ $or: orConditions });
  if (!booking) return null;

  if (booking.customerId.toString() !== customerId.toString()) {
    const err = new Error('Forbidden: You can only access or manage your own bookings.');
    err.statusCode = 403;
    throw err;
  }

  return booking;
};

/**
 * POST /api/bookings
 * Direct booking endpoint for FREE services. Rejects unpaid bookings for paid services (402).
 */
export const createBooking = async (req, res, next) => {
  try {
    const context = await validateAndResolveBookingContext({
      reqUser: req.user,
      body: req.body,
    });

    if (context.errorStatus) {
      return res.status(context.errorStatus).json(context.body);
    }

    const {
      business,
      service,
      bookingType,
      counterIdInput,
      dateKey,
      slotId,
      customerName,
      customerPhone,
      customerEmail,
      notes,
      isPaidService,
    } = context;

    if (isPaidService) {
      return res.status(402).json({
        success: false,
        code: 'PAYMENT_REQUIRED',
        message: `Online payment of ${formatINR(service.feeAmount, service.feeType)} is required via Razorpay before confirming this booking.`,
      });
    }

    const outcome = await withBookingLocks(
      {
        customerId: req.user._id,
        serviceId: service._id,
        bookingType,
      },
      async () => {
        const availability = await verifyBookingAvailability({
          customerId: req.user._id,
          business,
          service,
          bookingType,
          dateKey,
          slotId,
        });

        if (availability.errorStatus) {
          return availability;
        }

        return finalizeConfirmedBooking({
          customerId: req.user._id,
          business,
          service,
          counterIdInput,
          bookingType,
          dateKey,
          slotId,
          slotLabel: availability.slotLabel,
          slotStartAt: availability.slotStartAt,
          slotEndAt: availability.slotEndAt,
          customerName,
          customerPhone,
          customerEmail,
          notes,
        });
      }
    );

    if (outcome.errorStatus) {
      return res.status(outcome.errorStatus).json(outcome.body);
    }

    const serialized = outcome.created;

    return res.status(201).json({
      success: true,
      message: `Token ${serialized.tokenCode} confirmed for ${business.name}.`,
      booking: serialized,
    });
  } catch (err) {
    return next(err);
  }
};

/**
 * GET /api/bookings/my
 */
export const getMyBookings = async (req, res, next) => {
  try {
    const bookings = await Booking.find({ customerId: req.user._id }).sort({ createdAt: -1 });

    // Cache queue metric maps per unique active (businessId, serviceId, bookingType, dateKey)
    const queueCache = new Map();
    const enriched = [];

    for (const b of bookings) {
      let metrics = null;
      if (ACTIVE_BOOKING_STATUSES.includes(b.status)) {
        const key = `${b.businessId}:${b.serviceId}:${b.bookingType}:${b.dateKey}`;
        if (!queueCache.has(key)) {
          const result = await computeQueueMetricsMap({
            businessId: b.businessId,
            serviceId: b.serviceId,
            bookingType: b.bookingType,
            dateKey: b.dateKey,
            durationMinutes: b.durationMinutes,
          });
          queueCache.set(key, result);
        }
        metrics = queueCache.get(key).metricsMap.get(b._id.toString());
      }
      enriched.push(serializeBookingForCustomer(b, metrics));
    }

    const active = enriched.filter((b) => ACTIVE_BOOKING_STATUSES.includes(b.status));
    const upcomingScheduled = enriched.filter(
      (b) => b.bookingType === 'scheduled' && ACTIVE_BOOKING_STATUSES.includes(b.status)
    );
    const completed = enriched.filter((b) => b.status === 'Completed');
    const cancelled = enriched.filter((b) => b.status === 'Cancelled' || b.status === 'No Show');

    res.json({
      success: true,
      bookings: enriched,
      summary: {
        total: enriched.length,
        activeCount: active.length,
        upcomingScheduledCount: upcomingScheduled.length,
        completedCount: completed.length,
        cancelledCount: cancelled.length,
      },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/bookings/:id
 */
export const getBookingById = async (req, res, next) => {
  try {
    const booking = await findCustomerBookingByAnyId(req.params.id, req.user._id);
    if (!booking) {
      return res.status(404).json({
        success: false,
        message: 'Booking not found.',
      });
    }

    let metrics = null;
    if (ACTIVE_BOOKING_STATUSES.includes(booking.status)) {
      const result = await computeQueueMetricsMap({
        businessId: booking.businessId,
        serviceId: booking.serviceId,
        bookingType: booking.bookingType,
        dateKey: booking.dateKey,
        durationMinutes: booking.durationMinutes,
      });
      metrics = result.metricsMap.get(booking._id.toString());
    }

    res.json({
      success: true,
      booking: serializeBookingForCustomer(booking, metrics),
    });
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/bookings/:id/cancel
 */
export const cancelBooking = async (req, res, next) => {
  try {
    const booking = await findCustomerBookingByAnyId(req.params.id, req.user._id);
    if (!booking) {
      return res.status(404).json({
        success: false,
        message: 'Booking not found.',
      });
    }

    const nextStatus = assertCustomerActionAllowed(booking.status, 'cancel');

    booking.status = nextStatus;
    booking.cancelledAt = new Date();
    booking.cancellationReason = String(req.body?.reason || 'Cancelled by customer').trim().slice(0, 200);
    await booking.save();

    const [business, service] = await Promise.all([
      Business.findById(booking.businessId),
      Service.findById(booking.serviceId),
    ]);

    if (business && service) {
      await syncQueueAndNotifyAffected({
        business,
        service,
        bookingType: booking.bookingType,
        dateKey: booking.dateKey,
        notifyPositionChanges: true,
        excludeCustomerId: req.user._id,
      });
    }

    const serialized = serializeBookingForCustomer(booking);
    await createCustomerNotification({
      userId: req.user._id,
      bookingId: booking._id,
      tokenCode: booking.tokenCode,
      type: 'booking_cancelled',
      title: 'Booking Cancelled',
      message: `Your token ${booking.tokenCode} at ${booking.businessName} has been cancelled.`,
    });

    emitToUser(req.user._id, 'booking:cancelled', serialized);

    res.json({
      success: true,
      message: `Token ${booking.tokenCode} cancelled successfully.`,
      booking: serialized,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/bookings/:id/postpone
 * Moves an active walk-in booking back in queue safely (cannot set Serving/Completed).
 */
export const postponeBooking = async (req, res, next) => {
  try {
    const booking = await findCustomerBookingByAnyId(req.params.id, req.user._id);
    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found.' });
    }

    if (booking.bookingType !== 'walk_in') {
      return res.status(400).json({
        success: false,
        message: 'Only live walk-in tokens can be postponed in queue.',
      });
    }

    assertCustomerActionAllowed(booking.status, 'postpone');

    const minutes = Math.min(30, Math.max(5, Number(req.body?.minutes || 10)));
    const waitingDocs = await Booking.find({
      businessId: booking.businessId,
      serviceId: booking.serviceId,
      bookingType: 'walk_in',
      dateKey: booking.dateKey,
      status: { $in: ['Confirmed', 'Waiting', 'Near Turn'] },
    }).sort({ queueOrder: 1, createdAt: 1 });

    const maxOrder = waitingDocs.reduce((acc, d) => Math.max(acc, d.queueOrder || 0), 0);
    if (waitingDocs.length > 1 && booking.queueOrder < maxOrder) {
      booking.queueOrder = maxOrder + 1;
      if (booking.status === 'Near Turn') {
        booking.status = 'Waiting';
      }
    } else {
      booking.postponedMinutes = Math.min(60, (booking.postponedMinutes || 0) + minutes);
    }

    await booking.save();

    const [business, service] = await Promise.all([
      Business.findById(booking.businessId),
      Service.findById(booking.serviceId),
    ]);

    let updatedMetrics = null;
    if (business && service) {
      const result = await syncQueueAndNotifyAffected({
        business,
        service,
        bookingType: booking.bookingType,
        dateKey: booking.dateKey,
        notifyPositionChanges: true,
        excludeCustomerId: req.user._id,
      });
      updatedMetrics = result.metricsMap.get(booking._id.toString());
    }

    const freshDoc = await Booking.findById(booking._id);
    const serialized = serializeBookingForCustomer(freshDoc, updatedMetrics);

    await createCustomerNotification({
      userId: req.user._id,
      bookingId: booking._id,
      tokenCode: booking.tokenCode,
      type: 'queue_position_changed',
      title: 'Token Postponed',
      message: `Token ${booking.tokenCode} has been held back safely. Position #${serialized.positionInQueue} (~${serialized.estimatedWaitMin} mins).`,
    });

    res.json({
      success: true,
      message: `Token ${booking.tokenCode} postponed. Updated wait: ~${serialized.estimatedWaitMin} mins.`,
      booking: serialized,
    });
  } catch (err) {
    next(err);
  }
};
