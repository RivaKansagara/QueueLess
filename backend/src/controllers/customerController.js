import { Booking, ACTIVE_BOOKING_STATUSES } from '../models/Booking.js';
import { User } from '../models/User.js';
import { isValidName, isValidPhone } from '../utils/validators.js';

const getCustomerBookingStats = async (customerId) => {
  const [totalBookings, activeCount, scheduledCount, completedCount, cancelledCount] =
    await Promise.all([
      Booking.countDocuments({ customerId }),
      Booking.countDocuments({ customerId, status: { $in: ACTIVE_BOOKING_STATUSES } }),
      Booking.countDocuments({
        customerId,
        bookingType: 'scheduled',
        status: { $in: ACTIVE_BOOKING_STATUSES },
      }),
      Booking.countDocuments({ customerId, status: 'Completed' }),
      Booking.countDocuments({ customerId, status: { $in: ['Cancelled', 'No Show'] } }),
    ]);

  return {
    totalBookings,
    activeCount,
    scheduledCount,
    completedCount,
    cancelledCount,
  };
};

/**
 * GET /api/customer/profile
 */
export const getCustomerProfile = async (req, res, next) => {
  try {
    const stats = await getCustomerBookingStats(req.user._id);
    res.json({
      success: true,
      user: req.user.toSafeJSON(),
      stats,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * PUT /api/customer/profile
 * Allows customer to update safe profile details and notification preferences only.
 */
export const updateCustomerProfile = async (req, res, next) => {
  try {
    // Reject attempts to overwrite protected fields
    const protectedFields = [
      'role',
      'isVerified',
      '_id',
      'id',
      'email',
      'businessId',
      'assignedServiceIds',
      'isActive',
      'passwordHash',
    ];
    for (const key of protectedFields) {
      if (Object.prototype.hasOwnProperty.call(req.body || {}, key)) {
        return res.status(403).json({
          success: false,
          message: `Protected field "${key}" cannot be modified by customer.`,
        });
      }
    }

    const updates = {};
    if (req.body?.name !== undefined) {
      const cleanName = String(req.body.name).trim();
      if (!isValidName(cleanName)) {
        return res.status(400).json({
          success: false,
          message: 'Please enter a valid full name (2 to 100 characters).',
        });
      }
      updates.name = cleanName;
    }

    if (req.body?.phone !== undefined) {
      const cleanPhone = String(req.body.phone).trim();
      if (cleanPhone && !isValidPhone(cleanPhone)) {
        return res.status(400).json({
          success: false,
          message: 'Please enter a valid mobile number.',
        });
      }
      updates.phone = cleanPhone;
    }

    if (req.body?.address !== undefined) {
      updates.address = String(req.body.address).trim().slice(0, 200);
    }

    if (req.body?.city !== undefined) {
      updates.city = String(req.body.city).trim().slice(0, 80);
    }

    if (req.body?.preferences && typeof req.body.preferences === 'object') {
      const prefs = req.body.preferences;
      const currentPrefs = req.user.preferences || {};
      updates.preferences = {
        soundEnabled:
          typeof prefs.soundEnabled === 'boolean'
            ? prefs.soundEnabled
            : currentPrefs.soundEnabled ?? true,
        approachingAlert:
          typeof prefs.approachingAlert === 'boolean'
            ? prefs.approachingAlert
            : currentPrefs.approachingAlert ?? true,
        smsAlerts:
          typeof prefs.smsAlerts === 'boolean'
            ? prefs.smsAlerts
            : currentPrefs.smsAlerts ?? true,
        emailAlerts:
          typeof prefs.emailAlerts === 'boolean'
            ? prefs.emailAlerts
            : currentPrefs.emailAlerts ?? true,
        browserPush:
          typeof prefs.browserPush === 'boolean'
            ? prefs.browserPush
            : currentPrefs.browserPush ?? true,
        volume:
          typeof prefs.volume === 'number'
            ? Math.min(100, Math.max(0, prefs.volume))
            : currentPrefs.volume ?? 80,
        largeTokens:
          typeof prefs.largeTokens === 'boolean'
            ? prefs.largeTokens
            : currentPrefs.largeTokens ?? false,
      };
    }

    const updatedUser = await User.findByIdAndUpdate(
      req.user._id,
      { $set: updates },
      { new: true, runValidators: true }
    );

    const stats = await getCustomerBookingStats(req.user._id);

    res.json({
      success: true,
      message: 'Customer profile and preferences updated.',
      user: updatedUser.toSafeJSON(),
      stats,
    });
  } catch (err) {
    next(err);
  }
};
