import mongoose from 'mongoose';
import { Business } from '../models/Business.js';
import { Service } from '../models/Service.js';
import { Booking, ACTIVE_BOOKING_STATUSES } from '../models/Booking.js';
import {
  computeQueueMetricsMap,
  serializeBookingForCustomer,
  syncQueueAndNotifyAffected,
} from '../utils/queueEngine.js';
import { createCustomerNotification } from '../utils/notificationService.js';
import { emitQueueUpdate, emitToUser } from '../config/socket.js';
import {
  formatINR,
  formatISTDate,
  formatISTDateTime,
  formatISTTime,
  getISTDateKey,
  isValidDateKey,
} from '../utils/dateTimeUtils.js';

// Per-(businessId + serviceId + dateKey) promise lock preventing concurrent queue races
const staffQueueLocks = new Map();
const withStaffQueueLock = async (key, fn) => {
  const previous = staffQueueLocks.get(key) || Promise.resolve();
  let release;
  const current = new Promise((resolve) => {
    release = resolve;
  });
  staffQueueLocks.set(key, current);
  try {
    await previous;
    return await fn();
  } finally {
    release();
    if (staffQueueLocks.get(key) === current) {
      staffQueueLocks.delete(key);
    }
  }
};

const serializeBookingForStaff = (booking, queueMetrics = null) => ({
  id: booking._id.toString(),
  bookingId: booking._id.toString(),
  bookingRef: booking.bookingRef,
  tokenCode: booking.tokenCode,
  businessId: booking.businessSlug,
  businessMongoId: booking.businessId.toString(),
  businessName: booking.businessName,
  serviceId: booking.serviceSlug,
  serviceMongoId: booking.serviceId.toString(),
  serviceName: booking.serviceName,
  durationMinutes: booking.durationMinutes,
  feeAmount: booking.feeAmount,
  feeType: booking.feeType,
  feeFormatted: formatINR(booking.feeAmount, booking.feeType),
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
  queueOrder: booking.queueOrder,
  postponedMinutes: booking.postponedMinutes || 0,
  peopleAhead: queueMetrics?.peopleAhead ?? 0,
  positionInQueue:
    queueMetrics?.positionInQueue ?? (booking.status === 'Serving' ? 1 : 0),
  estimatedWaitMin:
    queueMetrics?.estimatedWaitMin ?? (booking.status === 'Serving' ? 0 : 0),
  checkedIn: Boolean(booking.checkedIn),
  checkedInAt: booking.checkedInAt || null,
  checkedInAtIST: booking.checkedInAt ? formatISTDateTime(booking.checkedInAt) : null,
  bookingDate: formatISTDate(booking.slotStartAt || booking.createdAt),
  bookingTime: formatISTTime(booking.createdAt),
  bookedAt: formatISTDateTime(booking.createdAt),
  createdAt: booking.createdAt,
  completedAt: booking.completedAt || null,
  completedAtIST: booking.completedAt ? formatISTDateTime(booking.completedAt) : null,
});

const assertAssignedStaffService = async (staffUser, rawServiceId) => {
  const cleanServiceId = String(rawServiceId || '').trim();
  if (!cleanServiceId || !mongoose.Types.ObjectId.isValid(cleanServiceId)) {
    const err = new Error('Please provide a valid assigned serviceId.');
    err.statusCode = 400;
    throw err;
  }

  const assignedSet = new Set(
    (staffUser.assignedServiceIds || []).map((id) => id.toString())
  );

  // Confirm whether the service exists and check business ownership first,
  // while rejecting both cross-business and unassigned services.
  const serviceDoc = await Service.findById(cleanServiceId);
  if (!serviceDoc) {
    const err = new Error('Selected service was not found.');
    err.statusCode = 404;
    throw err;
  }

  if (serviceDoc.businessId.toString() !== staffUser.businessId.toString()) {
    const err = new Error(
      'Forbidden: You cannot access queues belonging to another business.'
    );
    err.statusCode = 403;
    throw err;
  }

  if (!assignedSet.has(cleanServiceId)) {
    const err = new Error(
      'Forbidden: You are not assigned to manage this service queue.'
    );
    err.statusCode = 403;
    throw err;
  }

  if (!serviceDoc.isActive) {
    const err = new Error('Selected service is currently inactive.');
    err.statusCode = 404;
    throw err;
  }

  const business = await Business.findById(staffUser.businessId);
  if (!business || !business.isActive) {
    const err = new Error('Associated business is not found or inactive.');
    err.statusCode = 404;
    throw err;
  }

  return { business, service: serviceDoc };
};

