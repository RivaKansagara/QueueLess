import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Users,
  Clock,
  CheckCircle2,
  Ticket,
  Calendar,
  Building2,
  Wifi,
  WifiOff,
  Zap,
  RefreshCw,
} from 'lucide-react';
import { useQueue } from '../context/QueueContext';
import { Modal } from '../components/common/Modal';
import { StaffSidebar } from '../components/layout/StaffSidebar';
import { StaffQueueWorkspace } from '../components/staff/StaffQueueWorkspace';
import {
  StaffServiceOverview,
  StaffReportsView,
  StaffProfileView,
} from '../components/staff/StaffSubViews';
import { chimePlayer } from '../utils/audioChime';
import {
  AUTH_TOKEN_STORAGE_KEY,
  fetchStaffServicesApi,
  fetchStaffQueueApi,
  staffCallNextApi,
  staffCompleteTokenApi,
  staffNoShowTokenApi,
  staffRecallTokenApi,
  fetchNotificationsApi,
  markNotificationReadApi,
} from '../utils/apiClient';
import { connectSocket, getSocketInstance } from '../utils/socketClient';

const VALID_STAFF_VIEWS = new Set(['dashboard', 'services', 'queue', 'reports', 'profile']);

function getVenueCoverImage(category) {
  switch (String(category || '').toLowerCase()) {
    case 'bank':
      return '/images/bank-interior.jpg';
    case 'salon':
      return '/images/salon-interior.jpg';
    case 'office':
    case 'government':
      return '/images/office-lobby.jpg';
    case 'hospital':
    case 'clinic':
    case 'healthcare':
    default:
      return '/images/hospital-waiting.jpg';
  }
}

