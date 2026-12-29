import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { Business } from '../models/Business.js';
import { Service } from '../models/Service.js';
import { Booking, ACTIVE_BOOKING_STATUSES } from '../models/Booking.js';
import { Payment } from '../models/Payment.js';
import {
  getRazorpayClient,
  getRazorpayCredentials,
  hasActiveRazorpayGateway,
  isDemoPaymentModeEnabled,
  verifyRazorpaySignature,
} from '../config/razorpay.js';
import { formatINR, formatISTDate, formatISTDateTime } from '../utils/dateTimeUtils.js';
import {
  computeQueueMetricsMap,
  serializeBookingForCustomer,
} from '../utils/queueEngine.js';
import {
  finalizeConfirmedBooking,
  validateAndResolveBookingContext,
  verifyBookingAvailability,
  withBookingLocks,
  withLock,
} from '../utils/bookingService.js';

const serializePaymentRecord = (payment, bookingDoc = null) => ({
  id: payment._id.toString(),
  paymentId: payment._id.toString(),
  receiptNumber: payment.receiptNumber,
  bookingId: payment.bookingId ? payment.bookingId.toString() : null,
  tokenCode: bookingDoc?.tokenCode || payment.tokenCode || '',
  bookingStatus: bookingDoc?.status || null,
  bookingType: payment.bookingDraft?.bookingType || bookingDoc?.bookingType || 'walk_in',
  dateKey: payment.bookingDraft?.dateKey || bookingDoc?.dateKey || '',
  slotTime: bookingDoc?.slotLabel || (payment.bookingDraft?.bookingType === 'scheduled' ? 'Scheduled Slot' : 'Walk-in Queue'),
  counterNumber: bookingDoc?.counterName || '',
  businessId: payment.businessId ? payment.businessId.toString() : null,
  businessName: payment.businessName,
  serviceId: payment.serviceId ? payment.serviceId.toString() : null,
  serviceName: payment.serviceName,
  customerName: payment.bookingDraft?.customerName || '',
  customerEmail: payment.bookingDraft?.customerEmail || '',
  customerPhone: payment.bookingDraft?.customerPhone || '',
  amountInr: Number(payment.amountInr || 0),
  amountPaise: Number(payment.amountPaise || 0),
  amountFormatted: formatINR(payment.amountInr, 'fixed'),
  currency: payment.currency || 'INR',
  razorpayOrderId: payment.razorpayOrderId,
  razorpayPaymentId: payment.razorpayPaymentId || null,
  razorpaySignatureVerified: Boolean(payment.razorpaySignatureVerified),
  paymentGateway: payment.paymentGateway || 'razorpay',
  paymentMethod: payment.paymentMethod || '',
  status: payment.status,
  failureCode: payment.failureCode || '',
  failureReason: payment.failureReason || '',
  paidAt: payment.paidAt || null,
  paidAtIST: payment.paidAt ? formatISTDateTime(payment.paidAt) : null,
  cancelledAt: payment.cancelledAt || null,
  createdAt: payment.createdAt,
  createdAtIST: formatISTDateTime(payment.createdAt),
  createdDateIST: formatISTDate(payment.createdAt),
});

const serializeExistingBookingWithMetrics = async (bookingDoc) => {
  if (!bookingDoc) return null;
  let metrics = null;
  if (ACTIVE_BOOKING_STATUSES.includes(bookingDoc.status)) {
    const res = await computeQueueMetricsMap({
      businessId: bookingDoc.businessId,
      serviceId: bookingDoc.serviceId,
      bookingType: bookingDoc.bookingType,
      dateKey: bookingDoc.dateKey,
      durationMinutes: bookingDoc.durationMinutes,
    });
    metrics = res.metricsMap.get(bookingDoc._id.toString());
  }
  return serializeBookingForCustomer(bookingDoc, metrics);
};

/**
 * POST /api/payments/create-order
 * Validates booking eligibility, calculates INR fee strictly from MongoDB Service,
 * creates a Razorpay order server-side, and records an unpaid Payment order document.
 */