/**
 * GET /api/staff/services
 * Returns only active services belonging to req.user.businessId that are
 * assigned in req.user.assignedServiceIds, enriched with live queue summaries.
 */
export const getStaffAssignedServices = async (req, res, next) => {
  try {
    const staffBusinessId = req.user.businessId;
    const todayIST = getISTDateKey();

    const business = await Business.findById(staffBusinessId).select(
      '_id slug name category categoryLabel city openHours tokenPrefix defaultServingToken isActive'
    );

    if (!business || !business.isActive) {
      return res.status(404).json({
        success: false,
        message: 'Associated business was not found or is inactive.',
      });
    }

    const validAssignedIds = (req.user.assignedServiceIds || [])
      .map((id) => id.toString())
      .filter((id) => mongoose.Types.ObjectId.isValid(id));

    if (validAssignedIds.length === 0) {
      return res.status(200).json({
        success: true,
        dateKey: todayIST,
        business: {
          id: business._id.toString(),
          slug: business.slug,
          name: business.name,
          category: business.category,
          categoryLabel: business.categoryLabel,
          city: business.city,
          openHours: business.openHours,
        },
        services: [],
      });
    }

    const assignedServices = await Service.find({
      _id: { $in: validAssignedIds },
      businessId: staffBusinessId,
      isActive: true,
    }).sort({ name: 1 });

    const defaultToken =
      business.defaultServingToken || `${business.tokenPrefix || 'QL'}-100`;

    const enrichedServices = await Promise.all(
      assignedServices.map(async (srv) => {
        const [walkInMetrics, scheduledMetrics, completedTodayCount] = await Promise.all([
          computeQueueMetricsMap({
            businessId: business._id,
            serviceId: srv._id,
            bookingType: 'walk_in',
            dateKey: todayIST,
            defaultServingToken: defaultToken,
            durationMinutes: srv.durationMinutes,
          }),
          computeQueueMetricsMap({
            businessId: business._id,
            serviceId: srv._id,
            bookingType: 'scheduled',
            dateKey: todayIST,
            defaultServingToken: defaultToken,
            durationMinutes: srv.durationMinutes,
          }),
          Booking.countDocuments({
            businessId: business._id,
            serviceId: srv._id,
            dateKey: todayIST,
            status: 'Completed',
          }),
        ]);

        const currentServingDoc =
          walkInMetrics.servingDoc || scheduledMetrics.servingDoc || null;

        return {
          id: srv._id.toString(),
          slug: srv.slug,
          name: srv.name,
          description: srv.description,
          durationMinutes: srv.durationMinutes,
          feeAmount: srv.feeAmount,
          feeType: srv.feeType,
          feeFormatted: formatINR(srv.feeAmount, srv.feeType),
          assignedCounterId: srv.assignedCounterId,
          assignedCounterName: srv.assignedCounterName,
          queueSummary: {
            dateKey: todayIST,
            currentServing: currentServingDoc?.tokenCode || walkInMetrics.currentServing,
            servingCount:
              (walkInMetrics.servingDoc ? 1 : 0) +
              (scheduledMetrics.servingDoc ? 1 : 0),
            walkInWaitingCount: walkInMetrics.totalWaiting,
            scheduledWaitingCount: scheduledMetrics.totalWaiting,
            waitingCount: walkInMetrics.totalWaiting + scheduledMetrics.totalWaiting,
            completedCount: completedTodayCount,
          },
        };
      })
    );

    return res.status(200).json({
      success: true,
      dateKey: todayIST,
      business: {
        id: business._id.toString(),
        slug: business.slug,
        name: business.name,
        category: business.category,
        categoryLabel: business.categoryLabel,
        city: business.city,
        openHours: business.openHours,
      },
      services: enrichedServices,
    });
  } catch (err) {
    return next(err);
  }
};

