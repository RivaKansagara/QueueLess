import mongoose from 'mongoose';
import { Booking, ACTIVE_BOOKING_STATUSES } from '../models/Booking.js';
import { QueueCounter } from '../models/QueueCounter.js';
import { emitQueueUpdate, emitToUser } from '../config/socket.js';
import { createCustomerNotification } from './notificationService.js';
import {
  formatINR,
  formatISTDate,
  formatISTDateTime,
  formatISTTime,
  formatMinutesToISTLabel,
  getISTClockParts,
  getISTDateKey,
  getISTDateKeyOffset,
  isValidDateKey,
} from './dateTimeUtils.js';

export const CUSTOMER_TERMINAL_STATUSES = new Set(['Completed', 'Cancelled', 'No Show']);

/**
 * Validate allowed customer-triggered status transitions.
 * Customers may NEVER promote a booking to Serving, Completed, or No Show.
 */
export const assertCustomerActionAllowed = (currentStatus, action) => {
  if (action === 'cancel') {
    if (!['Confirmed', 'Waiting', 'Near Turn'].includes(currentStatus)) {
      const err = new Error(
        `Cannot cancel a booking that is already "${currentStatus}".`
      );
      err.statusCode = 400;
      throw err;
    }
    return 'Cancelled';
  }

  if (action === 'postpone') {
    if (!['Confirmed', 'Waiting', 'Near Turn'].includes(currentStatus)) {
      const err = new Error(
        `Only waiting or confirmed bookings can be postponed (current: "${currentStatus}").`
      );
      err.statusCode = 400;
      throw err;
    }
    return currentStatus;
  }

  if (action === 'check_in') {
    if (CUSTOMER_TERMINAL_STATUSES.has(currentStatus)) {
      const err = new Error(
        `Check-in is not allowed for a "${currentStatus}" booking.`
      );
      err.statusCode = 400;
      throw err;
    }
    return currentStatus === 'Confirmed' ? 'Waiting' : currentStatus;
  }

  const err = new Error('Action not permitted for customer role.');
  err.statusCode = 403;
  throw err;
};

/**
 * Atomic sequence allocation per business + service + bookingType + IST date.
 */
export const allocateUniqueTokenCode = async ({
  business,
  service,
  bookingType,
  dateKey,
}) => {
  const prefix = business.tokenPrefix || 'QL-TOK';
  const counterKey = `${business._id.toString()}:${service._id.toString()}:${bookingType}:${dateKey}`;
  const baseSeq = bookingType === 'scheduled' ? 500 : 100;

  const counterDoc = await QueueCounter.findOneAndUpdate(
    { counterKey },
    [
      {
        $set: {
          counterKey,
          seq: { $add: [{ $ifNull: ['$seq', baseSeq] }, 1] },
        },
      },
    ],
    { upsert: true, new: true }
  );

  const typeMarker = bookingType === 'scheduled' ? 'S' : '';
  return {
    tokenCode: `${prefix}-${typeMarker}${counterDoc.seq}`,
    sequenceNumber: counterDoc.seq,
  };
};

/**
 * Build valid bookable slots for a given business, service, and IST dateKey.
 */