export const createPaymentOrder = async (req, res, next) => {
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

    if (!isPaidService) {
      return res.status(400).json({
        success: false,
        message: 'This service is free and does not require Razorpay payment. Confirm directly.',
      });
    }

    const useRazorpay = hasActiveRazorpayGateway();
    const useDemo = !useRazorpay && isDemoPaymentModeEnabled();

    const razorpay = useRazorpay ? getRazorpayClient() : useDemo ? null : getRazorpayClient();
    const { keyId } = useRazorpay ? getRazorpayCredentials() : { keyId: '' };

    const eligibility = await withBookingLocks(
      {
        customerId: req.user._id,
        serviceId: service._id,
        bookingType,
      },
      () =>
        verifyBookingAvailability({
          customerId: req.user._id,
          business,
          service,
          bookingType,
          dateKey,
          slotId,
        })
    );

    if (eligibility.errorStatus) {
      return res.status(eligibility.errorStatus).json(eligibility.body);
    }

    const amountInr = Math.round(Number(service.feeAmount) * 100) / 100;
    const amountPaise = Math.round(amountInr * 100);
    if (!Number.isFinite(amountPaise) || amountPaise < 100) {
      return res.status(400).json({
        success: false,
        message: 'Service fee must be at least ₹1.00 for online checkout.',
      });
    }

    const receiptNumber = `RCPT-${Date.now().toString(36).toUpperCase()}-${crypto
      .randomBytes(3)
      .toString('hex')
      .toUpperCase()}`;

    let gatewayOrderId = '';
    if (useRazorpay) {
      let rzpOrder;
      try {
        rzpOrder = await razorpay.orders.create({
          amount: amountPaise,
          currency: 'INR',
          receipt: receiptNumber,
          payment_capture: 1,
          notes: {
            customerId: req.user._id.toString(),
            businessSlug: business.slug,
            serviceSlug: service.slug,
            bookingType,
            dateKey,
          },
        });
      } catch (err) {
        const apiErr = new Error(
          err?.error?.description ||
            err?.message ||
            'Unable to create Razorpay payment order. Please try again.'
        );
        apiErr.statusCode = 502;
        throw apiErr;
      }

      if (!rzpOrder?.id) {
        return res.status(502).json({
          success: false,
          message: 'Razorpay did not return a valid order ID.',
        });
      }
      gatewayOrderId = rzpOrder.id;
    } else {
      gatewayOrderId = `demo_order_${crypto.randomBytes(8).toString('hex')}`;
    }

    const paymentGateway = useRazorpay ? 'razorpay' : 'demo';

    const payment = await Payment.create({
      receiptNumber,
      customerId: req.user._id,
      businessId: business._id,
      serviceId: service._id,
      businessName: business.name,
      serviceName: service.name,
      amountInr,
      amountPaise,
      currency: 'INR',
      razorpayOrderId: gatewayOrderId,
      razorpayPaymentId: null,
      paymentGateway,
      status: 'created',
      bookingDraft: {
        bookingType,
        dateKey,
        slotId,
        counterId: counterIdInput,
        customerName,
        customerPhone,
        customerEmail,
        notes,
      },
    });

    return res.status(201).json({
      success: true,
      order: {
        mode: paymentGateway,
        paymentGateway,
        paymentId: payment._id.toString(),
        orderId: gatewayOrderId,
        receiptNumber,
        amountPaise,
        amountInr,
        amountFormatted: formatINR(amountInr, service.feeType),
        currency: 'INR',
        keyId: useRazorpay ? keyId : null,
        businessName: business.name,
        serviceName: service.name,
        bookingType,
        dateKey,
        slotLabel: eligibility.slotLabel,
        prefill: {
          name: customerName,
          email: customerEmail,
          contact: customerPhone,
        },
      },
    });
  } catch (err) {
    return next(err);
  }
};

/**
 * Capture an authorized Razorpay payment safely and idempotently.
 * Confirms final Razorpay status is strictly 'captured' before returning.
 */
