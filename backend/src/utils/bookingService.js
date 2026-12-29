import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { Business } from '../models/Business.js';
import { Service } from '../models/Service.js';
import { Booking, ACTIVE_BOOKING_STATUSES } from '../models/Booking.js';
import { ensureBusinessesSeeded } from '../seed/seedBusinesses.js';
import { createSignedQrToken } from './qrUtils.js';
import {
  formatINR,
  getISTDateKey,
  isValidDateKey,
  istDateTimeToUtcDate,
} from './dateTimeUtils.js';
import {
  allocateUniqueTokenCode,
  computeScheduledSlots,
  serializeBookingForCustomer,
  syncQueueAndNotifyAffected,
} from './queueEngine.js';
import { createCustomerNotification } from './notificationService.js';
import { emitToUser } from '../config/socket.js';
import { isValidEmail, isValidName, isValidPhone, normalizeEmail } from './validators.js';

// Shared concurrency lock serializer across both free bookings and paid payment verifications
const activeLocks = new Map();

export const withLock = async (key, fn) => {
  const previous = activeLocks.get(key) || Promise.resolve();
  let release;
  const current = new Promise((resolve) => {
    release = resolve;
  });
  activeLocks.set(key, current);
  try {
    await previous;
    return await fn();
  } finally {
    release();
    if (activeLocks.get(key) === current) {
      activeLocks.delete(key);
    }
  }
};

export const withBookingLocks = async ({ customerId, serviceId, bookingType }, fn) => {
  const customerServiceLockKey = `cs:${customerId.toString()}:${serviceId.toString()}`;
  const serviceQueueLockKey = `sq:${serviceId.toString()}:${bookingType}`;
  return withLock(customerServiceLockKey, () => withLock(serviceQueueLockKey, fn));
};

export const isServicePaid = (service) =>
  Number(service?.feeAmount || 0) > 0 && service?.feeType !== 'free';

/**
 * Resolve and validate active business, active service, booking timing metadata,
 * and customer contact fields from a booking/order request body.
 */
export const validateAndResolveBookingContext = async ({ reqUser, body }) => {
  await ensureBusinessesSeeded();

  if (body?.status && !['Confirmed', 'Waiting'].includes(body.status)) {
    return {
      errorStatus: 403,
      body: {
        success: false,
        message: 'Booking status cannot be set manually by customer.',
      },
    };
  }

  const businessIdentifier = String(body?.businessId || body?.businessSlug || '').trim();
  const serviceIdentifier = String(body?.serviceId || body?.serviceSlug || '').trim();
  const counterIdInput = String(body?.counterId || '').trim();
  const bookingType = body?.bookingType === 'scheduled' ? 'scheduled' : 'walk_in';

  if (!businessIdentifier || !serviceIdentifier) {
    return {
      errorStatus: 400,
      body: {
        success: false,
        message: 'Business and service selection are required.',
      },
    };
  }

  const bizQuery = mongoose.Types.ObjectId.isValid(businessIdentifier)
    ? {
        $or: [{ _id: businessIdentifier }, { slug: businessIdentifier }],
        isActive: true,
        status: 'approved',
      }
    : { slug: businessIdentifier, isActive: true, status: 'approved' };

  const business = await Business.findOne(bizQuery);
  if (!business) {
    return {
      errorStatus: 404,
      body: {
        success: false,
        message: 'Selected business is unavailable or inactive.',
      },
    };
  }

  const srvQuery = mongoose.Types.ObjectId.isValid(serviceIdentifier)
    ? {
        businessId: business._id,
        $or: [{ _id: serviceIdentifier }, { slug: serviceIdentifier }],
        isActive: true,
      }
    : { businessId: business._id, slug: serviceIdentifier, isActive: true };

  const service = await Service.findOne(srvQuery);
  if (!service) {
    return {
      errorStatus: 404,
      body: {
        success: false,
        message: 'Selected service is unavailable or does not belong to this business.',
      },
    };
  }

  const customerName = String(body?.customerName || body?.name || reqUser.name || '').trim();
  const customerPhone = String(body?.customerPhone || body?.phone || reqUser.phone || '').trim();
  const customerEmail = normalizeEmail(body?.customerEmail || body?.email || reqUser.email);
  const notes = String(body?.notes || '').trim().slice(0, 300);

  if (!isValidName(customerName)) {
    return {
      errorStatus: 400,
      body: {
        success: false,
        message: 'Please provide a valid visitor full name (minimum 2 characters).',
      },
    };
  }
  if (!isValidPhone(customerPhone)) {
    return {
      errorStatus: 400,
      body: {
        success: false,
        message: 'Please provide a valid contact phone number.',
      },
    };
  }
  if (!isValidEmail(customerEmail)) {
    return {
      errorStatus: 400,
      body: {
        success: false,
        message: 'Please provide a valid email address.',
      },
    };
  }

  const todayIST = getISTDateKey();
  const dateKey =
    bookingType === 'scheduled'
      ? String(body?.dateKey || body?.date || todayIST).trim()
      : todayIST;
  const slotId = bookingType === 'scheduled' ? String(body?.slotId || '').trim() : null;

  if (bookingType === 'scheduled') {
    if (!isValidDateKey(dateKey)) {
      return {
        errorStatus: 400,
        body: {
          success: false,
          message: 'Please provide a valid scheduled date (YYYY-MM-DD).',
        },
      };
    }
    if (!slotId) {
      return {
        errorStatus: 400,
        body: {
          success: false,
          message: 'Please select an available time slot for scheduled booking.',
        },
      };
    }
  }

  return {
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
    isPaidService: isServicePaid(service),
  };
};