/**
 * GET /api/staff/queue?serviceId=...&dateKey=...
 * Returns strictly the selected assigned service's separate queue for the given IST dateKey.
 */
export const getStaffServiceQueue = async (req, res, next) => {
  try {
    const rawDateKey = req.query?.dateKey ? String(req.query.dateKey).trim() : '';
    const dateKey = rawDateKey || getISTDateKey();

    if (!isValidDateKey(dateKey)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid dateKey format. Expected YYYY-MM-DD in Asia/Kolkata.',
      });
    }

    const { business, service } = await assertAssignedStaffService(
      req.user,
      req.query?.serviceId
    );

    const defaultToken =
      business.defaultServingToken || `${business.tokenPrefix || 'QL'}-100`;

    const [
      walkInMetrics,
      scheduledMetrics,
      completedDocs,
      noShowDocs,
      cancelledCount,
    ] = await Promise.all([
      computeQueueMetricsMap({
        businessId: business._id,
        serviceId: service._id,
        bookingType: 'walk_in',
        dateKey,
        defaultServingToken: defaultToken,
        durationMinutes: service.durationMinutes,
      }),
      computeQueueMetricsMap({
        businessId: business._id,
        serviceId: service._id,
        bookingType: 'scheduled',
        dateKey,
        defaultServingToken: defaultToken,
        durationMinutes: service.durationMinutes,
      }),
      Booking.find({
        businessId: business._id,
        serviceId: service._id,
        dateKey,
        status: 'Completed',
      }).sort({ completedAt: -1, updatedAt: -1 }),
      Booking.find({
        businessId: business._id,
        serviceId: service._id,
        dateKey,
        status: 'No Show',
      }).sort({ updatedAt: -1 }),
      Booking.countDocuments({
        businessId: business._id,
        serviceId: service._id,
        dateKey,
        status: 'Cancelled',
      }),
    ]);

    const servingDocs = [
      walkInMetrics.servingDoc,
      scheduledMetrics.servingDoc,
    ].filter(Boolean);

    const servingTokens = servingDocs.map((doc) => {
      const map =
        doc.bookingType === 'walk_in'
          ? walkInMetrics.metricsMap
          : scheduledMetrics.metricsMap;
      return serializeBookingForStaff(doc, map.get(doc._id.toString()));
    });

    const walkInWaitingTokens = walkInMetrics.activeWaitingDocs.map((doc) =>
      serializeBookingForStaff(doc, walkInMetrics.metricsMap.get(doc._id.toString()))
    );

    const scheduledWaitingTokens = scheduledMetrics.activeWaitingDocs.map((doc) =>
      serializeBookingForStaff(
        doc,
        scheduledMetrics.metricsMap.get(doc._id.toString())
      )
    );

    const waitingTokens = [...walkInWaitingTokens, ...scheduledWaitingTokens];
    const completedTokens = completedDocs.map((doc) => serializeBookingForStaff(doc));
    const noShowTokens = noShowDocs.map((doc) => serializeBookingForStaff(doc));

    const currentlyServing = servingTokens[0] || null;
    const nextToken = waitingTokens[0] || null;

    return res.status(200).json({
      success: true,
      dateKey,
      business: {
        id: business._id.toString(),
        slug: business.slug,
        name: business.name,
      },
      service: {
        id: service._id.toString(),
        slug: service.slug,
        name: service.name,
        durationMinutes: service.durationMinutes,
        assignedCounterId: service.assignedCounterId,
        assignedCounterName: service.assignedCounterName,
      },
      currentlyServing,
      nextToken,
      servingTokens,
      waitingTokens,
      walkInWaitingTokens,
      scheduledWaitingTokens,
      completedTokens,
      noShowTokens,
      summary: {
        currentServingCode:
          currentlyServing?.tokenCode || walkInMetrics.currentServing,
        servingCount: servingTokens.length,
        waitingCount: waitingTokens.length,
        walkInWaitingCount: walkInWaitingTokens.length,
        scheduledWaitingCount: scheduledWaitingTokens.length,
        completedCount: completedTokens.length,
        noShowCount: noShowTokens.length,
        cancelledCount,
      },
    });
  } catch (err) {
    return next(err);
  }
};