const ensurePaymentCaptured = async ({ razorpay, payment, rzpPayment }) => {
  const currentStatus = String(rzpPayment?.status || '').toLowerCase();
  if (currentStatus === 'captured') {
    return { ok: true, payment: rzpPayment };
  }

  if (currentStatus !== 'authorized') {
    return {
      ok: false,
      statusCode: 402,
      code: rzpPayment?.error_code || 'PAYMENT_NOT_CAPTURED',
      reason:
        rzpPayment?.error_description ||
        `Payment is not captured (Razorpay status: "${currentStatus || 'unknown'}").`,
    };
  }

  if (typeof razorpay?.payments?.capture !== 'function') {
    return {
      ok: false,
      statusCode: 502,
      code: 'CAPTURE_UNAVAILABLE',
      reason: 'Payment is authorized only and capture capability is unavailable.',
    };
  }

  let capturedPayment = null;
  try {
    capturedPayment = await razorpay.payments.capture(
      rzpPayment.id,
      payment.amountPaise,
      payment.currency
    );
  } catch (err) {
    const desc = String(err?.error?.description || err?.message || '');
    if (/already\s+been\s+captured/i.test(desc) && typeof razorpay?.payments?.fetch === 'function') {
      capturedPayment = await razorpay.payments.fetch(rzpPayment.id);
    } else {
      return {
        ok: false,
        statusCode: 502,
        code: err?.error?.code || 'CAPTURE_FAILED',
        reason: desc || 'Failed to capture authorized Razorpay payment.',
      };
    }
  }

  const finalStatus = String(capturedPayment?.status || '').toLowerCase();
  if (
    finalStatus !== 'captured' ||
    Number(capturedPayment?.amount) !== payment.amountPaise ||
    String(capturedPayment?.currency || 'INR').toUpperCase() !== payment.currency
  ) {
    return {
      ok: false,
      statusCode: 402,
      code: 'PAYMENT_NOT_CAPTURED',
      reason: `Authorized payment could not be confirmed as captured (status: "${finalStatus || 'unknown'}").`,
    };
  }

  return { ok: true, payment: capturedPayment };
};

/**
 * POST /api/payments/verify-and-book
 * Verifies Razorpay HMAC signature + payment/order association + explicit captured status,
 * prevents duplicate payment/token creation, and confirms booking only after capture confirmation.
 */