/**
 * Verify no duplicate active booking exists and validate walk-in/scheduled slot capacity.
 */
export const verifyBookingAvailability = async ({
  customerId,
  business,
  service,
  bookingType,
  dateKey,
  slotId,
}) => {
  const existingActive = await Booking.findOne({
    customerId,
    serviceId: service._id,
    status: { $in: ACTIVE_BOOKING_STATUSES },
  });

  if (existingActive) {
    return {
      errorStatus: 409,
      body: {
        success: false,
        message: `You already have an active booking (${existingActive.tokenCode}) for ${service.name}. Cancel or complete it before booking again.`,
        existingBookingId: existingActive._id.toString(),
        existingTokenCode: existingActive.tokenCode,
      },
    };
  }

  const todayIST = getISTDateKey();
  let slotLabel = 'Walk-in Queue (Live)';
  let slotStartAt = new Date();
  let slotEndAt = istDateTimeToUtcDate(todayIST, Number(business.closeMinutes || 1260));

  if (bookingType === 'walk_in') {
    const todayWalkInCount = await Booking.countDocuments({
      businessId: business._id,
      serviceId: service._id,
      bookingType: 'walk_in',
      dateKey: todayIST,
      status: { $in: ACTIVE_BOOKING_STATUSES },
    });
    if (todayWalkInCount >= Number(service.maxDailyWalkInCapacity || 120)) {
      return {
        errorStatus: 400,
        body: {
          success: false,
          message: 'Walk-in queue capacity for today is currently full for this service.',
        },
      };
    }
  } else {
    const slots = await computeScheduledSlots({ business, service, dateKey });
    const chosenSlot = slots.find((s) => s.slotId === slotId);
    if (!chosenSlot) {
      return {
        errorStatus: 400,
        body: {
          success: false,
          message: 'Selected time slot is invalid for this business service.',
        },
      };
    }
    if (chosenSlot.isPast) {
      return {
        errorStatus: 400,
        body: {
          success: false,
          message: 'Cannot reserve a scheduled time slot in the past.',
        },
      };
    }
    if (!chosenSlot.available || chosenSlot.remainingCapacity <= 0) {
      return {
        errorStatus: 409,
        body: {
          success: false,
          message: 'Selected time slot is fully booked. Please choose another window.',
        },
      };
    }

    slotLabel = chosenSlot.label;
    slotStartAt = istDateTimeToUtcDate(dateKey, chosenSlot.startMinutes);
    slotEndAt = istDateTimeToUtcDate(dateKey, chosenSlot.endMinutes);
  }

  return {
    ok: true,
    slotLabel,
    slotStartAt,
    slotEndAt,
  };
};

/**
 * Create a Booking document, allocate atomic token + QR, sync live queue, notify, and emit Socket.IO.
 * Must be called inside withBookingLocks.
 */