const findOwnedServiceBooking = async (rawBookingId, businessId, serviceId) => {
  const cleanId = String(rawBookingId || '').trim();
  if (!cleanId || !mongoose.Types.ObjectId.isValid(cleanId)) {
    const err = new Error('Please provide a valid bookingId.');
    err.statusCode = 400;
    throw err;
  }

  const booking = await Booking.findById(cleanId);
  if (!booking) {
    const err = new Error('Booking token was not found.');
    err.statusCode = 404;
    throw err;
  }

  if (
    booking.businessId.toString() !== businessId.toString() ||
    booking.serviceId.toString() !== serviceId.toString()
  ) {
    const err = new Error(
      'Forbidden: This booking does not belong to your selected service or business.'
    );
    err.statusCode = 403;
    throw err;
  }

  return booking;
};

/**
 * POST /api/staff/queue/call-next
 * Atomically promotes the next eligible waiting booking for the selected service & IST date to Serving.
 */
export const callNextToken = async (req, res, next) => {
  try {
    const { business, service } = await assertAssignedStaffService(
      req.user,
      req.body?.serviceId
    );

    const rawDateKey = req.body?.dateKey ? String(req.body.dateKey).trim() : '';
    const dateKey = rawDateKey || getISTDateKey();
    if (!isValidDateKey(dateKey)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid dateKey format. Expected YYYY-MM-DD in Asia/Kolkata.',
      });
    }

    const rawBookingType = req.body?.bookingType
      ? String(req.body.bookingType).trim()
      : null;
    if (rawBookingType && !['walk_in', 'scheduled'].includes(rawBookingType)) {
      return res.status(400).json({
        success: false,
        message: 'bookingType must be either "walk_in" or "scheduled".',
      });
    }

    const lockKey = `staff-queue:${business._id.toString()}:${service._id.toString()}:${dateKey}`;

    const outcome = await withStaffQueueLock(lockKey, async () => {
      const existingServing = await Booking.findOne({
        businessId: business._id,
        serviceId: service._id,
        dateKey,
        status: 'Serving',
      });

      if (existingServing) {
        return {
          errorStatus: 409,
          body: {
            success: false,
            message: `Token ${existingServing.tokenCode} is already being served. Complete or mark it no-show before calling the next token.`,
            currentServing: serializeBookingForStaff(existingServing),
          },
        };
      }

      const defaultToken =
        business.defaultServingToken || `${business.tokenPrefix || 'QL'}-100`;

      let candidate = null;
      if (!rawBookingType || rawBookingType === 'walk_in') {
        const walkInMetrics = await computeQueueMetricsMap({
          businessId: business._id,
          serviceId: service._id,
          bookingType: 'walk_in',
          dateKey,
          defaultServingToken: defaultToken,
          durationMinutes: service.durationMinutes,
        });
        candidate = walkInMetrics.activeWaitingDocs[0] || null;
      }

      if (!candidate && (!rawBookingType || rawBookingType === 'scheduled')) {
        const scheduledMetrics = await computeQueueMetricsMap({
          businessId: business._id,
          serviceId: service._id,
          bookingType: 'scheduled',
          dateKey,
          defaultServingToken: defaultToken,
          durationMinutes: service.durationMinutes,
        });
        candidate = scheduledMetrics.activeWaitingDocs[0] || null;
      }

      if (!candidate) {
        return {
          errorStatus: 404,
          body: {
            success: false,
            message: 'No waiting tokens found in queue for this service.',
          },
        };
      }

      const calledDoc = await Booking.findOneAndUpdate(
        {
          _id: candidate._id,
          businessId: business._id,
          serviceId: service._id,
          dateKey,
          status: { $in: ['Confirmed', 'Waiting', 'Near Turn'] },
        },
        {
          $set: {
            status: 'Serving',
            staffName: req.user.name || candidate.staffName,
          },
        },
        { new: true }
      );

      if (!calledDoc) {
        return {
          errorStatus: 409,
          body: {
            success: false,
            message: 'Token status changed concurrently. Please refresh the queue.',
          },
        };
      }

      const queueResult = await syncQueueAndNotifyAffected({
        business,
        service,
        bookingType: calledDoc.bookingType,
        dateKey: calledDoc.dateKey,
        notifyPositionChanges: true,
        excludeCustomerId: calledDoc.customerId,
      });

      const calledMetrics = queueResult.metricsMap.get(calledDoc._id.toString());
      const customerPayload = serializeBookingForCustomer(calledDoc, calledMetrics);

      await createCustomerNotification({
        userId: calledDoc.customerId,
        bookingId: calledDoc._id,
        tokenCode: calledDoc.tokenCode,
        type: 'serving_now',
        title: 'Your Turn Now!',
        message: `Token ${calledDoc.tokenCode} is now being served at ${business.name} (${calledDoc.counterName}) for ${service.name}. Please proceed to the counter.`,
      });

      emitToUser(calledDoc.customerId, 'booking:updated', customerPayload);

      return {
        booking: serializeBookingForStaff(calledDoc, calledMetrics),
      };
    });

    if (outcome.errorStatus) {
      return res.status(outcome.errorStatus).json(outcome.body);
    }

    return res.status(200).json({
      success: true,
      message: `Now serving token ${outcome.booking.tokenCode}.`,
      booking: outcome.booking,
    });
  } catch (err) {
    return next(err);
  }
};

