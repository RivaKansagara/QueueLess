import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import {
  BUSINESS_CATEGORIES,
  INITIAL_APPROVAL_REQUESTS,
  PLATFORM_METRICS,
} from '../data/mockData';
import { chimePlayer } from '../utils/audioChime';
import {
  AUTH_TOKEN_STORAGE_KEY,
  fetchMeApi,
  logoutApi,
  staffLoginApi,
  fetchCategoriesApi,
  fetchBusinessesApi,
  createBookingApi,
  fetchMyBookingsApi,
  cancelBookingApi,
  postponeBookingApi,
  validateQrCheckInApi,
  fetchCustomerProfileApi,
  updateCustomerProfileApi,
  fetchNotificationsApi,
  markNotificationReadApi,
  markAllNotificationsReadApi,
  verifyPaymentAndBookApi,
  confirmDemoPaymentApi,
  fetchMyPaymentsApi,
} from '../utils/apiClient';
import {
  connectSocket,
  disconnectSocket,
  reconnectSocketWithToken,
} from '../utils/socketClient';

const QueueContext = createContext(null);

export const useQueue = () => {
  const context = useContext(QueueContext);
  if (!context) {
    throw new Error('useQueue must be used within a QueueProvider');
  }
  return context;
};

const ACTIVE_STATUS_SET = new Set(['Confirmed', 'Waiting', 'Near Turn', 'Serving']);