export const computeScheduledSlots = async ({ business, service, dateKey }) => {
  const todayIST = getISTDateKey();
  const maxDateIST = getISTDateKeyOffset(14);

  if (!isValidDateKey(dateKey)) {
    const err = new Error('Invalid date format. Expected YYYY-MM-DD in IST.');
    err.statusCode = 400;
    throw err;
  }

  if (dateKey < todayIST) {
    const err = new Error('Cannot book or view slots for past dates.');
    err.statusCode = 400;
    throw err;
  }

  if (dateKey > maxDateIST) {
    const err = new Error('Scheduled bookings are open up to 14 days in advance.');
    err.statusCode = 400;
    throw err;
  }

  const slotDur = Number(service.slotDurationMinutes || 30);
  const slotCapacity = Number(service.slotCapacity || 4);
  const openMin = Number(business.openMinutes || 540);
  const closeMin = Number(business.closeMinutes || 1080);

  const existingBookings = await Booking.aggregate([
    {
      $match: {
        businessId: new mongoose.Types.ObjectId(business._id),
        serviceId: new mongoose.Types.ObjectId(service._id),
        bookingType: 'scheduled',
        dateKey,
        status: { $in: ACTIVE_BOOKING_STATUSES },
      },
    },
    {
      $group: {
        _id: '$slotId',
        bookedCount: { $sum: 1 },
      },
    },
  ]);

  const countMap = new Map(existingBookings.map((b) => [b._id, b.bookedCount]));
  const istNow = getISTClockParts();
  const isToday = dateKey === todayIST;

  const slots = [];
  for (let start = openMin; start + slotDur <= closeMin; start += slotDur) {
    const end = start + slotDur;
    const hStart = String(Math.floor(start / 60)).padStart(2, '0');
    const mStart = String(start % 60).padStart(2, '0');
    const hEnd = String(Math.floor(end / 60)).padStart(2, '0');
    const mEnd = String(end % 60).padStart(2, '0');
    const slotId = `${hStart}:${mStart}-${hEnd}:${mEnd}`;

    const bookedCount = countMap.get(slotId) || 0;
    const remainingCapacity = Math.max(0, slotCapacity - bookedCount);
    const isPast = isToday && start <= istNow.totalMinutes + 10;

    slots.push({
      slotId,
      label: `${formatMinutesToISTLabel(start)} – ${formatMinutesToISTLabel(end)} IST`,
      startMinutes: start,
      endMinutes: end,
      capacity: slotCapacity,
      bookedCount,
      remainingCapacity,
      isPast,
      available: !isPast && remainingCapacity > 0,
    });
  }

  return slots;
};

/**
 * Serialize Booking document with dynamic live queue metrics, INR formatting, and IST labels.
 */