/**
 * POST /api/staff/queue/:bookingId/complete
 * Marks only a currently Serving booking in the selected service as Completed.
 */
export const completeToken = async (req, res, next) => {
  try {
    const { business, service } = await assertAssignedStaffService(
      req.user,
      req.body?.serviceId
    );
    const initialBooking = await findOwnedServiceBooking(
      req.params.bookingId,
      business._id,
      service._id
    );

    const lockKey = `staff-queue:${business._id.toString()}:${service._id.toString()}:${initialBooking.dateKey}`;

    const outcome = await withStaffQueueLock(lockKey, async () => {
      const booking = await findOwnedServiceBooking(
        req.params.bookingId,
        business._id,
        service._id
      );

      if (booking.status !== 'Serving') {
        return {
          errorStatus: 400,
          body: {
            success: false,
            message: `Only a currently Serving booking can be marked Completed (current status: "${booking.status}").`,
          },
        };
      }

      booking.status = 'Completed';
      booking.completedAt = new Date();
      booking.staffName = req.user.name || booking.staffName;
      await booking.save();

      await syncQueueAndNotifyAffected({
        business,
        service,
        bookingType: booking.bookingType,
        dateKey: booking.dateKey,
        notifyPositionChanges: true,
        excludeCustomerId: booking.customerId,
      });

      const customerPayload = serializeBookingForCustomer(booking);
      await createCustomerNotification({
        userId: booking.customerId,
        bookingId: booking._id,
        tokenCode: booking.tokenCode,
        type: 'booking_completed',
        title: 'Service Completed',
        message: `Thank you! Token ${booking.tokenCode} for ${service.name} at ${business.name} has been completed.`,
      });

      emitToUser(booking.customerId, 'booking:updated', customerPayload);

      return {
        booking: serializeBookingForStaff(booking),
      };
    });

    if (outcome.errorStatus) {
      return res.status(outcome.errorStatus).json(outcome.body);
    }

    return res.status(200).json({
      success: true,
      message: `Token ${outcome.booking.tokenCode} marked as Completed.`,
      booking: outcome.booking,
    });
  } catch (err) {
    return next(err);
  }
};

/**
 * POST /api/staff/queue/:bookingId/no-show
 * Marks an active booking in the selected service as No Show, recalculates positions,
 * releases scheduled slot capacity automatically (not in ACTIVE_BOOKING_STATUSES), and notifies customer.
 */
