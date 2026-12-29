import { Business } from '../models/Business.js';
import { Booking, ACTIVE_BOOKING_STATUSES } from '../models/Booking.js';
import { User } from '../models/User.js';
import { verifyAuthToken } from '../utils/tokenUtils.js';
import { getISTDateKey } from '../utils/dateTimeUtils.js';
import { computeQueueMetricsMap, serializeBookingForCustomer } from '../utils/queueEngine.js';
import { ensureBusinessesSeeded } from '../seed/seedBusinesses.js';

const tryGetAuthenticatedUserId = async (req) => {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
    if (!token) return null;
    const decoded = verifyAuthToken(token);
    const user = await User.findById(decoded.sub).select('_id isVerified');
    return user && user.isVerified ? user._id.toString() : null;
  } catch {
    return null;
  }
};

/**
 * GET /api/queue/track/:tokenCode
 * Public live queue lookup returns ONLY sanitized non-PII queue fields.
 * If requester holds a valid JWT belonging to this booking's owner, full owner pass is returned.
 */
export const trackTokenPublic = async (req, res, next) => {
  try {
    const tokenCode = String(req.params.tokenCode || '').trim().toUpperCase();
    if (!tokenCode) {
      return res.status(400).json({ success: false, message: 'Token code is required.' });
    }

    const booking = await Booking.findOne({ tokenCode }).sort({ createdAt: -1 });
    if (!booking) {
      return res.status(404).json({
        success: false,
        message: `Token "${tokenCode}" was not found in active or recent queues.`,
      });
    }

    const requesterUserId = await tryGetAuthenticatedUserId(req);
    const isOwner = requesterUserId && booking.customerId.toString() === requesterUserId;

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

    if (isOwner) {
      return res.json({
        success: true,
        isOwner: true,
        tracking: serializeBookingForCustomer(booking, metrics),
      });
    }

    // Strict PII-stripped public live tracking response
    return res.json({
      success: true,
      isOwner: false,
      tracking: {
        tokenCode: booking.tokenCode,
        businessId: booking.businessSlug,
        businessName: booking.businessName,
        category: booking.businessCategory,
        categoryLabel: booking.businessCategoryLabel,
        serviceId: booking.serviceSlug,
        serviceName: booking.serviceName,
        counterNumber: booking.counterName,
        status: booking.status,
        bookingType: booking.bookingType,
        dateKey: booking.dateKey,
        slotTime: booking.slotLabel,
        checkedIn: Boolean(booking.checkedIn),
        currentServing:
          metrics?.currentServing || `${booking.tokenCode.split('-').slice(0, 2).join('-')}-100`,
        peopleAhead:
          metrics?.peopleAhead !== undefined
            ? metrics.peopleAhead
            : booking.status === 'Serving'
            ? 0
            : 0,
        positionInQueue:
          metrics?.positionInQueue !== undefined
            ? metrics.positionInQueue
            : booking.status === 'Serving'
            ? 1
            : 0,
        estimatedWaitMin:
          metrics?.estimatedWaitMin !== undefined
            ? metrics.estimatedWaitMin
            : 0,
      },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/queue/ticker
 * Live public queue ticker stats from MongoDB.
 */
export const getLiveTickerSummary = async (_req, res, next) => {
  try {
    await ensureBusinessesSeeded();
    const todayIST = getISTDateKey();
    const activeBiz = await Business.find({ isActive: true, status: 'approved' }).limit(5);
    const activeTotalCount = await Booking.countDocuments({
      dateKey: todayIST,
      status: { $in: ACTIVE_BOOKING_STATUSES },
    });

    const primary = activeBiz[0];
    const primaryServing = await Booking.findOne({
      businessId: primary?._id,
      dateKey: todayIST,
      status: { $in: ['Serving', 'Near Turn', 'Waiting'] },
    }).sort({ createdAt: 1 });

    res.json({
      success: true,
      ticker: {
        businessName: primary?.name || 'Apex Multi-Specialty Hospital',
        currentServing: primaryServing?.tokenCode || primary?.defaultServingToken || 'QL-MED-100',
        activeQueuesCount: activeTotalCount,
        totalBusinesses: activeBiz.length,
      },
    });
  } catch (err) {
    next(err);
  }
};