export const serializeBookingForCustomer = (booking, queueMetrics = null) => {
  const peopleAhead =
    queueMetrics?.peopleAhead !== undefined
      ? queueMetrics.peopleAhead
      : booking.status === 'Serving'
      ? 0
      : CUSTOMER_TERMINAL_STATUSES.has(booking.status)
      ? 0
      : 0;

  const positionInQueue =
    queueMetrics?.positionInQueue !== undefined
      ? queueMetrics.positionInQueue
      : booking.status === 'Serving'
      ? 1
      : CUSTOMER_TERMINAL_STATUSES.has(booking.status)
      ? 0
      : 1;

  const estimatedWaitMin =
    queueMetrics?.estimatedWaitMin !== undefined
      ? queueMetrics.estimatedWaitMin
      : booking.status === 'Serving' || CUSTOMER_TERMINAL_STATUSES.has(booking.status)
      ? 0
      : Math.max(2, booking.durationMinutes || 12);

  return {
    id: booking._id.toString(),
    bookingId: booking._id.toString(),
    bookingRef: booking.bookingRef,
    tokenCode: booking.tokenCode,
    businessId: booking.businessSlug,
    businessMongoId: booking.businessId.toString(),
    businessName: booking.businessName,
    category: booking.businessCategory,
    categoryLabel: booking.businessCategoryLabel,
    serviceId: booking.serviceSlug,
    serviceMongoId: booking.serviceId.toString(),
    serviceName: booking.serviceName,
    durationMinutes: booking.durationMinutes,
    feeAmount: booking.feeAmount,
    feeType: booking.feeType,
    feeFormatted: formatINR(booking.feeAmount, booking.feeType),
    isPaidService: Number(booking.feeAmount || 0) > 0 && booking.feeType !== 'free',
    paymentStatus: booking.paymentStatus || 'not_required',
    paymentId: booking.paymentId ? booking.paymentId.toString() : null,
    razorpayOrderId: booking.razorpayOrderId || null,
    razorpayPaymentId: booking.razorpayPaymentId || null,
    amountPaid: Number(booking.amountPaid || 0),
    amountPaidFormatted:
      Number(booking.amountPaid || 0) > 0 ? formatINR(booking.amountPaid, 'fixed') : 'Free',
    paidAt: booking.paidAt || null,
    paidAtIST: booking.paidAt ? formatISTDateTime(booking.paidAt) : null,
    bookingType: booking.bookingType,
    dateKey: booking.dateKey,
    slotId: booking.slotId,
    slotTime: booking.slotLabel,
    slotStartAt: booking.slotStartAt,
    slotEndAt: booking.slotEndAt,
    counterId: booking.counterId,
    counterNumber: booking.counterName,
    staffName: booking.staffName,
    customerName: booking.customerName,
    customerPhone: booking.customerPhone,
    customerEmail: booking.customerEmail,
    notes: booking.notes || '',
    status: booking.status,
    currentServing:
      queueMetrics?.currentServing || `${booking.tokenCode.split('-').slice(0, 2).join('-')}-100`,
    peopleAhead,
    positionInQueue,
    estimatedWaitMin,
    postponedMinutes: booking.postponedMinutes || 0,
    checkedIn: Boolean(booking.checkedIn),
    checkedInAt: booking.checkedInAt || null,
    checkedInAtIST: booking.checkedInAt ? formatISTDateTime(booking.checkedInAt) : null,
    qrUsed: Boolean(booking.qrUsed),
    qrCodeData: booking.qrToken,
    bookingDate: formatISTDate(booking.slotStartAt || booking.createdAt),
    bookingTime: formatISTTime(booking.createdAt),
    bookedAt: formatISTDateTime(booking.createdAt),
    createdAt: booking.createdAt,
    cancelledAt: booking.cancelledAt || null,
    completedAt: booking.completedAt || null,
  };
};

/**
 * Compute live metrics for all active bookings inside a specific
 * (businessId, serviceId, bookingType, dateKey) queue without leaking PII.
 */
export const computeQueueMetricsMap = async ({
  businessId,
  serviceId,
  bookingType,
  dateKey,
  defaultServingToken = 'QL-100',
  durationMinutes = 15,
}) => {
  const [servingDoc, activeWaitingDocs, latestCompletedDoc] = await Promise.all([
    Booking.findOne({
      businessId,
      serviceId,
      bookingType,
      dateKey,
      status: 'Serving',
    }).sort({ updatedAt: -1 }),
    Booking.find({
      businessId,
      serviceId,
      bookingType,
      dateKey,
      status: { $in: ['Confirmed', 'Waiting', 'Near Turn'] },
    }).sort({ queueOrder: 1, createdAt: 1 }),
    Booking.findOne({
      businessId,
      serviceId,
      bookingType,
      dateKey,
      status: 'Completed',
    }).sort({ completedAt: -1, updatedAt: -1 }),
  ]);

  const currentServing =
    servingDoc?.tokenCode || latestCompletedDoc?.tokenCode || defaultServingToken;

  const metricsMap = new Map();

  if (servingDoc) {
    metricsMap.set(servingDoc._id.toString(), {
      currentServing,
      peopleAhead: 0,
      positionInQueue: 1,
      estimatedWaitMin: 0,
      totalWaiting: activeWaitingDocs.length,
    });
  }

  activeWaitingDocs.forEach((doc, index) => {
    const peopleAhead = index + (servingDoc ? 1 : 0);
    const positionInQueue = index + 1;
    const baseWait =
      index * durationMinutes + (servingDoc ? Math.max(2, Math.round(durationMinutes * 0.5)) : 0);
    const estimatedWaitMin =
      baseWait === 0 ? Math.max(2, Math.round(durationMinutes * 0.25)) : baseWait;

    metricsMap.set(doc._id.toString(), {
      currentServing,
      peopleAhead,
      positionInQueue,
      estimatedWaitMin: estimatedWaitMin + (doc.postponedMinutes || 0),
      totalWaiting: activeWaitingDocs.length,
    });
  });

  return {
    currentServing,
    totalWaiting: activeWaitingDocs.length,
    servingDoc,
    activeWaitingDocs,
    metricsMap,
  };
};