export const verifyPaymentAndBook = async (req, res, next) => {
  try {
    const cleanOrderId = String(
      req.body?.razorpay_order_id || req.body?.orderId || ''
    ).trim();
    const cleanPaymentId = String(
      req.body?.razorpay_payment_id || req.body?.paymentId || ''
    ).trim();
    const cleanSignature = String(
      req.body?.razorpay_signature || req.body?.signature || ''
    ).trim();

    if (!cleanOrderId || !cleanPaymentId || !cleanSignature) {
      return res.status(400).json({
        success: false,
        message: 'Razorpay order ID, payment ID, and signature are all required.',
      });
    }

    const result = await withLock(`order:${cleanOrderId}`, async () => {
      const payment = await Payment.findOne({ razorpayOrderId: cleanOrderId });
      if (!payment) {
        return {
          errorStatus: 404,
          body: { success: false, message: 'Payment order not found.' },
        };
      }

      if (payment.customerId.toString() !== req.user._id.toString()) {
        return {
          errorStatus: 403,
          body: {
            success: false,
            message: 'Forbidden: You can only verify your own payment orders.',
          },
        };
      }

      if (payment.paymentGateway === 'demo') {
        return {
          errorStatus: 400,
          body: {
            success: false,
            message: 'Demo orders cannot be verified through the live Razorpay endpoint.',
          },
        };
      }

      // Idempotent handling when an already-confirmed payment verification is retried
      if (payment.status === 'paid' && payment.bookingId) {
        if (payment.razorpayPaymentId !== cleanPaymentId) {
          return {
            errorStatus: 409,
            body: {
              success: false,
              message: 'This payment order has already been completed with another transaction.',
            },
          };
        }
        const existingBooking = await Booking.findById(payment.bookingId);
        const serialized = await serializeExistingBookingWithMetrics(existingBooking);
        return {
          alreadyConfirmed: true,
          serialized,
          payment,
          bookingDoc: existingBooking,
        };
      }

      if (payment.status === 'refund_required') {
        return {
          errorStatus: 409,
          body: {
            success: false,
            refundRequired: true,
            message:
              payment.failureReason ||
              'Payment was captured after a slot or duplicate conflict and is marked for refund.',
          },
        };
      }

      // Reject if this Razorpay payment ID has already been attached to a different order
      const reusedPayment = await Payment.findOne({
        razorpayPaymentId: cleanPaymentId,
        _id: { $ne: payment._id },
      }).select('_id');
      if (reusedPayment) {
        return {
          errorStatus: 409,
          body: {
            success: false,
            message: 'This payment transaction has already been applied to another booking.',
          },
        };
      }

      const isSignatureValid = verifyRazorpaySignature({
        orderId: cleanOrderId,
        paymentId: cleanPaymentId,
        signature: cleanSignature,
      });

      if (!isSignatureValid) {
        payment.status = 'failed';
        payment.failureCode = 'INVALID_SIGNATURE';
        payment.failureReason = 'Payment signature verification failed.';
        await payment.save();
        return {
          errorStatus: 400,
          body: {
            success: false,
            message: 'Payment signature verification failed. Booking was not confirmed.',
          },
        };
      }

      // Server-side Razorpay payment fetch is mandatory to confirm order association & capture status
      const razorpay = getRazorpayClient();
      if (typeof razorpay?.payments?.fetch !== 'function') {
        const err = new Error('Razorpay payment verification client does not support payments.fetch.');
        err.statusCode = 502;
        throw err;
      }

      let rzpPayment;
      try {
        rzpPayment = await razorpay.payments.fetch(cleanPaymentId);
      } catch (err) {
        const fetchErr = new Error(
          err?.error?.description ||
            err?.message ||
            'Unable to verify payment details with Razorpay.'
        );
        fetchErr.statusCode = 502;
        throw fetchErr;
      }

      if (!rzpPayment || String(rzpPayment.order_id || '') !== payment.razorpayOrderId) {
        payment.status = 'failed';
        payment.failureCode = 'ORDER_PAYMENT_MISMATCH';
        payment.failureReason = 'Razorpay payment does not match this order.';
        await payment.save();
        return {
          errorStatus: 400,
          body: {
            success: false,
            message: 'Payment does not belong to the requested Razorpay order.',
          },
        };
      }

      if (
        Number(rzpPayment.amount) !== payment.amountPaise ||
        String(rzpPayment.currency || 'INR').toUpperCase() !== payment.currency
      ) {
        payment.status = 'failed';
        payment.failureCode = 'AMOUNT_MISMATCH';
        payment.failureReason = 'Paid amount or currency did not match service fee.';
        await payment.save();
        return {
          errorStatus: 400,
          body: {
            success: false,
            message: 'Paid amount does not match the required service fee.',
          },
        };
      }

      const initialRzpStatus = String(rzpPayment.status || '').toLowerCase();
      if (!['captured', 'authorized'].includes(initialRzpStatus)) {
        payment.status = 'failed';
        payment.failureCode = rzpPayment.error_code || 'PAYMENT_NOT_CAPTURED';
        payment.failureReason =
          rzpPayment.error_description ||
          `Razorpay payment status is "${initialRzpStatus || 'unknown'}".`;
        await payment.save();
        return {
          errorStatus: 402,
          body: {
            success: false,
            message: payment.failureReason,
          },
        };
      }

      const draft = payment.bookingDraft;
      return withBookingLocks(
        {
          customerId: req.user._id,
          serviceId: payment.serviceId,
          bookingType: draft.bookingType,
        },
        async () => {
          const freshPayment = await Payment.findById(payment._id);
          if (freshPayment.status === 'paid' && freshPayment.bookingId) {
            if (freshPayment.razorpayPaymentId !== cleanPaymentId) {
              return {
                errorStatus: 409,
                body: {
                  success: false,
                  message: 'This payment order has already been completed with another transaction.',
                },
              };
            }
            const existingBooking = await Booking.findById(freshPayment.bookingId);
            const serialized = await serializeExistingBookingWithMetrics(existingBooking);
            return {
              alreadyConfirmed: true,
              serialized,
              payment: freshPayment,
              bookingDoc: existingBooking,
            };
          }

          const [business, service] = await Promise.all([
            Business.findOne({ _id: freshPayment.businessId, isActive: true, status: 'approved' }),
            Service.findOne({
              _id: freshPayment.serviceId,
              businessId: freshPayment.businessId,
              isActive: true,
            }),
          ]);

          const wasAlreadyCaptured = initialRzpStatus === 'captured';
          let paymentMethod = String(rzpPayment.method || '').toLowerCase();

          if (!business || !service) {
            freshPayment.status = wasAlreadyCaptured ? 'refund_required' : 'failed';
            if (wasAlreadyCaptured) {
              freshPayment.razorpayPaymentId = cleanPaymentId;
              freshPayment.razorpaySignatureVerified = true;
              freshPayment.paymentMethod = paymentMethod;
              freshPayment.paidAt = new Date();
            }
            freshPayment.failureCode = 'SERVICE_UNAVAILABLE';
            freshPayment.failureReason = wasAlreadyCaptured
              ? 'Selected business or service became unavailable.'
              : 'Selected business or service became unavailable; authorized payment was not captured.';
            await freshPayment.save();
            return {
              errorStatus: 409,
              body: {
                success: false,
                ...(wasAlreadyCaptured ? { refundRequired: true } : {}),
                message: freshPayment.failureReason,
                payment: serializePaymentRecord(freshPayment),
              },
            };
          }

          const availability = await verifyBookingAvailability({
            customerId: req.user._id,
            business,
            service,
            bookingType: draft.bookingType,
            dateKey: draft.dateKey,
            slotId: draft.slotId,
          });

          // If conflict detected before capture on an authorized-only payment, abort BEFORE capturing funds
          if (availability.errorStatus && !wasAlreadyCaptured) {
            freshPayment.status = 'failed';
            freshPayment.failureCode = 'PRE_CAPTURE_CONFLICT';
            freshPayment.failureReason = `${availability.body.message} Payment was not captured.`;
            await freshPayment.save();
            return {
              errorStatus: availability.errorStatus,
              body: {
                success: false,
                refundRequired: false,
                message: freshPayment.failureReason,
                payment: serializePaymentRecord(freshPayment),
              },
            };
          }

          // Confirm payment is strictly 'captured' (calling Razorpay capture if currently 'authorized')
          const captureOutcome = await ensurePaymentCaptured({
            razorpay,
            payment: freshPayment,
            rzpPayment,
          });

          if (!captureOutcome.ok) {
            freshPayment.status = 'failed';
            freshPayment.failureCode = captureOutcome.code;
            freshPayment.failureReason = captureOutcome.reason;
            await freshPayment.save();
            return {
              errorStatus: captureOutcome.statusCode || 402,
              body: {
                success: false,
                message: captureOutcome.reason,
                payment: serializePaymentRecord(freshPayment),
              },
            };
          }

          const capturedRzpPayment = captureOutcome.payment;
          paymentMethod = String(capturedRzpPayment.method || paymentMethod || '').toLowerCase();

          if (availability.errorStatus) {
            freshPayment.status = 'refund_required';
            freshPayment.razorpayPaymentId = cleanPaymentId;
            freshPayment.razorpaySignatureVerified = true;
            freshPayment.paymentMethod = paymentMethod;
            freshPayment.paidAt = new Date();
            freshPayment.failureCode = 'POST_PAYMENT_CONFLICT';
            freshPayment.failureReason = availability.body.message;
            await freshPayment.save();
            return {
              errorStatus: 409,
              body: {
                success: false,
                refundRequired: true,
                message: `${availability.body.message} Your captured payment is recorded for refund.`,
                payment: serializePaymentRecord(freshPayment),
              },
            };
          }

          const paidAt = new Date();
          const bookingOutcome = await finalizeConfirmedBooking({
            customerId: req.user._id,
            business,
            service,
            counterIdInput: draft.counterId,
            bookingType: draft.bookingType,
            dateKey: draft.dateKey,
            slotId: draft.slotId,
            slotLabel: availability.slotLabel,
            slotStartAt: availability.slotStartAt,
            slotEndAt: availability.slotEndAt,
            customerName: draft.customerName,
            customerPhone: draft.customerPhone,
            customerEmail: draft.customerEmail,
            notes: draft.notes,
            paymentSnapshot: {
              paymentStatus: 'paid',
              paymentId: freshPayment._id,
              razorpayOrderId: freshPayment.razorpayOrderId,
              razorpayPaymentId: cleanPaymentId,
              amountPaid: freshPayment.amountInr,
              paidAt,
            },
          });

          if (bookingOutcome.errorStatus) {
            freshPayment.status = 'refund_required';
            freshPayment.razorpayPaymentId = cleanPaymentId;
            freshPayment.razorpaySignatureVerified = true;
            freshPayment.paymentMethod = paymentMethod;
            freshPayment.paidAt = paidAt;
            freshPayment.failureCode = 'BOOKING_CREATION_CONFLICT';
            freshPayment.failureReason = bookingOutcome.body.message;
            await freshPayment.save();
            return {
              errorStatus: 409,
              body: {
                success: false,
                refundRequired: true,
                message: `${bookingOutcome.body.message} Your payment is marked for refund.`,
                payment: serializePaymentRecord(freshPayment),
              },
            };
          }

          freshPayment.status = 'paid';
          freshPayment.razorpayPaymentId = cleanPaymentId;
          freshPayment.razorpaySignatureVerified = true;
          freshPayment.paymentMethod = paymentMethod;
          freshPayment.paidAt = paidAt;
          freshPayment.bookingId = bookingOutcome.bookingDoc._id;
          freshPayment.tokenCode = bookingOutcome.bookingDoc.tokenCode;
          freshPayment.failureCode = '';
          freshPayment.failureReason = '';
          await freshPayment.save();

          return {
            alreadyConfirmed: false,
            serialized: bookingOutcome.created,
            payment: freshPayment,
            bookingDoc: bookingOutcome.bookingDoc,
          };
        }
      );
    });

    if (result.errorStatus) {
      return res.status(result.errorStatus).json(result.body);
    }

    if (result.alreadyConfirmed) {
      return res.status(200).json({
        success: true,
        alreadyConfirmed: true,
        message: 'Payment already verified and booking confirmed.',
        booking: result.serialized,
        payment: serializePaymentRecord(result.payment, result.bookingDoc),
      });
    }

    return res.status(201).json({
      success: true,
      message: `Payment verified and Token ${result.serialized.tokenCode} confirmed for ${result.serialized.businessName}.`,
      booking: result.serialized,
      payment: serializePaymentRecord(result.payment, result.bookingDoc),
    });
  } catch (err) {
    return next(err);
  }
};