export const markNoShowToken = async (req, res, next) => {
  try {
    const { business, service } = await assertAssignedStaffService(
      req.user,
      req.body?.serviceId
    );
    const initialBooking = await findOwnedServiceBooking(
      req.params.bookingId,
      business._id,
      service._id
    );

    const lockKey = `staff-queue:${business._id.toString()}:${service._id.toString()}:${initialBooking.dateKey}`;

    const outcome = await withStaffQueueLock(lockKey, async () => {
      const booking = await findOwnedServiceBooking(
        req.params.bookingId,
        business._id,
        service._id
      );

      if (!ACTIVE_BOOKING_STATUSES.includes(booking.status)) {
        return {
          errorStatus: 400,
          body: {
            success: false,
            message: `Cannot mark booking as No Show from status "${booking.status}".`,
          },
        };
      }

      booking.status = 'No Show';
      booking.cancellationReason = String(
        req.body?.reason || 'Marked No-Show by counter staff'
      )
        .trim()
        .slice(0, 200);
      booking.staffName = req.user.name || booking.staffName;
      await booking.save();

      await syncQueueAndNotifyAffected({
        business,
        service,
        bookingType: booking.bookingType,
        dateKey: booking.dateKey,
        notifyPositionChanges: true,
        excludeCustomerId: booking.customerId,
      });

      const customerPayload = serializeBookingForCustomer(booking);
      await createCustomerNotification({
        userId: booking.customerId,
        bookingId: booking._id,
        tokenCode: booking.tokenCode,
        type: 'booking_cancelled',
        title: 'Token Marked No-Show',
        message: `Token ${booking.tokenCode} for ${service.name} at ${business.name} was marked as No-Show.`,
      });

      emitToUser(booking.customerId, 'booking:updated', customerPayload);

      return {
        booking: serializeBookingForStaff(booking),
      };
    });

    if (outcome.errorStatus) {
      return res.status(outcome.errorStatus).json(outcome.body);
    }

    return res.status(200).json({
      success: true,
      message: `Token ${outcome.booking.tokenCode} marked as No Show.`,
      booking: outcome.booking,
    });
  } catch (err) {
    return next(err);
  }
};

/**
 * POST /api/staff/queue/:bookingId/recall
 * Sends a fresh serving announcement/notification for a currently Serving booking without changing status or order.
 */
export const recallToken = async (req, res, next) => {
  try {
    const { business, service } = await assertAssignedStaffService(
      req.user,
      req.body?.serviceId
    );
    const booking = await findOwnedServiceBooking(
      req.params.bookingId,
      business._id,
      service._id
    );

    if (booking.status !== 'Serving') {
      return res.status(400).json({
        success: false,
        message: `Only a currently Serving booking can be recalled (current status: "${booking.status}").`,
      });
    }

    const defaultToken =
      business.defaultServingToken || `${business.tokenPrefix || 'QL'}-100`;

    const metricsResult = await computeQueueMetricsMap({
      businessId: business._id,
      serviceId: service._id,
      bookingType: booking.bookingType,
      dateKey: booking.dateKey,
      defaultServingToken: defaultToken,
      durationMinutes: service.durationMinutes,
    });

    const metrics = metricsResult.metricsMap.get(booking._id.toString());
    const customerPayload = serializeBookingForCustomer(booking, metrics);

    await createCustomerNotification({
      userId: booking.customerId,
      bookingId: booking._id,
      tokenCode: booking.tokenCode,
      type: 'serving_now',
      title: 'Recall: Your Turn Now!',
      message: `Final call for token ${booking.tokenCode} at ${business.name} (${booking.counterName}) for ${service.name}.`,
    });

    emitToUser(booking.customerId, 'booking:updated', customerPayload);
    emitQueueUpdate({
      businessSlug: business.slug,
      serviceSlug: service.slug,
      dateKey: booking.dateKey,
      summary: {
        businessId: business.slug,
        businessName: business.name,
        serviceId: service.slug,
        dateKey: booking.dateKey,
        bookingType: booking.bookingType,
        currentServing: booking.tokenCode,
        serviceQueueCount: metricsResult.totalWaiting,
        recalledToken: booking.tokenCode,
        updatedAt: new Date().toISOString(),
      },
    });

    return res.status(200).json({
      success: true,
      message: `Recall alert sent for token ${booking.tokenCode}.`,
      booking: serializeBookingForStaff(booking, metrics),
    });
  } catch (err) {
    return next(err);
  }
};