/**
 * Recalculate queue positions after create/cancel/postpone, promote Near Turn where appropriate,
 * notify affected customers in MongoDB + private Socket.IO rooms, and broadcast sanitized queue counts.
 */
export const syncQueueAndNotifyAffected = async ({
  business,
  service,
  bookingType,
  dateKey,
  notifyPositionChanges = false,
  excludeCustomerId = null,
}) => {
  const result = await computeQueueMetricsMap({
    businessId: business._id,
    serviceId: service._id,
    bookingType,
    dateKey,
    defaultServingToken: business.defaultServingToken || `${business.tokenPrefix}-100`,
    durationMinutes: service.durationMinutes,
  });

  for (let i = 0; i < result.activeWaitingDocs.length; i++) {
    const doc = result.activeWaitingDocs[i];
    const metrics = result.metricsMap.get(doc._id.toString());
    if (!metrics) continue;

    // For walk-in queue, top 1-2 waiting tokens enter Near Turn automatically
    if (bookingType === 'walk_in') {
      const shouldBeNearTurn = metrics.peopleAhead <= 1;
      const desiredStatus = shouldBeNearTurn ? 'Near Turn' : 'Waiting';
      if (doc.status !== desiredStatus && (doc.status === 'Waiting' || doc.status === 'Near Turn')) {
        doc.status = desiredStatus;
        await doc.save();

        if (shouldBeNearTurn) {
          await createCustomerNotification({
            userId: doc.customerId,
            bookingId: doc._id,
            tokenCode: doc.tokenCode,
            type: 'turn_approaching',
            title: 'Your Turn Is Approaching!',
            message: `Token ${doc.tokenCode} at ${doc.businessName} (${doc.counterName}) is now Next in Line (~${metrics.estimatedWaitMin} mins).`,
          });
        }
      }
    }

    const isSameExcludedCustomer =
      excludeCustomerId && doc.customerId.toString() === excludeCustomerId.toString();

    if (notifyPositionChanges && !isSameExcludedCustomer) {
      await createCustomerNotification({
        userId: doc.customerId,
        bookingId: doc._id,
        tokenCode: doc.tokenCode,
        type: 'queue_position_changed',
        title: 'Queue Position Updated',
        message: `Queue moved for ${doc.serviceName}. Token ${doc.tokenCode} now has ${metrics.peopleAhead} ahead (~${metrics.estimatedWaitMin} mins).`,
      });
    }

    emitToUser(
      doc.customerId,
      'booking:updated',
      serializeBookingForCustomer(doc, metrics)
    );
  }

  // Broadcast ONLY sanitized aggregate queue metrics to public room
  const totalBizWaiting = await Booking.countDocuments({
    businessId: business._id,
    bookingType: 'walk_in',
    dateKey: getISTDateKey(),
    status: { $in: ['Confirmed', 'Waiting', 'Near Turn'] },
  });

  emitQueueUpdate({
    businessSlug: business.slug,
    serviceSlug: service.slug,
    dateKey,
    summary: {
      businessId: business.slug,
      businessName: business.name,
      serviceId: service.slug,
      dateKey,
      bookingType,
      currentServing: result.currentServing,
      serviceQueueCount: result.totalWaiting,
      businessQueueCount: totalBizWaiting,
      avgWaitMin: Math.max(
        5,
        result.totalWaiting > 0 ? result.totalWaiting * service.durationMinutes : service.durationMinutes
      ),
      updatedAt: new Date().toISOString(),
    },
  });

  return result;
};