const ALLOWED_DEMO_METHODS = new Set(['upi', 'card', 'netbanking', 'wallet']);

/**
 * POST /api/payments/demo/confirm
 * Opt-in development/testing Demo Payment confirmation that dynamically persists
 * real Payment + Booking documents in MongoDB with identical idempotency, locking,
 * and customer isolation guarantees. Blocked when DEMO_PAYMENT_MODE is not enabled or in production.
 */
export const confirmDemoPayment = async (req, res, next) => {
  try {
    if (!isDemoPaymentModeEnabled()) {
      return res.status(403).json({
        success: false,
        message: 'Demo payment mode is disabled.',
      });
    }

    const cleanOrderId = String(
      req.body?.orderId || req.body?.razorpay_order_id || ''
    ).trim();
    if (!cleanOrderId) {
      return res.status(400).json({
        success: false,
        message: 'Demo payment order ID is required.',
      });
    }

    const rawMethod = String(req.body?.paymentMethod || 'upi').trim().toLowerCase();
    if (!ALLOWED_DEMO_METHODS.has(rawMethod)) {
      return res.status(400).json({
        success: false,
        message: 'Unsupported payment method. Choose upi, card, netbanking, or wallet.',
      });
    }

    const result = await withLock(`order:${cleanOrderId}`, async () => {
      const orConditions = [{ razorpayOrderId: cleanOrderId }];
      if (mongoose.Types.ObjectId.isValid(cleanOrderId)) {
        orConditions.push({ _id: cleanOrderId });
      }

      const payment = await Payment.findOne({ $or: orConditions });
      if (!payment) {
        return {
          errorStatus: 404,
          body: { success: false, message: 'Demo payment order not found.' },
        };
      }

      if (payment.customerId.toString() !== req.user._id.toString()) {
        return {
          errorStatus: 403,
          body: {
            success: false,
            message: 'Forbidden: You can only confirm your own payment orders.',
          },
        };
      }

      if (payment.paymentGateway !== 'demo') {
        return {
          errorStatus: 400,
          body: {
            success: false,
            message: 'Only demo-mode payment orders can be confirmed on this endpoint.',
          },
        };
      }

      if (payment.status === 'paid' && payment.bookingId) {
        const existingBooking = await Booking.findById(payment.bookingId);
        const serialized = await serializeExistingBookingWithMetrics(existingBooking);
        return {
          alreadyConfirmed: true,
          serialized,
          payment,
          bookingDoc: existingBooking,
        };
      }

      if (payment.status === 'refund_required') {
        return {
          errorStatus: 409,
          body: {
            success: false,
            refundRequired: true,
            message:
              payment.failureReason ||
              'Payment is already marked for refund due to an earlier slot conflict.',
          },
        };
      }

      if (payment.status === 'failed' || payment.status === 'cancelled') {
        return {
          errorStatus: 409,
          body: {
            success: false,
            message:
              'This payment attempt was marked failed or cancelled. Please start a new payment.',
          },
        };
      }

      const draft = payment.bookingDraft;
      return withBookingLocks(
        {
          customerId: req.user._id,
          serviceId: payment.serviceId,
          bookingType: draft.bookingType,
        },
        async () => {
          const freshPayment = await Payment.findById(payment._id);
          if (freshPayment.status === 'paid' && freshPayment.bookingId) {
            const existingBooking = await Booking.findById(freshPayment.bookingId);
            const serialized = await serializeExistingBookingWithMetrics(existingBooking);
            return {
              alreadyConfirmed: true,
              serialized,
              payment: freshPayment,
              bookingDoc: existingBooking,
            };
          }

          const [business, service] = await Promise.all([
            Business.findOne({ _id: freshPayment.businessId, isActive: true, status: 'approved' }),
            Service.findOne({
              _id: freshPayment.serviceId,
              businessId: freshPayment.businessId,
              isActive: true,
            }),
          ]);

          if (!business || !service) {
            freshPayment.status = 'failed';
            freshPayment.failureCode = 'SERVICE_UNAVAILABLE';
            freshPayment.failureReason = 'Selected business or service became unavailable.';
            await freshPayment.save();
            return {
              errorStatus: 409,
              body: {
                success: false,
                message: freshPayment.failureReason,
                payment: serializePaymentRecord(freshPayment),
              },
            };
          }

          const availability = await verifyBookingAvailability({
            customerId: req.user._id,
            business,
            service,
            bookingType: draft.bookingType,
            dateKey: draft.dateKey,
            slotId: draft.slotId,
          });

          if (availability.errorStatus) {
            freshPayment.status = 'failed';
            freshPayment.failureCode = 'PRE_CAPTURE_CONFLICT';
            freshPayment.failureReason = availability.body.message;
            await freshPayment.save();
            return {
              errorStatus: availability.errorStatus,
              body: {
                success: false,
                message: availability.body.message,
                payment: serializePaymentRecord(freshPayment),
              },
            };
          }

          const demoPaymentId = `demo_pay_${crypto.randomBytes(8).toString('hex')}`;
          const paidAt = new Date();

          const bookingOutcome = await finalizeConfirmedBooking({
            customerId: req.user._id,
            business,
            service,
            counterIdInput: draft.counterId,
            bookingType: draft.bookingType,
            dateKey: draft.dateKey,
            slotId: draft.slotId,
            slotLabel: availability.slotLabel,
            slotStartAt: availability.slotStartAt,
            slotEndAt: availability.slotEndAt,
            customerName: draft.customerName,
            customerPhone: draft.customerPhone,
            customerEmail: draft.customerEmail,
            notes: draft.notes,
            paymentSnapshot: {
              paymentStatus: 'paid',
              paymentId: freshPayment._id,
              razorpayOrderId: freshPayment.razorpayOrderId,
              razorpayPaymentId: demoPaymentId,
              amountPaid: freshPayment.amountInr,
              paidAt,
            },
          });

          if (bookingOutcome.errorStatus) {
            freshPayment.status = 'refund_required';
            freshPayment.razorpayPaymentId = demoPaymentId;
            freshPayment.razorpaySignatureVerified = false;
            freshPayment.paymentMethod = rawMethod;
            freshPayment.paidAt = paidAt;
            freshPayment.failureCode = 'BOOKING_CREATION_CONFLICT';
            freshPayment.failureReason = bookingOutcome.body.message;
            await freshPayment.save();
            return {
              errorStatus: 409,
              body: {
                success: false,
                refundRequired: true,
                message: `${bookingOutcome.body.message} Your demo payment is marked for refund.`,
                payment: serializePaymentRecord(freshPayment),
              },
            };
          }

          freshPayment.status = 'paid';
          freshPayment.razorpayPaymentId = demoPaymentId;
          freshPayment.razorpaySignatureVerified = false;
          freshPayment.paymentGateway = 'demo';
          freshPayment.paymentMethod = rawMethod;
          freshPayment.paidAt = paidAt;
          freshPayment.bookingId = bookingOutcome.bookingDoc._id;
          freshPayment.tokenCode = bookingOutcome.bookingDoc.tokenCode;
          freshPayment.failureCode = '';
          freshPayment.failureReason = '';
          await freshPayment.save();

          return {
            alreadyConfirmed: false,
            serialized: bookingOutcome.created,
            payment: freshPayment,
            bookingDoc: bookingOutcome.bookingDoc,
          };
        }
      );
    });

    if (result.errorStatus) {
      return res.status(result.errorStatus).json(result.body);
    }

    if (result.alreadyConfirmed) {
      return res.status(200).json({
        success: true,
        alreadyConfirmed: true,
        mode: 'demo',
        message: 'Demo payment already confirmed and booking saved.',
        booking: result.serialized,
        payment: serializePaymentRecord(result.payment, result.bookingDoc),
      });
    }

    return res.status(201).json({
      success: true,
      mode: 'demo',
      message: `Demo payment confirmed and Token ${result.serialized.tokenCode} saved for ${result.serialized.businessName}.`,
      booking: result.serialized,
      payment: serializePaymentRecord(result.payment, result.bookingDoc),
    });
  } catch (err) {
    return next(err);
  }
};