export const QueueProvider = ({ children }) => {
  const [currentUser, setCurrentUser] = useState(() => {
    try {
      const saved = localStorage.getItem('queueless_current_user');
      if (saved) return JSON.parse(saved);
    } catch (e) {
      console.error(e);
    }
    return null;
  });

  const [authLoading, setAuthLoading] = useState(() => {
    try {
      return Boolean(localStorage.getItem(AUTH_TOKEN_STORAGE_KEY));
    } catch {
      return false;
    }
  });

  const [categories, setCategories] = useState(BUSINESS_CATEGORIES);
  const [businesses, setBusinesses] = useState([]);
  const [businessesLoading, setBusinessesLoading] = useState(true);
  const [businessesError, setBusinessesError] = useState('');

  const [tokens, setTokens] = useState([]);
  const [bookingsLoading, setBookingsLoading] = useState(false);
  const [bookingsError, setBookingsError] = useState(null);
  const [bookingSummary, setBookingSummary] = useState({
    total: 0,
    activeCount: 0,
    upcomingScheduledCount: 0,
    completedCount: 0,
    cancelledCount: 0,
  });
  const [activeTokenId, setActiveTokenId] = useState('');

  const [payments, setPayments] = useState([]);
  const [paymentsLoading, setPaymentsLoading] = useState(false);
  const [paymentsError, setPaymentsError] = useState(null);
  const [paymentSummary, setPaymentSummary] = useState({
    totalCount: 0,
    paidCount: 0,
    failedOrCancelledCount: 0,
    totalAmountPaidInr: 0,
    totalAmountPaidFormatted: '₹0.00',
  });

  const [notifications, setNotifications] = useState([]);
  const [unreadNotificationsCount, setUnreadNotificationsCount] = useState(0);
  const [notificationsLoading, setNotificationsLoading] = useState(false);
  const [profileStats, setProfileStats] = useState(null);
  const [socketConnected, setSocketConnected] = useState(false);

  const [approvalRequests, setApprovalRequests] = useState(INITIAL_APPROVAL_REQUESTS);

  const [soundEnabled, setSoundEnabled] = useState(() => {
    try {
      const saved = localStorage.getItem('queueless_sound_enabled');
      return saved !== null ? JSON.parse(saved) : true;
    } catch {
      return true;
    }
  });

  const [soundSettings, setSoundSettings] = useState({
    notifyApproaching: true,
    notifyTurn: true,
    volume: 'high',
  });

  const [toasts, setToasts] = useState([]);
  const soundEnabledRef = useRef(soundEnabled);
  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback(
    (toast) => {
      const id = Date.now().toString() + Math.random().toString(36).substring(2, 5);
      const newToast = { id, type: 'info', duration: 4500, ...toast };
      setToasts((prev) => [...prev, newToast]);
      setTimeout(() => {
        removeToast(id);
      }, newToast.duration);
    },
    [removeToast]
  );

  // Sync currentUser & soundEnabled to localStorage
  useEffect(() => {
    try {
      if (currentUser) {
        localStorage.setItem('queueless_current_user', JSON.stringify(currentUser));
      } else {
        localStorage.removeItem('queueless_current_user');
      }
      localStorage.setItem('queueless_sound_enabled', JSON.stringify(soundEnabled));
    } catch (e) {
      console.error('Storage sync error', e);
    }
  }, [currentUser, soundEnabled]);

  // Load dynamic businesses & categories from MongoDB
  const refreshBusinesses = useCallback(async (params = {}) => {
    try {
      setBusinessesError('');
      const [catRes, bizRes] = await Promise.all([
        fetchCategoriesApi(),
        fetchBusinessesApi(params),
      ]);
      if (catRes?.categories) setCategories(catRes.categories);
      if (bizRes?.businesses) setBusinesses(bizRes.businesses);
    } catch (err) {
      setBusinessesError(err.message || 'Unable to load businesses from server.');
    } finally {
      setBusinessesLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshBusinesses();
  }, [refreshBusinesses]);

  // Verify existing customer JWT on initial mount
  useEffect(() => {
    const token = localStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
    if (!token) {
      setAuthLoading(false);
      return;
    }
    let cancelled = false;
    fetchMeApi(token)
      .then((res) => {
        if (!cancelled && res?.user) {
          setCurrentUser(res.user);
          if (typeof res.user.preferences?.soundEnabled === 'boolean') {
            setSoundEnabled(res.user.preferences.soundEnabled);
          }
        }
      })
      .catch((err) => {
        if (!cancelled && (err.status === 401 || err.status === 403)) {
          localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
          localStorage.removeItem('queueless_current_user');
          setCurrentUser(null);
          setTokens([]);
          setBookingsError(null);
          setPayments([]);
          setPaymentsError(null);
          setPaymentSummary({
            totalCount: 0,
            paidCount: 0,
            failedOrCancelledCount: 0,
            totalAmountPaidInr: 0,
            totalAmountPaidFormatted: '₹0.00',
          });
          setNotifications([]);
          setUnreadNotificationsCount(0);
        }
      })
      .finally(() => {
        if (!cancelled) setAuthLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const refreshMyBookings = useCallback(async () => {
    const token = localStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
    if (!token) return [];
    setBookingsLoading(true);
    setBookingsError(null);
    try {
      const res = await fetchMyBookingsApi();
      const list = res?.bookings || [];
      setTokens(list);
      if (res?.summary) setBookingSummary(res.summary);
      setActiveTokenId((prev) => {
        if (prev && list.some((b) => b.tokenCode === prev || b.id === prev)) return prev;
        const firstActive = list.find((b) => ACTIVE_STATUS_SET.has(b.status));
        return firstActive?.tokenCode || list[0]?.tokenCode || '';
      });
      return list;
    } catch (err) {
      console.warn('Bookings refresh warning:', err.message);
      setBookingsError(err?.message || 'Unable to load your bookings.');
      return [];
    } finally {
      setBookingsLoading(false);
    }
  }, []);

  const refreshMyPayments = useCallback(async () => {
    const token = localStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
    if (!token) return [];
    setPaymentsLoading(true);
    setPaymentsError(null);
    try {
      const res = await fetchMyPaymentsApi();
      const list = res?.payments || [];
      setPayments(list);
      if (res?.summary) {
        setPaymentSummary(res.summary);
      }
      return list;
    } catch (err) {
      console.warn('Payments refresh warning:', err.message);
      setPaymentsError(err?.message || 'Unable to load payment history.');
      return [];
    } finally {
      setPaymentsLoading(false);
    }
  }, []);

  const refreshNotifications = useCallback(async () => {
    const token = localStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
    if (!token) return [];
    setNotificationsLoading(true);
    try {
      const res = await fetchNotificationsApi();
      const list = res?.notifications || [];
      setNotifications(list);
      setUnreadNotificationsCount(Number(res?.unreadCount || 0));
      return list;
    } catch (err) {
      console.warn('Notifications refresh warning:', err.message);
      return [];
    } finally {
      setNotificationsLoading(false);
    }
  }, []);

  const refreshCustomerProfile = useCallback(async () => {
    const token = localStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
    if (!token) return null;
    try {
      const res = await fetchCustomerProfileApi();
      if (res?.user) setCurrentUser(res.user);
      if (res?.stats) setProfileStats(res.stats);
      return res;
    } catch (err) {
      console.warn('Profile refresh warning:', err.message);
      return null;
    }
  }, []);

  const refreshCustomerData = useCallback(async () => {
    await Promise.all([
      refreshMyBookings(),
      refreshMyPayments(),
      refreshNotifications(),
      refreshCustomerProfile(),
      refreshBusinesses(),
    ]);
  }, [refreshMyBookings, refreshMyPayments, refreshNotifications, refreshCustomerProfile, refreshBusinesses]);

  // Fetch customer bookings, notifications & connect Socket.IO when signed in
  useEffect(() => {
    const jwt = localStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
    const isRealCustomer = currentUser?.role === 'customer' && Boolean(jwt);

    if (isRealCustomer) {
      refreshMyBookings();
      refreshMyPayments();
      refreshNotifications();
      refreshCustomerProfile();
    }

    const hasAuthenticatedJwt = Boolean(currentUser && jwt);
    const socket = connectSocket(hasAuthenticatedJwt ? jwt : null);

    const onConnect = () => {
      setSocketConnected(true);
      if (isRealCustomer) {
        refreshMyBookings();
        refreshMyPayments();
        refreshNotifications();
      }
    };
    const onDisconnect = () => setSocketConnected(false);

    const onBookingEvent = (updatedBooking) => {
      if (!updatedBooking?.id) return;
      setTokens((prev) => {
        const exists = prev.some((t) => t.id === updatedBooking.id);
        const nextList = exists
          ? prev.map((t) => (t.id === updatedBooking.id ? updatedBooking : t))
          : [updatedBooking, ...prev];
        return nextList;
      });
      if (updatedBooking.status === 'Near Turn' && soundEnabledRef.current) {
        chimePlayer.playApproachingChime();
      } else if (updatedBooking.status === 'Serving' && soundEnabledRef.current) {
        chimePlayer.playTurnChime();
      }
    };

    const onNotificationNew = (notif) => {
      if (!notif?.id) return;
      setNotifications((prev) => {
        if (prev.some((n) => n.id === notif.id)) return prev;
        return [notif, ...prev];
      });
      setUnreadNotificationsCount((prev) => prev + 1);
      if (soundEnabledRef.current) {
        chimePlayer.playApproachingChime();
      }
      addToast({
        title: notif.title,
        message: notif.message,
        type:
          notif.type === 'booking_cancelled'
            ? 'warning'
            : notif.type === 'turn_approaching' || notif.type === 'serving_now'
            ? 'success'
            : 'info',
      });
    };

    const onQueueUpdated = (summary) => {
      if (!summary?.businessId) return;
      setBusinesses((prev) =>
        prev.map((b) => {
          if (b.id !== summary.businessId && b.slug !== summary.businessId) return b;
          const nextServices = (b.services || []).map((s) =>
            s.id === summary.serviceId
              ? {
                  ...s,
                  activeQueueCount:
                    summary.serviceQueueCount !== undefined
                      ? summary.serviceQueueCount
                      : s.activeQueueCount,
                  currentServing: summary.currentServing || s.currentServing,
                  estimatedWaitMin: summary.avgWaitMin || s.estimatedWaitMin,
                }
              : s
          );
          return {
            ...b,
            currentServing: summary.currentServing || b.currentServing,
            currentQueueCount:
              summary.businessQueueCount !== undefined
                ? summary.businessQueueCount
                : b.currentQueueCount,
            avgWaitMin: summary.avgWaitMin || b.avgWaitMin,
            services: nextServices,
          };
        })
      );
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('booking:created', onBookingEvent);
    socket.on('booking:updated', onBookingEvent);
    socket.on('booking:cancelled', onBookingEvent);
    socket.on('notification:new', onNotificationNew);
    socket.on('queue:updated', onQueueUpdated);
    socket.on('ticker:updated', onQueueUpdated);

    if (socket.connected) setSocketConnected(true);

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('booking:created', onBookingEvent);
      socket.off('booking:updated', onBookingEvent);
      socket.off('booking:cancelled', onBookingEvent);
      socket.off('notification:new', onNotificationNew);
      socket.off('queue:updated', onQueueUpdated);
      socket.off('ticker:updated', onQueueUpdated);
    };
  }, [currentUser?.id, currentUser?.role, refreshMyBookings, refreshMyPayments, refreshNotifications, refreshCustomerProfile, addToast]);

  // Fallback polling when real-time Socket.IO connection is temporarily offline
  useEffect(() => {
    const jwt = localStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
    if (!jwt || currentUser?.role !== 'customer' || socketConnected) return undefined;

    const timer = setInterval(() => {
      refreshMyBookings();
      refreshNotifications();
      refreshBusinesses();
    }, 15000);

    return () => clearInterval(timer);
  }, [currentUser?.role, socketConnected, refreshMyBookings, refreshNotifications, refreshBusinesses]);

  const toggleSound = () => {
    setSoundEnabled((prev) => {
      const next = !prev;
      addToast({
        title: next ? 'Notification Sound Enabled' : 'Notification Sound Muted',
        message: next
          ? 'You will hear audio chimes when your turn approaches.'
          : 'Chimes have been silenced.',
        type: next ? 'success' : 'info',
      });
      return next;
    });
  };

  const testNotificationSound = () => {
    if (soundEnabled) {
      chimePlayer.testSound();
      addToast({
        title: 'Chime Test Played',
        message: 'This pleasant 2-tone chime will sound when your counter is ready.',
        type: 'info',
      });
    } else {
      addToast({
        title: 'Sound Is Muted',
        message: 'Please enable sound first to test the chime.',
        type: 'warning',
      });
    }
  };

  // Pending Booking Preservation Helpers
  const PENDING_BOOKING_KEY = 'queueless_pending_booking';

  const savePendingBooking = useCallback((bookingData) => {
    try {
      if (bookingData) {
        sessionStorage.setItem(PENDING_BOOKING_KEY, JSON.stringify(bookingData));
      }
    } catch (e) {
      console.warn('Pending booking save notice:', e);
    }
  }, []);

  const getPendingBooking = useCallback(() => {
    try {
      const raw = sessionStorage.getItem(PENDING_BOOKING_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }, []);

  const clearPendingBooking = useCallback(() => {
    try {
      sessionStorage.removeItem(PENDING_BOOKING_KEY);
    } catch {}
  }, []);

  // Customer Authentication via Verified Backend Email OTP + JWT
  const setAuthenticatedCustomer = useCallback(
    (verifiedUser, token) => {
      if (!verifiedUser || !token) return null;
      const user = {
        ...verifiedUser,
        avatar: verifiedUser.avatar || '/images/avatar-customer.jpg',
      };

      setCurrentUser(user);
      try {
        localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, token);
        localStorage.setItem('queueless_current_user', JSON.stringify(user));
      } catch {}

      reconnectSocketWithToken(token);
      refreshMyBookings();
      refreshNotifications();
      refreshCustomerProfile();

      addToast({
        title: 'Signed In',
        message: `Welcome, ${user.name}! Your account is ready.`,
        type: 'success',
      });

      return user;
    },
    [addToast, refreshMyBookings, refreshNotifications, refreshCustomerProfile]
  );

  // Real Backend Email + Password Authentication for Staff & Business Admin
  const loginWithCredentials = async ({ identifier, password }) => {
    const res = await staffLoginApi({
      email: (identifier || '').trim(),
      password: password || '',
    });

    if (!res?.user || !res?.token) {
      throw new Error('Authentication failed. Please try again.');
    }

    setCurrentUser(res.user);
    try {
      localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, res.token);
      localStorage.setItem('queueless_current_user', JSON.stringify(res.user));
    } catch {}

    reconnectSocketWithToken(res.token);
    addToast({
      title: 'Signed In',
      message: `Welcome, ${res.user.name}.`,
      type: 'success',
    });

    return res.user;
  };

  const logout = () => {
    setCurrentUser(null);
    setTokens([]);
    setBookingsError(null);
    setPayments([]);
    setPaymentsError(null);
    setPaymentSummary({
      totalCount: 0,
      paidCount: 0,
      failedOrCancelledCount: 0,
      totalAmountPaidInr: 0,
      totalAmountPaidFormatted: '₹0.00',
    });
    setNotifications([]);
    setUnreadNotificationsCount(0);
    setProfileStats(null);
    setActiveTokenId('');
    setBookingSummary({
      total: 0,
      activeCount: 0,
      upcomingScheduledCount: 0,
      completedCount: 0,
      cancelledCount: 0,
    });
    try {
      localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
      localStorage.removeItem('queueless_current_user');
      clearPendingBooking();
    } catch {}
    disconnectSocket();
    logoutApi().catch(() => {});
    addToast({
      title: 'Signed Out',
      message: 'You have been signed out safely.',
      type: 'info',
    });
  };

  const activeToken =
    tokens.find((t) => t.tokenCode === activeTokenId || t.id === activeTokenId) ||
    tokens.find((t) => ACTIVE_STATUS_SET.has(t.status)) ||
    tokens[0] ||
    null;

  const applyConfirmedBookingState = (newBooking, toastTitle = 'Booking Confirmed!') => {
    setTokens((prev) => [newBooking, ...prev.filter((t) => t.id !== newBooking.id)]);
    setActiveTokenId(newBooking.tokenCode);

    if (soundEnabled) {
      chimePlayer.playSuccessChime();
    }

    addToast({
      title: toastTitle,
      message: `Token ${newBooking.tokenCode} confirmed for ${newBooking.businessName}.`,
      type: 'success',
    });

    refreshBusinesses();
    refreshMyPayments();
    refreshNotifications();
    refreshCustomerProfile();
    return newBooking;
  };

  // Customer: Create real MongoDB booking for FREE services (walk-in or scheduled)
  const bookToken = async ({
    businessId,
    serviceId,
    counterId,
    bookingType = 'walk_in',
    dateKey,
    slotId,
    name,
    phone,
    email,
    notes,
  }) => {
    const res = await createBookingApi({
      businessId,
      serviceId,
      counterId,
      bookingType,
      dateKey,
      slotId,
      customerName: name,
      customerPhone: phone,
      customerEmail: email,
      notes,
    });

    return applyConfirmedBookingState(res.booking, 'Booking Confirmed!');
  };

  // Customer: Verify Razorpay payment signature + capture and confirm paid booking
  const confirmPaidBooking = async (razorpayPayload) => {
    const res = await verifyPaymentAndBookApi(razorpayPayload);
    const confirmedBooking = applyConfirmedBookingState(
      res.booking,
      res.alreadyConfirmed ? 'Booking Already Confirmed' : 'Payment Verified & Booked!'
    );
    return {
      booking: confirmedBooking,
      payment: res.payment || null,
      alreadyConfirmed: Boolean(res.alreadyConfirmed),
    };
  };

  // Customer: Confirm opt-in dev/testing Demo Payment through backend & update MongoDB Payment + Booking
  const confirmDemoPaidBooking = async (demoPayload) => {
    const res = await confirmDemoPaymentApi(demoPayload);
    const confirmedBooking = applyConfirmedBookingState(
      res.booking,
      res.alreadyConfirmed ? 'Booking Already Confirmed' : 'Demo Payment Confirmed & Booked!'
    );
    return {
      booking: confirmedBooking,
      payment: res.payment || null,
      alreadyConfirmed: Boolean(res.alreadyConfirmed),
    };
  };

  // Customer: Cancel real MongoDB booking
  const cancelToken = async (bookingIdOrCode, reason = '') => {
    const res = await cancelBookingApi(bookingIdOrCode, reason);
    const updated = res.booking;
    setTokens((prev) => prev.map((t) => (t.id === updated.id || t.tokenCode === updated.tokenCode ? updated : t)));
    addToast({
      title: 'Token Cancelled',
      message: `Token ${updated.tokenCode} was cancelled.`,
      type: 'warning',
    });
    refreshBusinesses();
    refreshNotifications();
    refreshCustomerProfile();
    return updated;
  };

  // Customer: Postpone active walk-in booking safely
  const postponeToken = async (bookingIdOrCode, minutes = 10) => {
    const res = await postponeBookingApi(bookingIdOrCode, minutes);
    const updated = res.booking;
    setTokens((prev) => prev.map((t) => (t.id === updated.id || t.tokenCode === updated.tokenCode ? updated : t)));
    addToast({
      title: 'Token Postponed',
      message: res.message || `Token ${updated.tokenCode} updated.`,
      type: 'info',
    });
    refreshBusinesses();
    refreshNotifications();
    return updated;
  };

  // Customer: One-time QR Check-in validation
  const checkInToken = async (bookingOrQr) => {
    let qrToken = '';
    let bookingId = '';

    if (typeof bookingOrQr === 'string') {
      const matched = tokens.find((t) => t.id === bookingOrQr || t.tokenCode === bookingOrQr);
      if (matched) {
        qrToken = matched.qrCodeData || '';
        bookingId = matched.id;
      } else {
        qrToken = bookingOrQr;
      }
    } else if (bookingOrQr && typeof bookingOrQr === 'object') {
      qrToken = bookingOrQr.qrToken || bookingOrQr.qrCodeData || '';
      bookingId = bookingOrQr.bookingId || bookingOrQr.id || '';
    }

    const res = await validateQrCheckInApi({ qrToken, bookingId: bookingId || undefined });
    const updated = res.booking;
    setTokens((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    if (soundEnabled) chimePlayer.playSuccessChime();
    addToast({
      title: 'Check-In Verified!',
      message: `Token ${updated.tokenCode} checked in successfully.`,
      type: 'success',
    });
    refreshNotifications();
    return updated;
  };

  const markNotificationRead = async (id) => {
    const res = await markNotificationReadApi(id);
    setNotifications((prev) => prev.map((n) => (n.id === id ? res.notification : n)));
    setUnreadNotificationsCount(Number(res.unreadCount || 0));
    return res;
  };

  const markAllNotificationsRead = async () => {
    await markAllNotificationsReadApi();
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnreadNotificationsCount(0);
  };

  const updateCustomerProfile = async (payload) => {
    const res = await updateCustomerProfileApi(payload);
    if (res?.user) setCurrentUser(res.user);
    if (res?.stats) setProfileStats(res.stats);
    if (typeof res?.user?.preferences?.soundEnabled === 'boolean') {
      setSoundEnabled(res.user.preferences.soundEnabled);
    }
    return res;
  };

  // Legacy demo-only helpers kept strictly for untouched Admin/Staff pages and public InteractiveQueueDemo
  const staffCallNext = () => {};
  const staffMarkCompleted = () => {};
  const staffSkipToken = () => {};
  const staffRecallToken = () => {};
  const approveBusinessRequest = () => {};
  const rejectBusinessRequest = () => {};
  const registerNewBusiness = (formData) => ({ id: `req-${Date.now()}`, ...formData });
  const simulateAdvanceQueue = () => {
    refreshMyBookings();
    refreshBusinesses();
    addToast({
      title: 'Live Queue Synced',
      message: 'Fetched latest queue position and estimated wait time from server.',
      type: 'info',
    });
  };

  return (
    <QueueContext.Provider
      value={{
        currentUser,
        authLoading,
        setAuthenticatedCustomer,
        loginWithCredentials,
        logout,
        savePendingBooking,
        getPendingBooking,
        clearPendingBooking,
        businesses,
        businessesLoading,
        businessesError,
        refreshBusinesses,
        categories,
        tokens,
        bookingsLoading,
        bookingsError,
        bookingSummary,
        refreshMyBookings,
        payments,
        paymentsLoading,
        paymentsError,
        paymentSummary,
        refreshMyPayments,
        activeTokenId,
        setActiveTokenId,
        activeToken,
        notifications,
        unreadNotificationsCount,
        notificationsLoading,
        refreshNotifications,
        markNotificationRead,
        markAllNotificationsRead,
        profileStats,
        refreshCustomerProfile,
        updateCustomerProfile,
        refreshCustomerData,
        socketConnected,
        approvalRequests,
        platformMetrics: PLATFORM_METRICS,
        soundEnabled,
        toggleSound,
        testNotificationSound,
        soundSettings,
        setSoundSettings,
        toasts,
        addToast,
        removeToast,
        bookToken,
        confirmPaidBooking,
        confirmDemoPaidBooking,
        cancelToken,
        postponeToken,
        checkInToken,
        staffCallNext,
        staffMarkCompleted,
        staffSkipToken,
        staffRecallToken,
        approveBusinessRequest,
        rejectBusinessRequest,
        registerNewBusiness,
        simulateAdvanceQueue,
      }}
    >
      {children}
    </QueueContext.Provider>
  );
};