export const finalizeConfirmedBooking = async ({
  customerId,
  business,
  service,
  counterIdInput,
  bookingType,
  dateKey,
  slotId,
  slotLabel,
  slotStartAt,
  slotEndAt,
  customerName,
  customerPhone,
  customerEmail,
  notes,
  paymentSnapshot = null,
}) => {
  const matchedCounter =
    (business.counters || []).find(
      (c) =>
        (counterIdInput && c.counterId === counterIdInput) ||
        c.counterId === service.assignedCounterId
    ) ||
    (business.counters || []).find((c) => c.status === 'open') ||
    business.counters?.[0];

  const counterId = matchedCounter?.counterId || service.assignedCounterId || 'c1';
  const counterName = matchedCounter?.name || service.assignedCounterName || 'Counter 1';
  const staffName = matchedCounter?.staff || service.staffName || 'Duty Specialist';

  const { tokenCode, sequenceNumber } = await allocateUniqueTokenCode({
    business,
    service,
    bookingType,
    dateKey,
  });

  const bookingRef = `BK-${Date.now().toString(36).toUpperCase()}-${crypto
    .randomBytes(3)
    .toString('hex')
    .toUpperCase()}`;

  const { qrToken, qrNonce, qrTokenHash } = createSignedQrToken({
    bookingRef,
    tokenCode,
    businessSlug: business.slug,
    dateKey,
  });

  const initialStatus = bookingType === 'scheduled' ? 'Confirmed' : 'Waiting';

  let createdBooking;
  try {
    createdBooking = await Booking.create({
      bookingRef,
      tokenCode,
      customerId,
      businessId: business._id,
      businessSlug: business.slug,
      serviceId: service._id,
      serviceSlug: service.slug,
      bookingType,
      dateKey,
      slotId,
      slotLabel,
      slotStartAt,
      slotEndAt,
      counterId,
      counterName,
      staffName,
      businessName: business.name,
      businessCategory: business.category,
      businessCategoryLabel: business.categoryLabel,
      serviceName: service.name,
      durationMinutes: service.durationMinutes,
      feeAmount: Number(service.feeAmount || 0),
      feeType: service.feeType || 'fixed',
      paymentStatus: paymentSnapshot?.paymentStatus || 'not_required',
      paymentId: paymentSnapshot?.paymentId || null,
      razorpayOrderId: paymentSnapshot?.razorpayOrderId || null,
      razorpayPaymentId: paymentSnapshot?.razorpayPaymentId || null,
      amountPaid: Number(paymentSnapshot?.amountPaid || 0),
      paidAt: paymentSnapshot?.paidAt || null,
      customerName,
      customerPhone,
      customerEmail,
      notes,
      status: initialStatus,
      queueOrder: sequenceNumber,
      qrToken,
      qrTokenHash,
      qrNonce,
    });
  } catch (err) {
    if (err?.code === 11000) {
      return {
        errorStatus: 409,
        body: {
          success: false,
          message: `You already have an active booking for ${service.name} or a concurrent request conflicted. Please refresh your bookings.`,
        },
      };
    }
    throw err;
  }

  const queueResult = await syncQueueAndNotifyAffected({
    business,
    service,
    bookingType,
    dateKey,
    notifyPositionChanges: false,
  });

  const freshDoc = await Booking.findById(createdBooking._id);
  const metrics = queueResult.metricsMap.get(freshDoc._id.toString());
  const serialized = serializeBookingForCustomer(freshDoc, metrics);

  const paymentNote =
    paymentSnapshot?.paymentStatus === 'paid'
      ? ` Payment verified (${formatINR(paymentSnapshot.amountPaid, 'fixed')}).`
      : '';

  await createCustomerNotification({
    userId: customerId,
    bookingId: freshDoc._id,
    tokenCode: freshDoc.tokenCode,
    type: 'booking_confirmed',
    title: 'Booking Confirmed!',
    message:
      bookingType === 'scheduled'
        ? `Token ${freshDoc.tokenCode} confirmed for ${business.name} on ${serialized.bookingDate || dateKey} (${slotLabel}). Fee: ${formatINR(service.feeAmount, service.feeType)}.${paymentNote}`
        : `Token ${freshDoc.tokenCode} confirmed at ${business.name} (${counterName}). ${serialized.peopleAhead} ahead • ~${serialized.estimatedWaitMin} mins.${paymentNote}`,
  });

  emitToUser(customerId, 'booking:created', serialized);

  return {
    created: serialized,
    bookingDoc: freshDoc,
  };
};