/**
 * POST /api/payments/:orderId/mark-failed
 * Records Razorpay checkout failures or user-cancelled checkouts without creating a booking.
 */
export const markPaymentFailedOrCancelled = async (req, res, next) => {
  try {
    const cleanId = String(req.params.orderId || '').trim();
    const orConditions = [{ razorpayOrderId: cleanId }];
    if (mongoose.Types.ObjectId.isValid(cleanId)) {
      orConditions.push({ _id: cleanId });
    }

    const payment = await Payment.findOne({ $or: orConditions });
    if (!payment) {
      return res.status(404).json({
        success: false,
        message: 'Payment order not found.',
      });
    }

    if (payment.customerId.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: You can only update your own payment records.',
      });
    }

    if (payment.status === 'paid' || payment.status === 'refund_required') {
      return res.status(409).json({
        success: false,
        message: 'Completed or verified payments cannot be marked failed or cancelled.',
      });
    }

    const targetStatus = req.body?.status === 'cancelled' ? 'cancelled' : 'failed';
    payment.status = targetStatus;
    payment.failureCode = String(req.body?.code || req.body?.errorCode || targetStatus.toUpperCase())
      .trim()
      .slice(0, 64);
    payment.failureReason = String(
      req.body?.reason ||
        req.body?.description ||
        (targetStatus === 'cancelled'
          ? 'Payment was cancelled before completion.'
          : 'Payment failed during checkout.')
    )
      .trim()
      .slice(0, 300);

    if (targetStatus === 'cancelled') {
      payment.cancelledAt = new Date();
    }

    await payment.save();

    return res.status(200).json({
      success: true,
      message: `Payment marked as ${targetStatus}.`,
      payment: serializePaymentRecord(payment),
    });
  } catch (err) {
    return next(err);
  }
};