export const StaffDashboardPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get('tab');
  const activeView = VALID_STAFF_VIEWS.has(tabParam) ? tabParam : 'dashboard';

  const {
    currentUser,
    socketConnected,
    soundEnabled,
    addToast,
  } = useQueue();

  // Assigned Services & Business State
  const [businessInfo, setBusinessInfo] = useState(null);
  const [dateKey, setDateKey] = useState('');
  const [assignedServices, setAssignedServices] = useState([]);
  const [servicesLoading, setServicesLoading] = useState(true);
  const [servicesError, setServicesError] = useState('');

  // Per-service full queue cache for Service Overview & Reports (real backend data)
  const [serviceQueuesById, setServiceQueuesById] = useState({});

  // Selected Service & Active Queue State
  const [selectedServiceId, setSelectedServiceId] = useState('');
  const [queueData, setQueueData] = useState(null);
  const [queueLoading, setQueueLoading] = useState(false);
  const [queueError, setQueueError] = useState('');
  const [listTab, setListTab] = useState('waiting'); // 'waiting' | 'completed' | 'no_show'

  // Action Processing & Feedback State
  const [actionPending, setActionPending] = useState(''); // '' | 'call-next' | 'complete' | 'no-show' | 'recall' | bookingId
  const [actionError, setActionError] = useState('');
  const [pendingNoShow, setPendingNoShow] = useState(null); // { booking, tag }

  // Notifications & Real Activity State
  const [notifications, setNotifications] = useState([]);
  const [unreadNotificationsCount, setUnreadNotificationsCount] = useState(0);
  const [sessionEvents, setSessionEvents] = useState([]);

  // Live IST Date & Time
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);

  const selectedServiceIdRef = useRef(selectedServiceId);
  useEffect(() => {
    selectedServiceIdRef.current = selectedServiceId;
  }, [selectedServiceId]);

  const selectedService =
    assignedServices.find((srv) => srv.id === selectedServiceId) || null;

  const handleSelectView = useCallback(
    (nextView) => {
      if (nextView === 'dashboard') {
        setSearchParams({});
      } else {
        setSearchParams({ tab: nextView });
      }
    },
    [setSearchParams]
  );

  const pushSessionEvent = useCallback((label, tokenCode, type = 'info') => {
    const timeIST = new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(new Date());

    setSessionEvents((prev) => [
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        tokenCode: tokenCode || 'Queue',
        label,
        timeIST,
        type,
      },
      ...prev.slice(0, 14),
    ]);
  }, []);

  const loadNotifications = useCallback(async () => {
    try {
      const res = await fetchNotificationsApi();
      setNotifications(Array.isArray(res?.notifications) ? res.notifications : []);
      setUnreadNotificationsCount(Number(res?.unreadCount || 0));
    } catch {
      // Quiet fallback when user has no notifications
    }
  }, []);

  const handleMarkNotificationRead = async (id) => {
    try {
      const res = await markNotificationReadApi(id);
      setNotifications((prev) => prev.map((n) => (n.id === id ? res.notification : n)));
      setUnreadNotificationsCount(Number(res?.unreadCount || 0));
    } catch {
      // Ignore quietly
    }
  };

  const syncAssignedServiceSnapshots = useCallback(async (servicesList, activeDateKey) => {
    if (!Array.isArray(servicesList) || servicesList.length === 0) {
      setServiceQueuesById({});
      return;
    }
    const entries = await Promise.all(
      servicesList.map(async (srv) => {
        try {
          const q = await fetchStaffQueueApi(srv.id, activeDateKey || undefined);
          return [srv.id, q];
        } catch {
          return null;
        }
      })
    );
    setServiceQueuesById((prev) => {
      const next = { ...prev };
      for (const item of entries) {
        if (item) {
          next[item[0]] = item[1];
        }
      }
      return next;
    });
  }, []);

  const loadAssignedServices = useCallback(async () => {
    setServicesLoading(true);
    setServicesError('');
    try {
      const res = await fetchStaffServicesApi();
      const nextServices = Array.isArray(res?.services) ? res.services : [];
      setBusinessInfo(res?.business || null);
      if (res?.dateKey) setDateKey(res.dateKey);
      setAssignedServices(nextServices);

      // Keep valid selection or default cleanly to first assigned service
      setSelectedServiceId((prev) => {
        if (prev && nextServices.some((s) => s.id === prev)) return prev;
        return nextServices[0]?.id || '';
      });

      syncAssignedServiceSnapshots(nextServices, res?.dateKey || '');
      return nextServices;
    } catch (err) {
      setServicesError(err.message || 'Unable to load assigned services.');
      return [];
    } finally {
      setServicesLoading(false);
    }
  }, [syncAssignedServiceSnapshots]);

  const refreshAssignedServicesQuietly = useCallback(async () => {
    try {
      const res = await fetchStaffServicesApi();
      if (Array.isArray(res?.services)) {
        setAssignedServices(res.services);
        syncAssignedServiceSnapshots(res.services, res?.dateKey || '');
      }
      if (res?.business) setBusinessInfo(res.business);
      if (res?.dateKey) setDateKey(res.dateKey);
    } catch {
      // Quiet background refresh failure should not overwrite active UI
    }
  }, [syncAssignedServiceSnapshots]);

  const loadServiceQueue = useCallback(
    async (serviceIdToLoad, { silent = false } = {}) => {
      if (!serviceIdToLoad) {
        setQueueData(null);
        setQueueError('');
        return null;
      }

      if (!silent) {
        setQueueLoading(true);
        setQueueError('');
      }
      try {
        const res = await fetchStaffQueueApi(serviceIdToLoad, dateKey || undefined);
        if (selectedServiceIdRef.current === serviceIdToLoad) {
          setQueueData(res);
          setQueueError('');
        }
        setServiceQueuesById((prev) => ({
          ...prev,
          [serviceIdToLoad]: res,
        }));
        return res;
      } catch (err) {
        if (selectedServiceIdRef.current === serviceIdToLoad && !silent) {
          setQueueError(err.message || 'Unable to load queue for selected service.');
        }
        return null;
      } finally {
        if (!silent) setQueueLoading(false);
      }
    },
    [dateKey]
  );

  // Initial load of assigned services & notifications
  useEffect(() => {
    if (currentUser?.role === 'staff') {
      loadAssignedServices();
      loadNotifications();
    }
  }, [currentUser?.role, loadAssignedServices, loadNotifications]);

  // Load selected service queue whenever dropdown selection changes
  useEffect(() => {
    if (!selectedServiceId) {
      return;
    }
    loadServiceQueue(selectedServiceId);
  }, [selectedServiceId, loadServiceQueue]);

  // Socket.IO room subscription scoped to the selected service & dateKey
  useEffect(() => {
    const businessSlug = businessInfo?.slug;
    const serviceSlug = selectedService?.slug;
    const activeDateKey = queueData?.dateKey || dateKey;

    if (!businessSlug || !serviceSlug || !selectedServiceId) {
      return undefined;
    }

    const jwt = localStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
    const socket = getSocketInstance() || connectSocket(jwt || undefined);
    if (!socket) return undefined;

    const subscriptionPayload = {
      businessSlug,
      serviceSlug,
      dateKey: activeDateKey || undefined,
    };

    const subscribeRoom = () => {
      socket.emit('queue:subscribe', subscriptionPayload);
    };

    subscribeRoom();

    const handleQueueUpdated = (summary) => {
      if (!summary) return;
      const matchesService =
        summary.businessId === businessSlug &&
        (!summary.serviceId || summary.serviceId === serviceSlug);

      if (matchesService) {
        loadServiceQueue(selectedServiceId, { silent: true });
        refreshAssignedServicesQuietly();
      }
    };

    const handleBookingUpdated = (bookingPayload) => {
      if (
        !bookingPayload?.serviceMongoId ||
        bookingPayload.serviceMongoId === selectedServiceId
      ) {
        loadServiceQueue(selectedServiceId, { silent: true });
        refreshAssignedServicesQuietly();
        if (bookingPayload?.tokenCode && bookingPayload?.status) {
          pushSessionEvent(
            `Status updated to ${bookingPayload.status}`,
            bookingPayload.tokenCode,
            bookingPayload.status === 'No Show'
              ? 'warning'
              : bookingPayload.status === 'Completed'
              ? 'success'
              : 'info'
          );
        }
      }
    };

    socket.on('connect', subscribeRoom);
    socket.on('queue:updated', handleQueueUpdated);
    socket.on('booking:updated', handleBookingUpdated);

    return () => {
      socket.emit('queue:unsubscribe', subscriptionPayload);
      socket.off('connect', subscribeRoom);
      socket.off('queue:updated', handleQueueUpdated);
      socket.off('booking:updated', handleBookingUpdated);
    };
  }, [
    businessInfo?.slug,
    selectedService?.slug,
    selectedServiceId,
    queueData?.dateKey,
    dateKey,
    loadServiceQueue,
    refreshAssignedServicesQuietly,
    pushSessionEvent,
  ]);

  const handleSelectService = (e) => {
    const nextId = e.target.value;
    if (nextId && !assignedServices.some((s) => s.id === nextId)) {
      return;
    }
    setActionError('');
    setListTab('waiting');
    if (!nextId) {
      setQueueData(null);
      setQueueError('');
    }
    setSelectedServiceId(nextId);
  };

  const handleManageServiceQueue = (serviceId) => {
    if (serviceId && assignedServices.some((s) => s.id === serviceId)) {
      setActionError('');
      setListTab('waiting');
      setSelectedServiceId(serviceId);
      handleSelectView('queue');
    }
  };

  const currentlyServing = queueData?.currentlyServing || null;
  const nextToken = queueData?.nextToken || null;
  const completedTokens = useMemo(
    () => queueData?.completedTokens || [],
    [queueData?.completedTokens]
  );
  const noShowTokens = useMemo(() => queueData?.noShowTokens || [], [queueData?.noShowTokens]);
  const summary = queueData?.summary || {
    currentServingCode: 'None',
    servingCount: 0,
    waitingCount: 0,
    walkInWaitingCount: 0,
    scheduledWaitingCount: 0,
    completedCount: 0,
    noShowCount: 0,
  };

  const totalWaitingAcrossServices = assignedServices.reduce(
    (sum, srv) => sum + Number(srv.queueSummary?.waitingCount || 0),
    0
  );

  // Recent Activity derived strictly from live events & persisted backend records
  const recentActivityItems = useMemo(() => {
    if (sessionEvents.length > 0) {
      return sessionEvents.slice(0, 5);
    }

    const fromDb = [];
    if (currentlyServing) {
      fromDb.push({
        id: `srv-${currentlyServing.id}`,
        tokenCode: currentlyServing.tokenCode,
        label: 'Serving Now',
        timeIST: currentlyServing.bookedAt || 'Active',
        type: 'info',
      });
    }
    for (const item of completedTokens.slice(0, 3)) {
      fromDb.push({
        id: `cmp-${item.id}`,
        tokenCode: item.tokenCode,
        label: 'Served Successfully',
        timeIST: item.completedAtIST || item.bookedAt || 'Completed',
        type: 'success',
      });
    }
    for (const item of noShowTokens.slice(0, 2)) {
      fromDb.push({
        id: `ns-${item.id}`,
        tokenCode: item.tokenCode,
        label: 'Marked No-Show',
        timeIST: item.bookedAt || 'No Show',
        type: 'warning',
      });
    }
    return fromDb.slice(0, 5);
  }, [sessionEvents, currentlyServing, completedTokens, noShowTokens]);

  const handleCallNext = async () => {
    if (!selectedServiceId || actionPending) return;
    setActionPending('call-next');
    setActionError('');
    try {
      const res = await staffCallNextApi({
        serviceId: selectedServiceId,
        dateKey: dateKey || undefined,
      });
      if (soundEnabled) chimePlayer.playTurnChime();
      const calledCode = res?.booking?.tokenCode;
      pushSessionEvent('Called Next Token', calledCode, 'info');
      addToast({
        title: 'Token Called',
        message: res?.message || `Now serving ${calledCode}.`,
        type: 'success',
      });
      await Promise.all([
        loadServiceQueue(selectedServiceId, { silent: true }),
        refreshAssignedServicesQuietly(),
      ]);
    } catch (err) {
      const msg = err.message || 'Unable to call the next token.';
      setActionError(msg);
      addToast({ title: 'Call Next Failed', message: msg, type: 'error' });
    } finally {
      setActionPending('');
    }
  };

  const handleComplete = async () => {
    if (!selectedServiceId || !currentlyServing?.id || actionPending) return;
    setActionPending('complete');
    setActionError('');
    try {
      const res = await staffCompleteTokenApi(currentlyServing.id, {
        serviceId: selectedServiceId,
      });
      if (soundEnabled) chimePlayer.playSuccessChime();
      pushSessionEvent('Served Successfully', currentlyServing.tokenCode, 'success');
      addToast({
        title: 'Token Completed',
        message: res?.message || `Token ${currentlyServing.tokenCode} marked Completed.`,
        type: 'success',
      });
      await Promise.all([
        loadServiceQueue(selectedServiceId, { silent: true }),
        refreshAssignedServicesQuietly(),
      ]);
    } catch (err) {
      const msg = err.message || 'Unable to complete token.';
      setActionError(msg);
      addToast({ title: 'Complete Failed', message: msg, type: 'error' });
    } finally {
      setActionPending('');
    }
  };

  const handleNoShow = async (targetBooking, tag = 'no-show') => {
    if (!selectedServiceId || !targetBooking?.id || actionPending) return;
    setActionPending(tag);
    setActionError('');
    try {
      const res = await staffNoShowTokenApi(targetBooking.id, {
        serviceId: selectedServiceId,
      });
      pushSessionEvent('Marked No-Show', targetBooking.tokenCode, 'warning');
      addToast({
        title: 'Marked No-Show',
        message: res?.message || `Token ${targetBooking.tokenCode} marked as No Show.`,
        type: 'warning',
      });
      await Promise.all([
        loadServiceQueue(selectedServiceId, { silent: true }),
        refreshAssignedServicesQuietly(),
      ]);
    } catch (err) {
      const msg = err.message || 'Unable to mark token as No Show.';
      setActionError(msg);
      addToast({ title: 'No-Show Failed', message: msg, type: 'error' });
    } finally {
      setActionPending('');
    }
  };

  const handleRecall = async () => {
    if (!selectedServiceId || !currentlyServing?.id || actionPending) return;
    setActionPending('recall');
    setActionError('');
    try {
      const res = await staffRecallTokenApi(currentlyServing.id, {
        serviceId: selectedServiceId,
      });
      if (soundEnabled) chimePlayer.playTurnChime();
      pushSessionEvent('Recalled Token', currentlyServing.tokenCode, 'info');
      addToast({
        title: 'Token Recalled',
        message: res?.message || `Recall notification sent for ${currentlyServing.tokenCode}.`,
        type: 'info',
      });
    } catch (err) {
      const msg = err.message || 'Unable to recall token.';
      setActionError(msg);
      addToast({ title: 'Recall Failed', message: msg, type: 'error' });
    } finally {
      setActionPending('');
    }
  };

  const formattedDateIST = useMemo(() => {
    return new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(new Date(nowMs));
  }, [nowMs]);

  const formattedTimeIST = useMemo(() => {
    return new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(new Date(nowMs));
  }, [nowMs]);

  const bannerCoverImage = getVenueCoverImage(businessInfo?.category);

  return (
    <StaffSidebar
      activeView={activeView}
      onSelectView={handleSelectView}
      businessInfo={businessInfo}
      selectedService={selectedService}
      assignedServicesCount={assignedServices.length}
      waitingTotal={totalWaitingAcrossServices}
      notifications={notifications}
      unreadCount={unreadNotificationsCount}
      onMarkNotificationRead={handleMarkNotificationRead}
    >
      <div className="p-4 sm:p-6 lg:p-8 max-w-[1440px] mx-auto space-y-6">
        {/* VIEW 1: MAIN STAFF DASHBOARD */}
        {activeView === 'dashboard' && (
          <>
            {/* Welcome Banner with Local Reception Photograph */}
            <section className="bg-white rounded-2xl border border-slate-200/80 shadow-soft overflow-hidden relative">
              <div className="hidden lg:block absolute inset-y-0 right-0 w-[46%] overflow-hidden bg-[#14213D]">
                <img
                  src={bannerCoverImage}
                  alt={businessInfo?.name || 'Service reception area'}
                  className="w-full h-full object-cover object-center"
                />
              </div>

              <svg
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                aria-hidden="true"
                className="hidden lg:block absolute inset-0 w-full h-full pointer-events-none z-10"
              >
                <defs>
                  <linearGradient id="staffBannerGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#FFFFFF" />
                    <stop offset="65%" stopColor="#F5F9FF" />
                    <stop offset="100%" stopColor="#EAF2FF" />
                  </linearGradient>
                </defs>
                <path
                  d="M 0 0 L 60 0 C 52 34, 52 68, 58 100 L 0 100 Z"
                  fill="#EAF2FF"
                  fillOpacity="0.7"
                />
                <path
                  d="M 0 0 L 57.5 0 C 49.5 34, 49.5 68, 55.5 100 L 0 100 Z"
                  fill="url(#staffBannerGrad)"
                />
              </svg>

              <div className="relative z-20 p-5 sm:p-7 lg:w-[58%] flex flex-col justify-center gap-3">
                <div className="flex items-start gap-3">
                  <div className="w-1 self-stretch rounded-full bg-[#2563EB] flex-shrink-0" />
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#2563EB]">
                      {businessInfo?.name || 'QueueLess Desk'}
                      {selectedService?.assignedCounterName
                        ? ` • ${selectedService.assignedCounterName}`
                        : ''}
                    </span>
                    <h1 className="text-xl sm:text-2xl lg:text-[28px] font-display font-extrabold text-[#14213D] leading-tight mt-0.5">
                      Welcome Back, {currentUser?.name || 'Staff Member'}!
                    </h1>
                    <p className="text-xs sm:text-sm text-slate-600 mt-1">
                      Manage assigned service queues efficiently and serve visitors smoothly.
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      loadAssignedServices();
                      if (selectedServiceId) loadServiceQueue(selectedServiceId);
                    }}
                    disabled={servicesLoading || queueLoading}
                    className="h-9 px-3.5 rounded-xl bg-white hover:bg-[#EAF2FF] border border-slate-200 text-xs font-bold text-[#14213D] inline-flex items-center gap-1.5 transition-colors disabled:opacity-60"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 text-[#2563EB] ${
                        servicesLoading || queueLoading ? 'animate-spin' : ''
                      }`}
                    />
                    <span>Sync Queue</span>
                  </button>
                  {dateKey && (
                    <span className="h-9 px-3.5 rounded-xl bg-[#EAF2FF]/80 text-[#2563EB] text-xs font-bold inline-flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5" />
                      <span>IST {dateKey}</span>
                    </span>
                  )}
                </div>
              </div>
            </section>

            {/* 4 KPI Statistics Cards (Navy / Royal Blue / White Palette) */}
            <section
              aria-label="Queue Statistics"
              className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 sm:gap-5"
            >
              {/* 1. Current Serving */}
              <div className="p-5 rounded-2xl bg-white border border-slate-200/80 shadow-soft flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
                    <Users className="w-4 h-4 text-[#2563EB]" />
                    <span>Current Serving</span>
                  </div>
                  <p className="text-2xl sm:text-3xl font-mono font-black text-[#14213D] mt-1.5 truncate">
                    {currentlyServing ? currentlyServing.tokenCode : 'None'}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-1 truncate">
                    {currentlyServing ? currentlyServing.customerName : 'Desk ready'}
                  </p>
                </div>
                <div className="w-11 h-11 rounded-2xl bg-[#EAF2FF] text-[#2563EB] flex items-center justify-center flex-shrink-0">
                  <Users className="w-5 h-5" />
                </div>
              </div>

              {/* 2. Next Token */}
              <div className="p-5 rounded-2xl bg-white border border-slate-200/80 shadow-soft flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
                    <Clock className="w-4 h-4 text-[#2563EB]" />
                    <span>Next Token</span>
                  </div>
                  <p className="text-2xl sm:text-3xl font-mono font-black text-[#14213D] mt-1.5 truncate">
                    {nextToken ? nextToken.tokenCode : 'None'}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-1 truncate">
                    {nextToken
                      ? nextToken.bookingType === 'scheduled'
                        ? `Scheduled • ${nextToken.slotTime}`
                        : 'Next in Queue'
                      : 'Queue empty'}
                  </p>
                </div>
                <div className="w-11 h-11 rounded-2xl bg-[#EAF2FF] text-[#2563EB] flex items-center justify-center flex-shrink-0">
                  <Clock className="w-5 h-5" />
                </div>
              </div>

              {/* 3. Waiting Tokens */}
              <div className="p-5 rounded-2xl bg-white border border-slate-200/80 shadow-soft flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
                    <Ticket className="w-4 h-4 text-[#2563EB]" />
                    <span>Waiting Tokens</span>
                  </div>
                  <p className="text-2xl sm:text-3xl font-display font-black text-[#14213D] mt-1.5">
                    {summary.waitingCount}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-1 truncate">
                    Walk-in: {summary.walkInWaitingCount} • Sched: {summary.scheduledWaitingCount}
                  </p>
                </div>
                <div className="w-11 h-11 rounded-2xl bg-[#EAF2FF] text-[#2563EB] flex items-center justify-center flex-shrink-0">
                  <Ticket className="w-5 h-5" />
                </div>
              </div>

              {/* 4. Completed Today */}
              <div className="p-5 rounded-2xl bg-white border border-slate-200/80 shadow-soft flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
                    <CheckCircle2 className="w-4 h-4 text-[#2563EB]" />
                    <span>Completed Today</span>
                  </div>
                  <p className="text-2xl sm:text-3xl font-display font-black text-[#14213D] mt-1.5">
                    {summary.completedCount}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-1">
                    No-Show: {summary.noShowCount}
                  </p>
                </div>
                <div className="w-11 h-11 rounded-2xl bg-[#14213D] text-white flex items-center justify-center flex-shrink-0">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
              </div>
            </section>

            {/* Main 2-Column Row: Service Queue + Controls + Ledger (Left) & Quick Info + Sync + Activity (Right) */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
              <div className="xl:col-span-8 min-w-0">
                <StaffQueueWorkspace
                  assignedServices={assignedServices}
                  servicesLoading={servicesLoading}
                  servicesError={servicesError}
                  selectedServiceId={selectedServiceId}
                  selectedService={selectedService}
                  onSelectService={handleSelectService}
                  onRetryServices={loadAssignedServices}
                  onViewAllServices={() => handleSelectView('services')}
                  queueData={queueData}
                  queueLoading={queueLoading}
                  queueError={queueError}
                  onRetryQueue={() => loadServiceQueue(selectedServiceId)}
                  dateKey={dateKey}
                  listTab={listTab}
                  onChangeListTab={setListTab}
                  actionPending={actionPending}
                  actionError={actionError}
                  onCallNext={handleCallNext}
                  onComplete={handleComplete}
                  onRecall={handleRecall}
                  onRequestNoShow={setPendingNoShow}
                />
              </div>

              {/* Right Column: Quick Info, Connection Status, Recent Activity */}
              <aside className="xl:col-span-4 space-y-5">
                {/* Quick Info Navy Header Card */}
                <div className="bg-white rounded-2xl border border-slate-200/80 shadow-soft overflow-hidden">
                  <div className="px-5 py-3.5 bg-[#14213D] text-white">
                    <h2 className="text-sm font-bold">Quick Info</h2>
                  </div>
                  <div className="p-5 space-y-4 text-xs">
                    <div className="flex items-start gap-3">
                      <div className="w-8 h-8 rounded-lg bg-[#EAF2FF] text-[#2563EB] flex items-center justify-center flex-shrink-0">
                        <Calendar className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="text-[11px] text-slate-400 font-semibold">Today&apos;s Date</p>
                        <p className="font-bold text-[#14213D] mt-0.5">{formattedDateIST}</p>
                      </div>
                    </div>

                    <div className="flex items-start gap-3">
                      <div className="w-8 h-8 rounded-lg bg-[#EAF2FF] text-[#2563EB] flex items-center justify-center flex-shrink-0">
                        <Clock className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="text-[11px] text-slate-400 font-semibold">Current Time (IST)</p>
                        <p className="font-bold text-[#14213D] mt-0.5">{formattedTimeIST}</p>
                      </div>
                    </div>

                    <div className="flex items-start gap-3">
                      <div className="w-8 h-8 rounded-lg bg-[#EAF2FF] text-[#2563EB] flex items-center justify-center flex-shrink-0">
                        <Building2 className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[11px] text-slate-400 font-semibold">
                          {businessInfo?.categoryLabel || 'Venue'}
                        </p>
                        <p className="font-bold text-[#14213D] mt-0.5">
                          {businessInfo?.name || 'Loading venue...'}
                        </p>
                        {(businessInfo?.city || businessInfo?.openHours) && (
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            {[businessInfo.city, businessInfo.openHours].filter(Boolean).join(' • ')}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Real-Time System Connection Card */}
                <div
                  className={`rounded-2xl p-4 border shadow-soft flex items-center gap-3.5 ${
                    socketConnected
                      ? 'bg-[#EAF2FF]/80 border-[#2563EB]/25'
                      : 'bg-slate-100 border-slate-200'
                  }`}
                >
                  <div
                    className={`w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 ${
                      socketConnected ? 'bg-[#2563EB] text-white' : 'bg-slate-400 text-white'
                    }`}
                  >
                    {socketConnected ? (
                      <Wifi className="w-5 h-5" />
                    ) : (
                      <WifiOff className="w-5 h-5" />
                    )}
                  </div>
                  <div>
                    <p className="text-sm font-bold text-[#14213D]">
                      {socketConnected ? 'Live Sync Connected' : 'Sync Reconnecting'}
                    </p>
                    <p className="text-[11px] text-slate-600 mt-0.5">
                      {socketConnected
                        ? 'Real-time Socket.IO queue stream active.'
                        : 'Attempting to reconnect real-time queue stream.'}
                    </p>
                  </div>
                </div>

                {/* Recent Activity (Strictly from Real Queue Records & Events) */}
                <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-soft space-y-3.5">
                  <div className="flex items-center justify-between pb-2.5 border-b border-slate-100">
                    <h2 className="text-sm font-bold text-[#14213D] flex items-center gap-2">
                      <Zap className="w-4 h-4 text-[#2563EB]" />
                      <span>Recent Activity</span>
                    </h2>
                    <span className="text-[10px] font-bold uppercase text-[#2563EB] bg-[#EAF2FF] px-2 py-0.5 rounded-full">
                      Live
                    </span>
                  </div>

                  {recentActivityItems.length === 0 ? (
                    <p className="text-xs text-slate-500 py-3 text-center">
                      No recent queue activity recorded for the selected service today.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {recentActivityItems.map((act) => (
                        <div key={act.id} className="flex items-start gap-2.5 text-xs">
                          <span
                            className={`w-2 h-2 rounded-full mt-1.5 flex-shrink-0 ${
                              act.type === 'warning'
                                ? 'bg-rose-500'
                                : act.type === 'success'
                                ? 'bg-[#14213D]'
                                : 'bg-[#2563EB]'
                            }`}
                          />
                          <div className="min-w-0 flex-1">
                            <p className="text-[#14213D] font-semibold">
                              <span className="font-mono font-bold text-[#2563EB] mr-1">
                                {act.tokenCode}
                              </span>
                              {act.label}
                            </p>
                            <span className="text-[10px] text-slate-400 block mt-0.5">
                              {act.timeIST}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </aside>
            </div>
          </>
        )}

        {/* VIEW 2: DEDICATED SERVICE OVERVIEW */}
        {activeView === 'services' && (
          <StaffServiceOverview
            assignedServices={assignedServices}
            serviceQueuesById={serviceQueuesById}
            servicesLoading={servicesLoading}
            servicesError={servicesError}
            onRetry={loadAssignedServices}
            onManageServiceQueue={handleManageServiceQueue}
          />
        )}

        {/* VIEW 3: DEDICATED QUEUE MANAGEMENT */}
        {activeView === 'queue' && (
          <div className="space-y-6">
            <div className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-soft flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#2563EB]">
                  {businessInfo?.name || 'Queue Workspace'}
                  {selectedService?.assignedCounterName
                    ? ` • ${selectedService.assignedCounterName}`
                    : ''}
                </span>
                <h1 className="text-xl font-display font-bold text-[#14213D] mt-0.5">
                  Queue Management
                </h1>
                <p className="text-xs text-slate-500 mt-0.5">
                  Dedicated view for calling, completing, recalling, and updating visitor tokens.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  loadAssignedServices();
                  if (selectedServiceId) loadServiceQueue(selectedServiceId);
                }}
                disabled={servicesLoading || queueLoading}
                className="h-10 px-4 rounded-xl bg-[#F7F9FC] hover:bg-[#EAF2FF] border border-slate-200 text-xs font-semibold text-[#14213D] inline-flex items-center gap-2 self-start sm:self-auto transition-colors disabled:opacity-60"
              >
                <RefreshCw
                  className={`w-4 h-4 text-[#2563EB] ${
                    servicesLoading || queueLoading ? 'animate-spin' : ''
                  }`}
                />
                <span>Refresh Queue</span>
              </button>
            </div>

            <StaffQueueWorkspace
              assignedServices={assignedServices}
              servicesLoading={servicesLoading}
              servicesError={servicesError}
              selectedServiceId={selectedServiceId}
              selectedService={selectedService}
              onSelectService={handleSelectService}
              onRetryServices={loadAssignedServices}
              onViewAllServices={() => handleSelectView('services')}
              queueData={queueData}
              queueLoading={queueLoading}
              queueError={queueError}
              onRetryQueue={() => loadServiceQueue(selectedServiceId)}
              dateKey={dateKey}
              listTab={listTab}
              onChangeListTab={setListTab}
              actionPending={actionPending}
              actionError={actionError}
              onCallNext={handleCallNext}
              onComplete={handleComplete}
              onRecall={handleRecall}
              onRequestNoShow={setPendingNoShow}
              showFocusedHero
            />
          </div>
        )}

        {/* VIEW 4: DEDICATED REPORTS PAGE */}
        {activeView === 'reports' && (
          <StaffReportsView
            assignedServices={assignedServices}
            serviceQueuesById={serviceQueuesById}
            dateKey={dateKey}
            businessInfo={businessInfo}
            loading={servicesLoading}
            onRefresh={loadAssignedServices}
            onManageServiceQueue={handleManageServiceQueue}
          />
        )}

        {/* VIEW 5: READ-ONLY PROFILE SETTINGS */}
        {activeView === 'profile' && (
          <StaffProfileView
            currentUser={currentUser}
            businessInfo={businessInfo}
            assignedServices={assignedServices}
            selectedService={selectedService}
          />
        )}
      </div>

      {/* Confirmation Modal before marking a booking No-Show */}
      <Modal
        isOpen={Boolean(pendingNoShow)}
        onClose={() => !actionPending && setPendingNoShow(null)}
        title="Confirm Mark as No-Show"
        subtitle={
          pendingNoShow?.booking
            ? `Token ${pendingNoShow.booking.tokenCode} • ${pendingNoShow.booking.customerName}`
            : ''
        }
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 leading-relaxed">
            Marking this visitor as <strong>No-Show</strong> removes them from the active queue
            and notifies them. If this is a scheduled booking, its slot capacity is released immediately.
          </div>

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100">
            <button
              type="button"
              disabled={Boolean(actionPending)}
              onClick={() => setPendingNoShow(null)}
              className="ql-btn-secondary h-10"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={Boolean(actionPending)}
              onClick={async () => {
                const target = pendingNoShow;
                setPendingNoShow(null);
                if (target?.booking) {
                  await handleNoShow(target.booking, target.tag);
                }
              }}
              className="h-10 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold shadow-sm transition-colors disabled:opacity-60"
            >
              Confirm No-Show
            </button>
          </div>
        </div>
      </Modal>
    </StaffSidebar>
  );
};
