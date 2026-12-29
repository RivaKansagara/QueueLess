import { User } from '../models/User.js';
import { verifyAuthToken } from '../utils/tokenUtils.js';

/**
 * Verify JWT Bearer token from Authorization header and attach verified user to req.user.
 */
export const protect = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;

    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required. Please sign in.',
      });
    }

    const decoded = verifyAuthToken(token);
    const user = await User.findById(decoded.sub);

    const isVerifiedAccount =
      user && (user.role === 'customer' ? user.isVerified : true) && user.isActive !== false;

    if (!isVerifiedAccount) {
      return res.status(401).json({
        success: false,
        message: 'Account not found, inactive, or not verified. Please sign in again.',
      });
    }

    req.user = user;
    return next();
  } catch (err) {
    return res.status(401).json({
      success: false,
      message:
        err.name === 'TokenExpiredError'
          ? 'Your session has expired. Please sign in again.'
          : 'Invalid authentication token.',
    });
  }
};

/**
 * Authorize requests only for users whose role is in allowedRoles, and ensure
 * business-scoped accounts ('business_admin', 'staff') are bound to a businessId.
 */
export const requireRole = (...allowedRoles) => (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({
      success: false,
      message: 'Authentication required. Please sign in.',
    });
  }

  if (!allowedRoles.includes(req.user.role)) {
    return res.status(403).json({
      success: false,
      message: 'Forbidden: You do not have permission to perform this action.',
    });
  }

  // Global 'admin' operates platform-wide without a single businessId binding;
  // organization-scoped 'staff' and legacy 'business_admin' must be linked to a businessId.
  if (['business_admin', 'staff'].includes(req.user.role) && !req.user.businessId) {
    return res.status(403).json({
      success: false,
      message: 'Account is not linked to a business. Please contact your administrator.',
    });
  }

  return next();
};