/**
 * GET /api/payments/my
 * Returns payment history & summary strictly for the authenticated customer.
 */
export const getMyPayments = async (req, res, next) => {
  try {
    const payments = await Payment.find({ customerId: req.user._id })
      .sort({ createdAt: -1 })
      .populate('bookingId', 'tokenCode status slotLabel dateKey counterName bookingType');

    const serialized = payments.map((p) => {
      const bookingDoc =
        p.bookingId && typeof p.bookingId === 'object' && p.bookingId._id ? p.bookingId : null;
      return serializePaymentRecord(p, bookingDoc);
    });

    const paidList = serialized.filter((p) => p.status === 'paid');
    const totalAmountPaidInr = paidList.reduce((acc, p) => acc + Number(p.amountInr || 0), 0);

    return res.status(200).json({
      success: true,
      payments: serialized,
      summary: {
        totalCount: serialized.length,
        paidCount: paidList.length,
        failedOrCancelledCount: serialized.filter((p) =>
          ['failed', 'cancelled'].includes(p.status)
        ).length,
        totalAmountPaidInr,
        totalAmountPaidFormatted: formatINR(totalAmountPaidInr, 'fixed'),
      },
    });
  } catch (err) {
    return next(err);
  }
};

/**
 * GET /api/payments/:id/receipt
 * Returns a single payment receipt belonging strictly to the authenticated customer.
 */
export const getPaymentReceipt = async (req, res, next) => {
  try {
    const clean = String(req.params.id || '').trim();
    const orConditions = [{ receiptNumber: clean }, { razorpayOrderId: clean }];
    if (mongoose.Types.ObjectId.isValid(clean)) {
      orConditions.unshift({ _id: clean });
    }

    const payment = await Payment.findOne({ $or: orConditions }).populate(
      'bookingId',
      'tokenCode status slotLabel dateKey counterName bookingType'
    );

    if (!payment) {
      return res.status(404).json({
        success: false,
        message: 'Payment receipt not found.',
      });
    }

    if (payment.customerId.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: You can only view your own payment receipts.',
      });
    }

    const bookingDoc =
      payment.bookingId && typeof payment.bookingId === 'object' && payment.bookingId._id
        ? payment.bookingId
        : null;

    return res.status(200).json({
      success: true,
      receipt: serializePaymentRecord(payment, bookingDoc),
    });
  } catch (err) {
    return next(err);
  }
};
