import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import confetti from 'canvas-confetti';
import {
  X,
  ChevronRight,
  ChevronLeft,
  CheckCircle2,
  Calendar,
  Clock,
  User,
  Phone,
  Mail,
  Sparkles,
  Ticket,
  Building2,
  Layers,
  MapPin,
  Printer,
  Share2,
  ArrowRight,
  LayoutDashboard,
  AlertCircle,
  Eye,
  CreditCard,
  ShieldCheck,
  Receipt,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useQueue } from '../../context/QueueContext';
import {
  createPaymentOrderApi,
  fetchServiceSlotsApi,
  markPaymentFailedApi,
} from '../../utils/apiClient';
import { loadRazorpayCheckout } from '../../utils/razorpayLoader';
import { getISTDateOptions, getISTTodayKey } from '../../utils/formatters';

export const BookingModal = ({
  isOpen,
  onClose,
  initialBusiness = null,
  initialServiceId = null,
}) => {
  const navigate = useNavigate();
  const {
    businesses,
    bookToken,
    confirmPaidBooking,
    confirmDemoPaidBooking,
    refreshMyPayments,
    currentUser,
    addToast,
    savePendingBooking,
    getPendingBooking,
    clearPendingBooking,
  } = useQueue();

  const istDateOptions = getISTDateOptions(7);
  const [step, setStep] = useState(1);
  const [selectedBizId, setSelectedBizId] = useState('');
  const [selectedServiceId, setSelectedServiceId] = useState('');
  const [selectedCounterId, setSelectedCounterId] = useState('');
  const [timingMode, setTimingMode] = useState('walk_in'); // 'walk_in' | 'scheduled'
  const [scheduledDateKey, setScheduledDateKey] = useState(getISTTodayKey());
  const [availableSlots, setAvailableSlots] = useState([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [selectedSlotId, setSelectedSlotId] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [notes, setNotes] = useState('');
  const [validationErrors, setValidationErrors] = useState({});
  const [generatedTicket, setGeneratedTicket] = useState(null);
  const [paymentReceipt, setPaymentReceipt] = useState(null);
  const [paymentNotice, setPaymentNotice] = useState(null);
  const [paymentStageLabel, setPaymentStageLabel] = useState('');
  const [demoOrder, setDemoOrder] = useState(null);
  const [demoMethod, setDemoMethod] = useState('upi');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const bookingLockRef = useRef(false);

  // Initialize selection when modal opens
  useEffect(() => {
    if (isOpen) {
      bookingLockRef.current = false;
      setIsSubmitting(false);
      setGeneratedTicket(null);
      setPaymentReceipt(null);
      setPaymentNotice(null);
      setPaymentStageLabel('');
      setDemoOrder(null);
      setDemoMethod('upi');
      setValidationErrors({});

      const pending = getPendingBooking();

      const targetBizId =
        pending?.businessId || (initialBusiness ? initialBusiness.id : businesses && businesses[0]?.id);
      const targetBiz =
        businesses.find((b) => b.id === targetBizId) || initialBusiness || (businesses && businesses[0]);

      if (targetBiz) {
        setSelectedBizId(targetBiz.id);
        const targetServiceId =
          pending?.serviceId || initialServiceId || (targetBiz.services && targetBiz.services[0]?.id);
        if (targetServiceId) {
          setSelectedServiceId(targetServiceId);
        }
        const targetCounterId =
          pending?.counterId || (targetBiz.counters && targetBiz.counters[0]?.id);
        if (targetCounterId) {
          setSelectedCounterId(targetCounterId);
        }
      }

      if (pending?.timingMode) setTimingMode(pending.timingMode === 'scheduled' ? 'scheduled' : 'walk_in');
      else setTimingMode('walk_in');
      if (pending?.scheduledDateKey) setScheduledDateKey(pending.scheduledDateKey);
      else setScheduledDateKey(getISTTodayKey());
      if (pending?.selectedSlotId) setSelectedSlotId(pending.selectedSlotId);
      else setSelectedSlotId('');
      if (pending?.notes) setNotes(pending.notes);
      else setNotes('');

      if (currentUser) {
        setCustomerName(pending?.customerName || currentUser.name || '');
        setCustomerPhone(pending?.customerPhone || currentUser.phone || '');
        setCustomerEmail(pending?.customerEmail || currentUser.email || '');
      } else {
        setCustomerName(pending?.customerName || '');
        setCustomerPhone(pending?.customerPhone || '');
        setCustomerEmail(pending?.customerEmail || '');
      }

      if (pending?.step && pending.step <= 4) {
        setStep(pending.step);
      } else if (pending?.serviceId || initialServiceId) {
        setStep(3);
      } else if (pending?.businessId || initialBusiness) {
        setStep(2);
      } else {
        setStep(1);
      }

      if (currentUser && pending) {
        clearPendingBooking();
      }
    }
  }, [isOpen, initialBusiness, initialServiceId, currentUser, businesses, getPendingBooking, clearPendingBooking]);

  const currentBiz =
    businesses.find((b) => b.id === selectedBizId) ||
    initialBusiness ||
    businesses[0];

  const currentService =
    (currentBiz?.services && currentBiz.services.find((s) => s.id === selectedServiceId)) ||
    (currentBiz?.services && currentBiz.services[0]);

  const currentCounter =
    (currentBiz?.counters && currentBiz.counters.find((c) => c.id === selectedCounterId)) ||
    (currentBiz?.counters && currentBiz.counters[0]);

  const isPaidService =
    Number(currentService?.feeAmount || 0) > 0 && currentService?.feeType !== 'free';

  // Fetch real IST slot availability when scheduled booking is selected
  useEffect(() => {
    if (!isOpen || step !== 4 || timingMode !== 'scheduled' || !currentBiz?.id || !currentService?.id) {
      return;
    }
    let cancelled = false;
    setSlotsLoading(true);
    fetchServiceSlotsApi(currentBiz.id, currentService.id, scheduledDateKey)
      .then((res) => {
        if (cancelled) return;
        const list = res?.slots || [];
        setAvailableSlots(list);
        const stillValid = list.some((s) => s.slotId === selectedSlotId && s.available);
        if (!stillValid) {
          const firstAvail = list.find((s) => s.available);
          setSelectedSlotId(firstAvail?.slotId || '');
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setAvailableSlots([]);
          setValidationErrors((prev) => ({
            ...prev,
            slot: err.message || 'Could not load scheduled time slots.',
          }));
        }
      })
      .finally(() => {
        if (!cancelled) setSlotsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, step, timingMode, currentBiz?.id, currentService?.id, scheduledDateKey, selectedSlotId]);

  if (!isOpen) return null;

  // Handle advancing steps 1 to 3
  const handleNext = () => {
    setValidationErrors({});
    if (step === 1) {
      if (!currentBiz) {
        setValidationErrors({ general: 'Please select a business venue.' });
        return;
      }
      setStep(2);
    } else if (step === 2) {
      if (!currentService) {
        setValidationErrors({ general: 'Please select a service desk.' });
        return;
      }
      setStep(3);
    } else if (step === 3) {
      if (!currentCounter) {
        setValidationErrors({ general: 'Please select a service counter.' });
        return;
      }
      setStep(4);
    }
  };

  // Step 4: Validate inputs, call real backend POST /api/bookings, and advance to Step 5
  const handleConfirmAndGenerateTicket = async () => {
    const errors = {};

    if (!currentBiz) {
      errors.general = 'Please select a business venue.';
    }
    if (!currentService) {
      errors.general = 'Please select a service desk.';
    }
    if (!currentCounter) {
      errors.general = 'Please select an available counter.';
    }
    if (!customerName || customerName.trim().length < 2) {
      errors.name = 'Please enter your full name (at least 2 characters).';
    }
    if (!customerPhone || customerPhone.replace(/\D/g, '').length < 7) {
      errors.phone = 'Please enter a valid mobile number (e.g. +91 98765 43210).';
    }
    if (timingMode === 'scheduled' && !selectedSlotId) {
      errors.slot = 'Please pick an available scheduled time slot.';
    }

    if (Object.keys(errors).length > 0) {
      setValidationErrors(errors);
      addToast({
        title: 'Missing Required Information',
        message: errors.slot || 'Please complete all visitor contact fields before confirming.',
        type: 'warning',
      });
      return;
    }

    setValidationErrors({});

    // If visitor is unauthenticated, preserve all selections and redirect to login
    if (!currentUser) {
      savePendingBooking({
        businessId: currentBiz?.id,
        serviceId: currentService?.id,
        counterId: currentCounter?.id,
        timingMode,
        scheduledDateKey,
        selectedSlotId,
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        customerEmail: customerEmail.trim(),
        notes: notes.trim(),
        step: 4,
        returnUrl: window.location.pathname,
        openBooking: true,
      });
      addToast({
        title: 'Sign In Required',
        message: 'Please sign in with email OTP to confirm and generate your digital token.',
        type: 'info',
      });
      handleClose();
      navigate('/login?redirect=booking');
      return;
    }

    if (bookingLockRef.current || isSubmitting || generatedTicket) return;
    bookingLockRef.current = true;
    setIsSubmitting(true);
    setPaymentNotice(null);

    const finalizeSuccessTicket = (ticketDoc, receiptDoc = null) => {
      clearPendingBooking();
      setGeneratedTicket(ticketDoc);
      setPaymentReceipt(receiptDoc);
      setStep(5);
      try {
        confetti({
          particleCount: 85,
          spread: 70,
          origin: { y: 0.55 },
          colors: ['#2563EB', '#14213D', '#EAF2FF'],
        });
      } catch (e) {}
    };

    const bookingPayload = {
      businessId: currentBiz.id,
      serviceId: currentService.id,
      counterId: currentCounter.id,
      bookingType: timingMode,
      dateKey: timingMode === 'scheduled' ? scheduledDateKey : undefined,
      slotId: timingMode === 'scheduled' ? selectedSlotId : undefined,
      name: customerName.trim(),
      phone: customerPhone.trim(),
      email: customerEmail.trim() || currentUser.email,
      notes: notes.trim(),
    };

    // FREE SERVICE: Keep existing direct booking flow untouched
    if (!isPaidService) {
      setPaymentStageLabel('CONFIRMING BOOKING...');
      try {
        const newPass = await bookToken(bookingPayload);
        if (newPass && newPass.id) {
          finalizeSuccessTicket(newPass, null);
        } else {
          throw new Error('Failed to generate ticket token.');
        }
      } catch (err) {
        setValidationErrors({
          general: err.message || 'Booking confirmation failed. Please try again.',
        });
        addToast({
          title: err.status === 409 ? 'Duplicate or Unavailable Booking' : 'Booking Error',
          message: err.message || 'Could not confirm booking.',
          type: 'error',
        });
      } finally {
        bookingLockRef.current = false;
        setIsSubmitting(false);
        setPaymentStageLabel('');
      }
      return;
    }

    // PAID SERVICE: Create backend order -> launch Demo Checkout (dev opt-in) or Razorpay Checkout -> confirm
    try {
      setPaymentStageLabel('CREATING PAYMENT ORDER...');
      const orderResponse = await createPaymentOrderApi({
        businessId: bookingPayload.businessId,
        serviceId: bookingPayload.serviceId,
        counterId: bookingPayload.counterId,
        bookingType: bookingPayload.bookingType,
        dateKey: bookingPayload.dateKey,
        slotId: bookingPayload.slotId,
        customerName: bookingPayload.name,
        customerPhone: bookingPayload.phone,
        customerEmail: bookingPayload.email,
        notes: bookingPayload.notes,
      });

      const order = orderResponse?.order;
      if (!order?.orderId) {
        throw new Error('Payment gateway order details could not be initialized.');
      }

      if (order.mode === 'demo') {
        setDemoOrder(order);
        setDemoMethod('upi');
        bookingLockRef.current = false;
        setIsSubmitting(false);
        setPaymentStageLabel('');
        return;
      }

      if (!order.keyId) {
        throw new Error('Razorpay checkout key is unavailable.');
      }

      const RazorpayCtor = await loadRazorpayCheckout();

      setPaymentStageLabel('WAITING FOR CHECKOUT...');
      let checkoutHandled = false;

      const rzp = new RazorpayCtor({
        key: order.keyId,
        amount: order.amountPaise,
        currency: order.currency || 'INR',
        name: 'QueueLess',
        description: `${order.businessName} – ${order.serviceName}`,
        order_id: order.orderId,
        prefill: order.prefill || {
          name: bookingPayload.name,
          email: bookingPayload.email,
          contact: bookingPayload.phone,
        },
        notes: {
          receiptNumber: order.receiptNumber,
        },
        theme: {
          color: '#2563EB',
        },
        handler: async (rzpResponse) => {
          checkoutHandled = true;
          setPaymentStageLabel('VERIFYING PAYMENT...');
          try {
            const confirmed = await confirmPaidBooking({
              razorpay_order_id: rzpResponse?.razorpay_order_id || order.orderId,
              razorpay_payment_id: rzpResponse?.razorpay_payment_id,
              razorpay_signature: rzpResponse?.razorpay_signature,
            });
            if (confirmed?.booking?.id) {
              finalizeSuccessTicket(confirmed.booking, confirmed.payment || null);
            } else {
              throw new Error('Payment succeeded, but booking details could not be loaded.');
            }
          } catch (verifyErr) {
            refreshMyPayments();
            setPaymentNotice({
              type: 'error',
              title: verifyErr.refundRequired
                ? 'Booking Conflict – Payment Flagged for Refund'
                : 'Payment Verification Failed',
              message:
                verifyErr.message ||
                'Payment verification did not complete. Your booking was not confirmed.',
            });
            addToast({
              title: verifyErr.refundRequired ? 'Refund Recorded' : 'Verification Failed',
              message: verifyErr.message || 'Could not verify payment.',
              type: 'error',
            });
          } finally {
            bookingLockRef.current = false;
            setIsSubmitting(false);
            setPaymentStageLabel('');
          }
        },
        modal: {
          ondismiss: () => {
            if (checkoutHandled) return;
            checkoutHandled = true;
            markPaymentFailedApi(order.orderId, {
              status: 'cancelled',
              reason: 'Customer closed Razorpay checkout before completing payment.',
            })
              .catch(() => {})
              .finally(() => {
                refreshMyPayments();
              });
            setPaymentNotice({
              type: 'warning',
              title: 'Payment Cancelled',
              message:
                'Checkout was closed before payment completed. No booking or token was created—you can retry whenever ready.',
            });
            addToast({
              title: 'Payment Cancelled',
              message: 'No booking was confirmed.',
              type: 'warning',
            });
            bookingLockRef.current = false;
            setIsSubmitting(false);
            setPaymentStageLabel('');
          },
        },
      });

      rzp.on('payment.failed', (failedEvent) => {
        if (checkoutHandled) return;
        checkoutHandled = true;
        const errInfo = failedEvent?.error || {};
        markPaymentFailedApi(order.orderId, {
          status: 'failed',
          code: errInfo.code || 'PAYMENT_FAILED',
          description: errInfo.description || errInfo.reason || 'Payment failed during checkout.',
        })
          .catch(() => {})
          .finally(() => {
            refreshMyPayments();
          });
        const failureMsg =
          errInfo.description || 'Your payment failed. Please retry or choose another payment method.';
        setPaymentNotice({
          type: 'error',
          title: 'Payment Failed',
          message: `${failureMsg} No booking or token was created.`,
        });
        addToast({
          title: 'Payment Failed',
          message: failureMsg,
          type: 'error',
        });
        bookingLockRef.current = false;
        setIsSubmitting(false);
        setPaymentStageLabel('');
      });

      rzp.open();
    } catch (err) {
      setPaymentNotice({
        type: 'error',
        title: err.status === 409 ? 'Booking Unavailable' : 'Checkout Unavailable',
        message: err.message || 'Unable to start Razorpay checkout. Please try again.',
      });
      addToast({
        title: err.status === 409 ? 'Duplicate or Unavailable Booking' : 'Payment Initialization Error',
        message: err.message || 'Could not open Razorpay Checkout.',
        type: 'error',
      });
      bookingLockRef.current = false;
      setIsSubmitting(false);
      setPaymentStageLabel('');
    }
  };

  const handleConfirmDemoPayment = async () => {
    if (!demoOrder?.orderId || bookingLockRef.current || isSubmitting) return;
    bookingLockRef.current = true;
    setIsSubmitting(true);
    setPaymentNotice(null);
    setPaymentStageLabel('CONFIRMING DEMO PAYMENT...');
    try {
      const confirmed = await confirmDemoPaidBooking({
        orderId: demoOrder.orderId,
        paymentMethod: demoMethod,
      });
      if (confirmed?.booking?.id) {
        setDemoOrder(null);
        clearPendingBooking();
        setGeneratedTicket(confirmed.booking);
        setPaymentReceipt(confirmed.payment || null);
        setStep(5);
        try {
          confetti({
            particleCount: 85,
            spread: 70,
            origin: { y: 0.55 },
            colors: ['#2563EB', '#14213D', '#EAF2FF'],
          });
        } catch (e) {}
      } else {
        throw new Error('Payment succeeded, but booking details could not be loaded.');
      }
    } catch (err) {
      refreshMyPayments();
      setDemoOrder(null);
      setPaymentNotice({
        type: 'error',
        title: err.refundRequired
          ? 'Booking Conflict – Demo Payment Marked Refund Required'
          : 'Demo Payment Failed',
        message: err.message || 'Could not confirm demo payment.',
      });
      addToast({
        title: err.refundRequired ? 'Refund Recorded' : 'Payment Failed',
        message: err.message || 'Demo payment could not complete.',
        type: 'error',
      });
    } finally {
      bookingLockRef.current = false;
      setIsSubmitting(false);
      setPaymentStageLabel('');
    }
  };

  const handleFailOrCancelDemoPayment = async (outcome) => {
    if (!demoOrder?.orderId || bookingLockRef.current || isSubmitting) return;
    bookingLockRef.current = true;
    setIsSubmitting(true);
    setPaymentStageLabel(outcome === 'cancelled' ? 'CANCELLING CHECKOUT...' : 'RECORDING FAILURE...');
    try {
      await markPaymentFailedApi(demoOrder.orderId, {
        status: outcome === 'cancelled' ? 'cancelled' : 'failed',
        code: outcome === 'cancelled' ? 'DEMO_USER_CANCELLED' : 'DEMO_SIMULATED_FAILURE',
        description:
          outcome === 'cancelled'
            ? 'Customer cancelled Demo Checkout before completion.'
            : 'Simulated payment failure in Demo Checkout.',
      });
    } catch {
      // Fall through cleanly to UI notice and payments sync
    } finally {
      refreshMyPayments();
      setDemoOrder(null);
      setPaymentNotice({
        type: outcome === 'cancelled' ? 'warning' : 'error',
        title: outcome === 'cancelled' ? 'Payment Cancelled' : 'Payment Failed',
        message:
          outcome === 'cancelled'
            ? 'Demo checkout was cancelled and saved to your payment history. No token was created.'
            : 'Simulated payment failure recorded in MongoDB. No token was created—you may retry.',
      });
      addToast({
        title: outcome === 'cancelled' ? 'Payment Cancelled' : 'Payment Failed',
        message: 'No booking was confirmed.',
        type: outcome === 'cancelled' ? 'warning' : 'error',
      });
      bookingLockRef.current = false;
      setIsSubmitting(false);
      setPaymentStageLabel('');
    }
  };

  const handleBack = () => {
    if (isSubmitting) return;
    setValidationErrors({});
    setPaymentNotice(null);
    setDemoOrder(null);
    if (step > 1 && step <= 4) {
      setStep(step - 1);
    }
  };

  const handleClose = () => {
    if (isSubmitting) return;
    setStep(1);
    setGeneratedTicket(null);
    setPaymentReceipt(null);
    setPaymentNotice(null);
    setPaymentStageLabel('');
    setDemoOrder(null);
    setDemoMethod('upi');
    setValidationErrors({});
    setIsSubmitting(false);
    onClose();
  };

  const handleViewMyTicket = () => {
    const tokenCode = generatedTicket?.tokenCode || generatedTicket?.id;
    handleClose();
    if (tokenCode) {
      navigate(`/track?id=${tokenCode}`);
    } else {
      navigate('/track');
    }
  };

  const handleBackToDashboard = () => {
    handleClose();
    navigate('/user/dashboard');
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
      {/* Backdrop */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={step === 5 || isSubmitting ? undefined : handleClose}
        className="fixed inset-0 bg-[#14213D]/55 backdrop-blur-sm"
      />

      {/* Modal Container */}
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 12 }}
        transition={{ duration: 0.2 }}
        onClick={(e) => e.stopPropagation()}
        className="relative bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-xl w-full z-10 overflow-hidden my-4 sm:my-8"
      >
        {/* Top Header */}
        <div className="p-5 sm:p-6 pb-4 border-b border-slate-100 flex items-center justify-between bg-white">
          <div>
            <div className="flex items-center gap-2">
              <span className={`w-2 h-2 rounded-full ${step === 5 ? 'bg-emerald-500' : 'bg-[#2563EB]'}`}></span>
              <span className="text-[11px] font-bold text-[#2563EB] uppercase tracking-wider">
                {step === 5 ? 'Booking Confirmed • Step 5 of 5' : `Step ${step} of 5 • Digital Token Booking`}
              </span>
            </div>
            <h3 className="text-xl sm:text-2xl font-display font-bold text-[#14213D] mt-1">
              {step === 1 && 'Select Business & Location'}
              {step === 2 && 'Select Desired Service'}
              {step === 3 && 'Select Available Counter'}
              {step === 4 && 'Visitor Details & Confirmation'}
              {step === 5 && 'Official Digital Token Pass'}
            </h3>
          </div>

          <button
            onClick={handleClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
            title="Close modal"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 5-Step Progress Bar */}
        <div className="px-6 pt-3 bg-white">
          <div className="grid grid-cols-5 gap-2">
            {[1, 2, 3, 4, 5].map((s) => (
              <div
                key={s}
                className={`h-1.5 rounded-full transition-all duration-300 ${
                  step >= s ? 'bg-[#2563EB]' : 'bg-slate-100'
                }`}
              />
            ))}
          </div>
        </div>

        {/* General Error Banner */}
        {validationErrors.general && (
          <div className="mx-6 mt-4 p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{validationErrors.general}</span>
          </div>
        )}

        {/* Modal Body */}
        <div className="p-5 sm:p-6 max-h-[72vh] overflow-y-auto">
          {/* STEP 1: Select Business Venue */}
          {step === 1 && (
            <div className="space-y-4">
              <label className="text-xs font-bold text-[#14213D] uppercase tracking-wider block">
                Choose Registered Business Venue
              </label>
              <div className="space-y-2.5">
                {businesses.map((biz) => (
                  <div
                    key={biz.id}
                    onClick={() => {
                      setSelectedBizId(biz.id);
                      if (biz.services && biz.services[0]) setSelectedServiceId(biz.services[0].id);
                      if (biz.counters && biz.counters[0]) setSelectedCounterId(biz.counters[0].id);
                    }}
                    className={`p-3.5 rounded-2xl border cursor-pointer transition-all flex items-center justify-between gap-3 ${
                      selectedBizId === biz.id
                        ? 'border-[#2563EB] bg-[#EAF2FF]/40 shadow-sm ring-2 ring-[#2563EB]/20'
                        : 'border-ql-border hover:border-gray-300 bg-white'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <img
                        src={biz.image}
                        alt={biz.name}
                        className="w-12 h-12 rounded-xl object-cover ring-1 ring-ql-border flex-shrink-0"
                      />
                      <div>
                        <h4 className="text-xs font-bold text-[#14213D]">{biz.name}</h4>
                        <span className="text-[10px] text-ql-purple font-semibold bg-white px-2 py-0.5 rounded-md border border-[#2563EB]/15 inline-block mt-0.5">
                          {biz.categoryLabel}
                        </span>
                        <p className="text-[10px] text-ql-muted mt-0.5 truncate max-w-[200px]">
                          {biz.address}
                        </p>
                      </div>
                    </div>

                    <div className="text-right flex-shrink-0">
                      <span className="text-xs font-extrabold text-[#2563EB] block">
                        ~{biz.avgWaitMin}m wait
                      </span>
                      <span className="text-[10px] text-[#64748B]">
                        {biz.currentQueueCount} in line
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* STEP 2: Select Service Desk */}
          {step === 2 && currentBiz && (
            <div className="space-y-4">
              <div className="p-3.5 rounded-2xl bg-[#F7F9FC] border border-ql-border flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-bold text-[#64748B] uppercase">Selected Venue:</span>
                  <p className="text-xs font-bold text-[#14213D]">{currentBiz.name}</p>
                </div>
                <span className="text-[10px] font-bold text-[#2563EB] bg-[#EAF2FF] px-2.5 py-1 rounded-full">
                  {currentBiz.categoryLabel}
                </span>
              </div>

              <label className="text-xs font-bold text-[#14213D] uppercase tracking-wider block">
                Select Service Desk
              </label>

              <div className="space-y-2.5">
                {currentBiz.services && currentBiz.services.length > 0 ? (
                  currentBiz.services.map((srv) => (
                    <div
                      key={srv.id}
                      onClick={() => setSelectedServiceId(srv.id)}
                      className={`p-4 rounded-2xl border cursor-pointer transition-all ${
                        selectedServiceId === srv.id
                          ? 'border-[#2563EB] bg-[#EAF2FF]/40 shadow-sm ring-2 ring-[#2563EB]/20'
                          : 'border-ql-border hover:border-gray-300 bg-white'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <h4 className="text-xs font-bold text-[#14213D]">{srv.name}</h4>
                        <span className="text-xs font-mono font-bold text-[#2563EB]">{srv.fee}</span>
                      </div>
                      <p className="text-[11px] text-[#64748B] mt-1">{srv.desc}</p>
                      <div className="mt-2.5 flex items-center gap-2">
                        <span className="text-[10px] bg-white px-2 py-0.5 rounded-md text-ql-navy font-semibold border border-gray-200">
                          Est. Duration: {srv.duration}
                        </span>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-[#64748B]">No specific services listed. General desk will be selected.</p>
                )}
              </div>
            </div>
          )}

          {/* STEP 3: Select Counter */}
          {step === 3 && currentBiz && (
            <div className="space-y-4">
              <div className="p-3.5 rounded-2xl bg-[#F7F9FC] border border-ql-border">
                <span className="text-[10px] font-bold text-[#64748B] uppercase">Service:</span>
                <p className="text-xs font-bold text-[#14213D]">{currentService?.name}</p>
              </div>

              <label className="text-xs font-bold text-[#14213D] uppercase tracking-wider block">
                Select Available Service Counter
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {currentBiz.counters && currentBiz.counters.length > 0 ? (
                  currentBiz.counters.map((c) => (
                    <div
                      key={c.id}
                      onClick={() => setSelectedCounterId(c.id)}
                      className={`p-4 rounded-2xl border cursor-pointer transition-all flex flex-col justify-between ${
                        selectedCounterId === c.id
                          ? 'border-[#2563EB] bg-[#2563EB] text-white shadow-soft ring-2 ring-[#2563EB]/30'
                          : 'border-ql-border hover:border-gray-300 bg-[#F7F9FC]'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-black">{c.name}</span>
                          <span
                            className={`text-[9px] font-bold uppercase px-2 py-0.5 rounded-full ${
                              selectedCounterId === c.id
                                ? 'bg-white/20 text-white'
                                : 'bg-emerald-100 text-emerald-800'
                            }`}
                          >
                            {c.status}
                          </span>
                        </div>
                        <p
                          className={`text-xs mt-1.5 font-semibold ${
                            selectedCounterId === c.id ? 'text-slate-100' : 'text-[#14213D]'
                          }`}
                        >
                          {c.service}
                        </p>
                      </div>

                      <span
                        className={`text-[10px] mt-3 block ${
                          selectedCounterId === c.id ? 'text-[#EAF2FF]' : 'text-gray-500'
                        }`}
                      >
                        Staff on duty: {c.staff}
                      </span>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-[#64748B]">Default Counter 1 will be automatically assigned.</p>
                )}
              </div>
            </div>
          )}

          {/* STEP 4: Visitor Contact Details & Timing Confirmation */}
          {step === 4 && (
            <div className="space-y-5">
              {/* Timing Mode Selection */}
              <div>
                <label className="text-xs font-bold text-[#14213D] uppercase tracking-wider block mb-2">
                  Booking Type (Asia/Kolkata IST)
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div
                    onClick={() => {
                      setTimingMode('walk_in');
                      setValidationErrors((prev) => ({ ...prev, slot: undefined }));
                    }}
                    className={`p-4 rounded-2xl border cursor-pointer transition-all ${
                      timingMode === 'walk_in'
                        ? 'border-[#2563EB] bg-[#EAF2FF]/40 shadow-sm ring-2 ring-[#2563EB]/20'
                        : 'border-ql-border bg-white'
                    }`}
                  >
                    <span className="text-xs font-black text-[#14213D] block">⚡ Walk-In Live Queue</span>
                    <span className="text-[11px] text-[#64748B] block mt-1">Takes next immediate queue token</span>
                    <span className="text-[10px] font-bold text-ql-purple bg-white px-2 py-0.5 rounded-full inline-block mt-2 border border-[#2563EB]/25">
                      Est. Wait ~{currentService?.estimatedWaitMin || currentBiz?.avgWaitMin || 12} mins
                    </span>
                  </div>

                  <div
                    onClick={() => setTimingMode('scheduled')}
                    className={`p-4 rounded-2xl border cursor-pointer transition-all ${
                      timingMode === 'scheduled'
                        ? 'border-[#2563EB] bg-[#EAF2FF]/40 shadow-sm ring-2 ring-[#2563EB]/20'
                        : 'border-ql-border bg-white'
                    }`}
                  >
                    <span className="text-xs font-black text-[#14213D] block">📅 Scheduled Time Slot</span>
                    <span className="text-[11px] text-[#64748B] block mt-1">Reserve a specific date & IST window</span>
                    <span className="text-[10px] font-bold text-ql-navy bg-white px-2 py-0.5 rounded-full inline-block mt-2 border border-gray-200">
                      Capacity Verified Live
                    </span>
                  </div>
                </div>
              </div>

              {/* Dynamic IST Date & Time Slot Picker for Scheduled Bookings */}
              {timingMode === 'scheduled' && (
                <div className="p-4 rounded-2xl bg-[#F7F9FC] border border-slate-200 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <label className="text-xs font-bold text-[#14213D] flex items-center gap-1.5">
                      <Calendar className="w-4 h-4 text-[#2563EB]" />
                      <span>Select Appointment Date (IST)</span>
                    </label>
                    <select
                      value={scheduledDateKey}
                      onChange={(e) => setScheduledDateKey(e.target.value)}
                      className="h-9 px-3 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-[#14213D] outline-none focus:border-[#2563EB]"
                    >
                      {istDateOptions.map((opt) => (
                        <option key={opt.key} value={opt.key}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <span className="text-[11px] font-semibold text-slate-600 block mb-2">
                      Available IST Time Slots:
                    </span>
                    {slotsLoading ? (
                      <div className="py-4 text-center text-xs text-slate-500">
                        Checking live slot capacity...
                      </div>
                    ) : availableSlots.length === 0 ? (
                      <div className="py-3 text-xs text-rose-600 font-medium">
                        No scheduled slots available for this date.
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-40 overflow-y-auto pr-1">
                        {availableSlots.map((slot) => {
                          const isSelected = selectedSlotId === slot.slotId;
                          return (
                            <button
                              key={slot.slotId}
                              type="button"
                              disabled={!slot.available}
                              onClick={() => setSelectedSlotId(slot.slotId)}
                              className={`px-3 py-2 rounded-xl border text-left transition-all text-[11px] flex items-center justify-between ${
                                !slot.available
                                  ? 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed line-through'
                                  : isSelected
                                  ? 'bg-[#2563EB] border-[#2563EB] text-white font-bold shadow-sm'
                                  : 'bg-white border-slate-200 hover:border-[#2563EB]/50 text-[#14213D]'
                              }`}
                            >
                              <span className="truncate">{slot.label}</span>
                              <span
                                className={`text-[10px] font-bold ml-2 flex-shrink-0 ${
                                  !slot.available
                                    ? 'text-slate-400'
                                    : isSelected
                                    ? 'text-[#EAF2FF]'
                                    : 'text-emerald-600'
                                }`}
                              >
                                {slot.isPast
                                  ? 'Passed'
                                  : slot.remainingCapacity === 0
                                  ? 'Full'
                                  : `${slot.remainingCapacity} left`}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                    {validationErrors.slot && (
                      <p className="text-xs text-rose-600 font-medium mt-1.5 flex items-center gap-1">
                        <AlertCircle className="w-3.5 h-3.5" /> {validationErrors.slot}
                      </p>
                    )}
                  </div>
                </div>
              )}

              {/* Visitor Contact Fields */}
              <div className="space-y-3.5 pt-1">
                <div>
                  <label className="ql-label">
                    Visitor Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="e.g. Aarav Sharma"
                    className={`ql-input ${
                      validationErrors.name ? 'border-rose-400 bg-rose-50/40' : ''
                    }`}
                  />
                  {validationErrors.name && (
                    <p className="text-xs text-rose-600 font-medium mt-1 flex items-center gap-1">
                      <AlertCircle className="w-3.5 h-3.5" /> {validationErrors.name}
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="ql-label">
                      Mobile Phone (for Alerts) *
                    </label>
                    <input
                      type="tel"
                      required
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="+91 98765 43210"
                      className={`ql-input ${
                        validationErrors.phone ? 'border-rose-400 bg-rose-50/40' : ''
                      }`}
                    />
                    {validationErrors.phone && (
                      <p className="text-xs text-rose-600 font-medium mt-1 flex items-center gap-1">
                        <AlertCircle className="w-3.5 h-3.5" /> {validationErrors.phone}
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="ql-label">
                      Email Address
                    </label>
                    <input
                      type="email"
                      value={customerEmail}
                      onChange={(e) => setCustomerEmail(e.target.value)}
                      placeholder="name@example.com"
                      className="ql-input"
                    />
                  </div>
                </div>

                <div>
                  <label className="ql-label">
                    Special Notes or Reason for Visit (Optional)
                  </label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="e.g. Need routine follow-up review..."
                    className="ql-input"
                  />
                </div>
              </div>

              {/* Booking Summary Box */}
              <div className="p-4 rounded-2xl bg-[#F7F9FC] border border-ql-border space-y-1.5 text-xs">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#2563EB] block">
                  Reservation Summary
                </span>
                <div className="flex justify-between text-[#14213D]">
                  <span>Venue:</span>
                  <strong className="font-bold">{currentBiz?.name}</strong>
                </div>
                <div className="flex justify-between text-[#14213D]">
                  <span>Service:</span>
                  <span className="font-semibold">{currentService?.name}</span>
                </div>
                <div className="flex justify-between text-[#14213D]">
                  <span>Counter & Fee:</span>
                  <span className="font-semibold">
                    {currentCounter?.name} • <strong className="text-[#2563EB]">{currentService?.fee}</strong>
                  </span>
                </div>
                <div className="pt-2 mt-1 border-t border-slate-200/70 flex items-center justify-between gap-2 text-[11px]">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-slate-600">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#2563EB]" />
                    <span>
                      {isPaidService
                        ? 'Razorpay Checkout (UPI, Cards, Net Banking)'
                        : 'Free Service — Direct Token Confirmation'}
                    </span>
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      isPaidService
                        ? 'bg-[#EAF2FF] text-[#2563EB]'
                        : 'bg-emerald-50 text-emerald-700'
                    }`}
                  >
                    {isPaidService ? 'Payment Required' : 'Free'}
                  </span>
                </div>
              </div>

              {paymentNotice && (
                <div
                  className={`p-3.5 rounded-2xl border text-xs flex items-start gap-2.5 ${
                    paymentNotice.type === 'warning'
                      ? 'bg-amber-50 border-amber-200 text-amber-900'
                      : 'bg-rose-50 border-rose-200 text-rose-800'
                  }`}
                >
                  <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold">{paymentNotice.title}</p>
                    <p className="mt-0.5 text-[11px] leading-relaxed">{paymentNotice.message}</p>
                  </div>
                </div>
              )}

              {/* Explicit Development Demo Payment Checkout Card (persists real MongoDB Payment + Booking) */}
              {demoOrder && (
                <div className="p-4 sm:p-5 rounded-2xl border-2 border-[#2563EB]/30 bg-[#EAF2FF]/45 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#2563EB] text-white text-[10px] font-bold uppercase tracking-wider">
                        Development Demo Checkout
                      </span>
                      <h4 className="text-sm font-extrabold text-[#14213D] mt-1">
                        Confirm Payment of {demoOrder.amountFormatted}
                      </h4>
                      <p className="text-[11px] text-slate-600 font-mono">
                        Order: {demoOrder.orderId} • Receipt: {demoOrder.receiptNumber}
                      </p>
                    </div>
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-[#14213D] block mb-2">
                      Select Demo Payment Method
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        { key: 'upi', label: 'UPI' },
                        { key: 'card', label: 'Debit / Credit Card' },
                        { key: 'netbanking', label: 'Net Banking' },
                      ].map((m) => (
                        <button
                          key={m.key}
                          type="button"
                          disabled={isSubmitting}
                          onClick={() => setDemoMethod(m.key)}
                          className={`py-2 px-2.5 rounded-xl text-xs font-bold border transition ${
                            demoMethod === m.key
                              ? 'bg-[#2563EB] text-white border-[#2563EB] shadow-xs'
                              : 'bg-white text-[#14213D] border-slate-200 hover:border-[#2563EB]/40'
                          }`}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={handleConfirmDemoPayment}
                      className="flex-1 min-w-[160px] py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-extrabold uppercase tracking-wider transition shadow-xs"
                    >
                      {isSubmitting ? paymentStageLabel || 'CONFIRMING...' : `Pay ${demoOrder.amountFormatted} Now`}
                    </button>
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => handleFailOrCancelDemoPayment('failed')}
                      className="py-2.5 px-3 rounded-xl border border-rose-200 bg-white hover:bg-rose-50 disabled:opacity-60 text-rose-700 text-xs font-bold transition"
                    >
                      Simulate Fail
                    </button>
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => handleFailOrCancelDemoPayment('cancelled')}
                      className="py-2.5 px-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-60 text-slate-700 text-xs font-bold transition"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* STEP 5: Booking Confirmed & Complete Digital Token Ticket */}
          {step === 5 && generatedTicket && (
            <div className="space-y-5">
              {/* Success Confirmation Header */}
              <div className="p-4 sm:p-5 rounded-3xl bg-emerald-50/90 border border-emerald-200 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center flex-shrink-0 ring-4 ring-emerald-200/50">
                    <CheckCircle2 className="w-7 h-7" />
                  </div>
                  <div>
                    <span className="text-[10px] font-bold tracking-wider uppercase text-emerald-800 bg-emerald-100/80 px-2.5 py-0.5 rounded-full inline-block">
                      Booking Status: {generatedTicket.status || 'Confirmed'}
                    </span>
                    <h2 className="text-xl sm:text-2xl font-display font-black text-[#14213D] mt-1">
                      Booking Confirmed!
                    </h2>
                    <p className="text-xs text-[#64748B]">
                      Your digital token ticket is active and saved to your account.
                    </p>
                  </div>
                </div>
              </div>

              {/* The Official Digital Token Ticket Card */}
              <div className="bg-white rounded-3xl border border-ql-border shadow-soft-lg overflow-hidden">
                {/* Ticket Top Banner */}
                <div className="bg-gradient-to-r from-[#EAF2FF] via-[#F7F9FC] to-[#EAF2FF] p-6 pb-5 border-b border-gray-100">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-black uppercase tracking-wider text-[#2563EB] bg-white px-3 py-1 rounded-full shadow-sm">
                      {generatedTicket.bookingType === 'scheduled' ? 'Scheduled Pass' : 'Walk-In Pass'}
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-xs font-mono font-black text-emerald-800 bg-emerald-100/90 px-3 py-1 rounded-full">
                      <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                      {(generatedTicket.status || 'Confirmed').toUpperCase()}
                    </span>
                  </div>

                  <div className="mt-4 flex flex-col sm:flex-row sm:items-baseline justify-between gap-3">
                    <div>
                      <p className="text-[10px] font-bold uppercase text-[#64748B] tracking-wider">
                        Unique Token Number
                      </p>
                      <h2 className="font-mono text-3xl sm:text-4xl font-black text-[#14213D] tracking-tight">
                        {generatedTicket.tokenCode || generatedTicket.id}
                      </h2>
                      <p className="text-xs font-bold text-[#2563EB] mt-0.5">
                        {generatedTicket.businessName}
                      </p>
                    </div>

                    <div className="sm:text-right">
                      <span className="text-[10px] uppercase font-bold text-[#64748B] block">
                        Assigned Counter
                      </span>
                      <span className="text-base font-black text-[#14213D] bg-white px-3 py-1 rounded-xl shadow-sm border border-gray-200 inline-block mt-0.5">
                        {generatedTicket.counterNumber}
                      </span>
                      <span className="text-[10px] text-gray-500 block mt-0.5">
                        Fee: {generatedTicket.feeFormatted || 'Free'} • {generatedTicket.staffName}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Perforation Cutouts */}
                <div className="relative h-4 bg-white flex items-center justify-between">
                  <div className="w-5 h-5 rounded-full bg-[#F7F9FC] -ml-2.5 border-r border-gray-200"></div>
                  <div className="flex-1 border-b-2 border-dashed border-gray-200 mx-2"></div>
                  <div className="w-5 h-5 rounded-full bg-[#F7F9FC] -mr-2.5 border-l border-gray-200"></div>
                </div>

                {/* Ticket Details Grid */}
                <div className="p-6 pt-3 space-y-4 text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="p-3 bg-[#F7F9FC] rounded-xl border border-ql-border">
                      <span className="text-[10px] text-[#64748B] block uppercase font-bold">
                        Customer Name
                      </span>
                      <span className="font-bold text-[#14213D] block mt-0.5 text-sm">
                        {generatedTicket.customerName}
                      </span>
                    </div>

                    <div className="p-3 bg-[#F7F9FC] rounded-xl border border-ql-border">
                      <span className="text-[10px] text-[#64748B] block uppercase font-bold">
                        Service Name
                      </span>
                      <span className="font-bold text-[#14213D] block mt-0.5 truncate">
                        {generatedTicket.serviceName}
                      </span>
                    </div>

                    <div className="p-3 bg-[#F7F9FC] rounded-xl border border-ql-border">
                      <span className="text-[10px] text-[#64748B] block uppercase font-bold">
                        Booking Slot (IST)
                      </span>
                      <span className="font-bold text-[#14213D] block mt-0.5">
                        {generatedTicket.bookingDate ? `${generatedTicket.bookingDate} • ` : ''}
                        {generatedTicket.slotTime || generatedTicket.bookedAt}
                      </span>
                    </div>

                    <div className="p-3 bg-[#F7F9FC] rounded-xl border border-ql-border">
                      <span className="text-[10px] text-[#64748B] block uppercase font-bold">
                        Estimated Waiting Time
                      </span>
                      <span className="font-bold text-[#2563EB] block mt-0.5 text-sm">
                        ~{generatedTicket.estimatedWaitMin} mins
                      </span>
                    </div>

                    <div className="p-3 bg-[#F7F9FC] rounded-xl border border-ql-border">
                      <span className="text-[10px] text-[#64748B] block uppercase font-bold">
                        Current Serving Token
                      </span>
                      <span className="font-bold text-[#14213D] block mt-0.5">
                        {generatedTicket.currentServing}
                      </span>
                    </div>

                    <div className="p-3 bg-[#F7F9FC] rounded-xl border border-ql-border">
                      <span className="text-[10px] text-[#64748B] block uppercase font-bold">
                        People Ahead in Line
                      </span>
                      <span className="font-bold text-[#14213D] block mt-0.5">
                        {generatedTicket.peopleAhead} {generatedTicket.peopleAhead === 1 ? 'person' : 'people'} ahead
                      </span>
                    </div>
                  </div>

                  {/* Real Scannable QR Code */}
                  <div className="p-4 rounded-2xl bg-[#F7F9FC] border border-ql-border flex flex-col items-center justify-center text-center">
                    <div className="p-3 bg-white rounded-2xl shadow-sm border border-gray-200">
                      <QRCodeSVG
                        value={generatedTicket.qrCodeData || generatedTicket.tokenCode}
                        size={135}
                        level="H"
                        includeMargin={true}
                        fgColor="#14213D"
                      />
                    </div>
                    <span className="text-xs font-bold text-[#14213D] mt-2.5">
                      Touchless Entrance Kiosk QR Pass
                    </span>
                    <span className="text-[10px] text-[#64748B] mt-0.5">
                      Signed one-time arrival code (zero personal info exposed).
                    </span>
                  </div>

                  {/* Print utility */}
                  <div className="flex items-center justify-end">
                    <button
                      onClick={handlePrint}
                      className="px-3.5 py-1.5 rounded-xl bg-gray-50 hover:bg-gray-100 text-[11px] font-bold text-[#14213D] border border-gray-200 flex items-center gap-1.5 transition-colors"
                    >
                      <Printer className="w-3.5 h-3.5 text-gray-500" />
                      <span>Print Ticket Pass</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Verified Razorpay Payment Receipt Card (Paid Services) */}
              {(paymentReceipt || generatedTicket.paymentStatus === 'paid') && (
                <div className="p-4 rounded-2xl bg-[#F7F9FC] border border-emerald-200/80 space-y-2.5 text-xs">
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200/70">
                    <span className="inline-flex items-center gap-1.5 font-bold text-[#14213D]">
                      <Receipt className="w-4 h-4 text-[#2563EB]" />
                      <span>Payment Receipt</span>
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-emerald-100 text-emerald-800">
                      Paid • Verified
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <span className="text-[10px] uppercase font-semibold text-slate-500 block">
                        Receipt Number
                      </span>
                      <span className="font-mono font-bold text-[#14213D]">
                        {paymentReceipt?.receiptNumber || generatedTicket.bookingRef}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] uppercase font-semibold text-slate-500 block">
                        Amount Paid
                      </span>
                      <span className="font-mono font-bold text-[#2563EB]">
                        {paymentReceipt?.amountFormatted || generatedTicket.amountPaidFormatted}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] uppercase font-semibold text-slate-500 block">
                        Razorpay Payment ID
                      </span>
                      <span className="font-mono text-[11px] font-semibold text-[#14213D] break-all">
                        {paymentReceipt?.razorpayPaymentId || generatedTicket.razorpayPaymentId || 'Verified'}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] uppercase font-semibold text-slate-500 block">
                        Method & Time
                      </span>
                      <span className="font-semibold text-[#14213D]">
                        {paymentReceipt?.paymentMethod
                          ? `${paymentReceipt.paymentMethod.toUpperCase()} • `
                          : ''}
                        {paymentReceipt?.paidAtIST || generatedTicket.paidAtIST || generatedTicket.bookedAt}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {/* Required Action Buttons */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <button
                  type="button"
                  onClick={handleViewMyTicket}
                  className="w-full py-3.5 px-5 rounded-2xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-bold uppercase tracking-wider shadow-soft transition-all flex items-center justify-center gap-2 group"
                >
                  <Ticket className="w-4 h-4 text-[#EAF2FF] transition-transform group-hover:rotate-12" />
                  <span>View My Ticket</span>
                  <ArrowRight className="w-3.5 h-3.5 text-[#EAF2FF] transition-transform group-hover:translate-x-1" />
                </button>

                <button
                  type="button"
                  onClick={handleBackToDashboard}
                  className="w-full py-3.5 px-5 rounded-2xl bg-white border border-ql-border hover:bg-[#F7F9FC] text-[#14213D] text-xs font-bold uppercase tracking-wider shadow-sm transition-all flex items-center justify-center gap-2"
                >
                  <LayoutDashboard className="w-4 h-4 text-[#2563EB]" />
                  <span>Back to Dashboard</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer Controls for Steps 1 - 4 */}
        {step <= 4 && (
          <div className="p-5 sm:p-6 pt-4 border-t border-gray-100 flex items-center justify-between bg-gray-50/80">
            {step > 1 ? (
              <button
                type="button"
                onClick={handleBack}
                className="px-4 py-2.5 rounded-xl border border-gray-200 bg-white text-xs font-bold text-[#14213D] hover:bg-gray-100 flex items-center gap-1 transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Back</span>
              </button>
            ) : (
              <div />
            )}

            {step < 4 ? (
              <button
                type="button"
                onClick={handleNext}
                className="px-6 py-3 rounded-2xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-bold tracking-wider uppercase shadow-soft flex items-center gap-2 transition-all"
              >
                <span>Next Step</span>
                <ChevronRight className="w-4 h-4 text-[#EAF2FF]" />
              </button>
            ) : demoOrder ? (
              <span className="text-[11px] font-semibold text-[#2563EB]">
                Complete or cancel demo checkout above
              </span>
            ) : (
              <button
                type="button"
                disabled={isSubmitting}
                onClick={handleConfirmAndGenerateTicket}
                className="px-7 py-3.5 rounded-2xl bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-60 text-white text-xs font-extrabold tracking-wider uppercase shadow-soft flex items-center gap-2 transition-all hover:scale-[1.02] active:scale-[0.98]"
              >
                {isPaidService ? (
                  <CreditCard className="w-4 h-4 text-[#EAF2FF]" />
                ) : (
                  <Sparkles className="w-4 h-4 text-[#EAF2FF]" />
                )}
                <span>
                  {isSubmitting
                    ? paymentStageLabel || 'PROCESSING...'
                    : isPaidService
                      ? `PAY ${currentService?.fee || ''} & BOOK TOKEN`
                      : 'CONFIRM & GENERATE TICKET'}
                </span>
              </button>
            )}
          </div>
        )}
      </motion.div>
    </div>
  );
};
