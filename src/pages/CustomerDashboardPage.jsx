import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Ticket,
  Clock,
  CheckCircle2,
  Users,
  Volume2,
  RotateCw,
  ExternalLink,
  ArrowRight,
  BellRing,
  History,
  BarChart2,
  Monitor,
  Info,
} from 'lucide-react';
import { useQueue } from '../context/QueueContext';
import { BookingModal } from '../components/booking/BookingModal';
import { CustomerSidebar } from '../components/layout/CustomerSidebar';
import VisitPlannerSection from '../components/dashboard/VisitPlannerSection';
import PaymentHistorySection, { PaymentReceiptModal } from '../components/dashboard/PaymentHistorySection';
import { fetchPaymentReceiptApi } from '../utils/apiClient';
import { QRCodeSVG } from 'qrcode.react';

const ACTIVE_STATUS_SET = new Set(['Confirmed', 'Waiting', 'Near Turn', 'Serving']);
const VALID_DASHBOARD_VIEWS = new Set(['tokens', 'planner', 'status', 'history', 'payments']);

export const CustomerDashboardPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get('tab');
  const activeView = VALID_DASHBOARD_VIEWS.has(tabParam) ? tabParam : 'tokens';

  const {
    currentUser,
    tokens,
    bookingsLoading,
    bookingsError,
    refreshMyBookings,
    payments,
    paymentsLoading,
    paymentsError,
    paymentSummary,
    refreshMyPayments,
    activeToken,
    businesses,
    notifications,
    unreadNotificationsCount,
    markNotificationRead,
    markAllNotificationsRead,
    postponeToken,
    cancelToken,
    refreshCustomerData,
    testNotificationSound,
    socketConnected,
    addToast,
  } = useQueue();

  const [bookingModalOpen, setBookingModalOpen] = useState(false);
  const [selectedBizForBooking, setSelectedBizForBooking] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [actionBusyId, setActionBusyId] = useState('');
  const [historyFilter, setHistoryFilter] = useState('all'); // 'all' | 'scheduled' | 'completed' | 'cancelled'

  const [receiptModalOpen, setReceiptModalOpen] = useState(false);
  const [selectedReceiptId, setSelectedReceiptId] = useState('');
  const [receiptData, setReceiptData] = useState(null);
  const [receiptLoading, setReceiptLoading] = useState(false);
  const [receiptError, setReceiptError] = useState(null);

  const openReceiptModal = async (paymentOrReceiptId) => {
    if (!paymentOrReceiptId) return;
    setSelectedReceiptId(paymentOrReceiptId);
    setReceiptModalOpen(true);
    setReceiptLoading(true);
    setReceiptError(null);
    setReceiptData(null);
    try {
      const res = await fetchPaymentReceiptApi(paymentOrReceiptId);
      setReceiptData(res?.receipt || null);
    } catch (err) {
      setReceiptError(err?.message || 'Unable to fetch payment receipt.');
    } finally {
      setReceiptLoading(false);
    }
  };

  const handleSelectView = (view) => {
    if (view === 'tokens') {
      setSearchParams({});
    } else {
      setSearchParams({ tab: view });
    }
  };

  // Bookings strictly come from backend for the logged-in customer
  const myCustomerTokens = tokens;

  const activeTokens = myCustomerTokens.filter((t) => ACTIVE_STATUS_SET.has(t.status));
  const upcomingScheduledTokens = myCustomerTokens.filter(
    (t) => t.bookingType === 'scheduled' && ACTIVE_STATUS_SET.has(t.status)
  );
  const completedTokens = myCustomerTokens.filter((t) => t.status === 'Completed');
  const cancelledTokens = myCustomerTokens.filter(
    (t) => t.status === 'Cancelled' || t.status === 'No Show'
  );

  const currentToken =
    (activeToken &&
      activeTokens.find((t) => t.id === activeToken.id || t.tokenCode === activeToken.tokenCode)) ||
    activeTokens[0] ||
    null;

  const handleBookNew = (biz = null) => {
    setSelectedBizForBooking(biz);
    setBookingModalOpen(true);
  };

  const handleCancelActive = async (tokenObj) => {
    if (!tokenObj || actionBusyId) return;
    setActionBusyId(tokenObj.id);
    try {
      await cancelToken(tokenObj.id);
    } catch (err) {
      addToast({
        title: 'Cancellation Failed',
        message: err.message || 'Unable to cancel booking.',
        type: 'error',
      });
    } finally {
      setActionBusyId('');
    }
  };

  const handlePostponeActive = async (tokenObj) => {
    if (!tokenObj || actionBusyId) return;
    setActionBusyId(tokenObj.id);
    try {
      await postponeToken(tokenObj.id, 10);
    } catch (err) {
      addToast({
        title: 'Postpone Notice',
        message: err.message || 'Unable to postpone token.',
        type: 'warning',
      });
    } finally {
      setActionBusyId('');
    }
  };

  const q = searchQuery.trim().toLowerCase();
  const historySource =
    historyFilter === 'scheduled'
      ? upcomingScheduledTokens
      : historyFilter === 'completed'
      ? completedTokens
      : historyFilter === 'cancelled'
      ? cancelledTokens
      : [...upcomingScheduledTokens, ...completedTokens, ...cancelledTokens];

  const filteredHistory = q
    ? historySource.filter(
        (t) =>
          (t.tokenCode || '').toLowerCase().includes(q) ||
          (t.businessName || '').toLowerCase().includes(q) ||
          (t.serviceName || '').toLowerCase().includes(q)
      )
    : historySource;

  const filteredRecommended = q
    ? businesses.filter(
        (b) =>
          (b.name || '').toLowerCase().includes(q) ||
          (b.categoryLabel || '').toLowerCase().includes(q)
      )
    : businesses.slice(0, 3);

  const recentActivityTokens = (
    q
      ? myCustomerTokens.filter(
          (t) =>
            (t.tokenCode || '').toLowerCase().includes(q) ||
            (t.businessName || '').toLowerCase().includes(q) ||
            (t.serviceName || '').toLowerCase().includes(q)
        )
      : myCustomerTokens
  ).slice(0, 4);

  const queueProgressPercent = currentToken
    ? currentToken.status === 'Serving'
      ? 100
      : currentToken.peopleAhead === 0
      ? 85
      : Math.max(25, 100 - (currentToken.peopleAhead || 2) * 20)
    : 0;

  const ringRadius = 52;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - queueProgressPercent / 100);

  const lastServedCode =
    currentToken?.currentServing ||
    completedTokens[0]?.tokenCode ||
    '--';

  return (
    <CustomerSidebar
      activeKey={activeView}
      onSelectView={handleSelectView}
      activeTokenCount={activeTokens.length}
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
    >
      <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
        {/* 1. Wide Curved Welcome Banner with Reception Photograph */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="bg-white rounded-3xl border border-slate-200/80 shadow-soft overflow-hidden relative group"
        >
          {/* Desktop Right Reception Photograph */}
          <div className="hidden lg:block absolute inset-y-0 right-0 w-[52%] overflow-hidden bg-[#14213D]">
            <img
              src="/images/hospital-waiting.jpg"
              alt="Modern venue reception desk and waiting area"
              className="w-full h-full object-cover object-center transform group-hover:scale-[1.03] transition-transform duration-700"
            />
          </div>

          {/* Smooth Curved Left White / Soft-Blue Sweep Overlay (Desktop) */}
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            aria-hidden="true"
            className="hidden lg:block absolute inset-0 w-full h-full pointer-events-none z-10"
          >
            <defs>
              <linearGradient id="dashBannerGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#FFFFFF" />
                <stop offset="65%" stopColor="#F5F9FF" />
                <stop offset="100%" stopColor="#EAF2FF" />
              </linearGradient>
            </defs>
            <path
              d="M 0 0 L 56 0 C 48 32, 47 68, 54 100 L 0 100 Z"
              fill="#EAF2FF"
              fillOpacity="0.7"
            />
            <path
              d="M 0 0 L 53.5 0 C 45.5 32, 44.5 68, 51.5 100 L 0 100 Z"
              fill="url(#dashBannerGrad)"
            />
          </svg>

          {/* Left Copy & Buttons + Mobile Image */}
          <div className="relative z-20 p-6 sm:p-8 lg:p-9 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            <div className="lg:col-span-6 space-y-3.5">
              <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#EAF2FF] border border-[#2563EB]/20 text-[11px] font-semibold text-[#2563EB]">
                <span className="w-2 h-2 rounded-full bg-[#2563EB]" />
                Smart Queue Management
              </span>

              <div>
                <p className="text-lg sm:text-xl font-display font-bold text-[#14213D]">
                  Welcome Back,
                </p>
                <h1 className="text-2xl sm:text-3xl lg:text-4xl font-display font-extrabold text-[#2563EB] tracking-tight mt-0.5">
                  {currentUser?.name || 'Customer'} 👋
                </h1>
              </div>

              <p className="text-xs sm:text-sm text-slate-600 max-w-md leading-relaxed">
                Your time matters. Track your live queue status, book your digital token, and skip the wait!
              </p>

              <div className="pt-1 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => handleBookNew(null)}
                  className="h-11 px-6 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs sm:text-sm font-semibold shadow-sm hover:shadow transition-all active:scale-[0.98] inline-flex items-center gap-2 group/btn"
                >
                  <span>Book New Token</span>
                  <ArrowRight className="w-4 h-4 transition-transform group-hover/btn:translate-x-0.5" />
                </button>

                <button
                  type="button"
                  onClick={testNotificationSound}
                  className="h-11 px-4 rounded-full bg-white hover:bg-[#EAF2FF]/70 text-[#14213D] border border-slate-200 text-xs font-semibold shadow-xs transition-colors inline-flex items-center gap-1.5"
                  title="Test notification chime sound"
                >
                  <Volume2 className="w-4 h-4 text-[#2563EB]" />
                  <span>Test Chime</span>
                </button>
              </div>
            </div>

            {/* Mobile/Tablet stacked reception photo */}
            <div className="lg:hidden rounded-2xl overflow-hidden aspect-[16/9] border border-slate-200">
              <img
                src="/images/hospital-waiting.jpg"
                alt="Modern venue reception desk and waiting area"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </motion.div>

        {/* 2. 4 Summary Metric Cards (matching reference layout & existing data) */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.05 }}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5"
        >
          {/* Card 1: My Tokens */}
          <div className="p-5 rounded-2xl bg-white border border-slate-200/80 shadow-soft hover:shadow-soft-md hover:-translate-y-0.5 transition-all duration-200 flex flex-col justify-between gap-3">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-full bg-[#EAF2FF] flex items-center justify-center text-[#2563EB] flex-shrink-0">
                <Ticket className="w-5 h-5" />
              </div>
              <div>
                <span className="text-xs font-semibold text-slate-500 block">Active Tokens</span>
                <span className="text-2xl font-display font-bold text-[#14213D] block leading-tight mt-0.5">
                  {activeTokens.length}
                </span>
              </div>
            </div>
            <div className="flex justify-end pt-1 border-t border-slate-100">
              <Link
                to="/my-tokens"
                className="text-xs font-semibold text-[#2563EB] hover:text-[#1D4ED8] inline-flex items-center gap-1"
              >
                <span>View All</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          {/* Card 2: People Ahead */}
          <div className="p-5 rounded-2xl bg-white border border-slate-200/80 shadow-soft hover:shadow-soft-md hover:-translate-y-0.5 transition-all duration-200 flex flex-col justify-between gap-3">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-full bg-emerald-50 flex items-center justify-center text-emerald-600 flex-shrink-0">
                <Users className="w-5 h-5" />
              </div>
              <div>
                <span className="text-xs font-semibold text-slate-500 block">People Ahead</span>
                <span className="text-2xl font-display font-bold text-[#14213D] block leading-tight mt-0.5">
                  {currentToken ? currentToken.peopleAhead ?? 0 : 0}
                </span>
              </div>
            </div>
            <div className="flex justify-end pt-1 border-t border-slate-100">
              <Link
                to={currentToken ? `/track?id=${currentToken.tokenCode || currentToken.id}` : '/track'}
                className="text-xs font-semibold text-[#2563EB] hover:text-[#1D4ED8] inline-flex items-center gap-1"
              >
                <span>Track Live</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          {/* Card 3: Estimated Wait */}
          <div className="p-5 rounded-2xl bg-white border border-slate-200/80 shadow-soft hover:shadow-soft-md hover:-translate-y-0.5 transition-all duration-200 flex flex-col justify-between gap-3">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-full bg-violet-50 flex items-center justify-center text-violet-600 flex-shrink-0">
                <Clock className="w-5 h-5" />
              </div>
              <div>
                <span className="text-xs font-semibold text-slate-500 block">Estimated Wait</span>
                <span className="text-2xl font-display font-bold text-[#14213D] block leading-tight mt-0.5">
                  {currentToken ? `~ ${currentToken.estimatedWaitMin} min` : '0 min'}
                </span>
              </div>
            </div>
            <div className="flex justify-end pt-1 border-t border-slate-100">
              <button
                type="button"
                onClick={() => handleSelectView('status')}
                className="text-xs font-semibold text-[#2563EB] hover:text-[#1D4ED8] inline-flex items-center gap-1"
              >
                <span>View Details</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Card 4: Last Served */}
          <div className="p-5 rounded-2xl bg-white border border-slate-200/80 shadow-soft hover:shadow-soft-md hover:-translate-y-0.5 transition-all duration-200 flex flex-col justify-between gap-3">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-full bg-amber-50 flex items-center justify-center text-amber-600 flex-shrink-0">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <span className="text-xs font-semibold text-slate-500 block">Last Served</span>
                <span className="text-xl sm:text-[21px] font-display font-bold text-[#14213D] block leading-tight mt-0.5 whitespace-nowrap">
                  {lastServedCode}
                </span>
              </div>
            </div>
            <div className="flex justify-end pt-1 border-t border-slate-100">
              <button
                type="button"
                onClick={() => handleSelectView('history')}
                className="text-xs font-semibold text-[#2563EB] hover:text-[#1D4ED8] inline-flex items-center gap-1"
              >
                <span>View History</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </motion.div>

        {/* Dedicated Focused Views for Sidebar Tabs: My Visit Planner / Payments */}
        {activeView === 'planner' && (
          <VisitPlannerSection
            bookings={tokens}
            payments={payments}
            loading={bookingsLoading}
            error={bookingsError}
            onRetry={() => {
              refreshMyBookings();
              refreshMyPayments();
            }}
            onOpenReceipt={openReceiptModal}
            onOpenBookingModal={() => handleBookNew(null)}
          />
        )}

        {activeView === 'payments' && (
          <PaymentHistorySection
            payments={payments}
            summary={paymentSummary}
            loading={paymentsLoading}
            error={paymentsError}
            onRetry={refreshMyPayments}
            onOpenReceipt={openReceiptModal}
          />
        )}

        {/* 3. Main 2-Column Row: Live Queue Status (Circular Ring + QR + Controls) & Your Recent Activity Timeline */}
        {(activeView === 'tokens' || activeView === 'status' || activeView === 'history') && (
          <>
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Left Card: Live Queue Status */}
          {(activeView === 'tokens' || activeView === 'status') && (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: 0.1 }}
              className="xl:col-span-6 bg-white rounded-2xl p-6 border border-slate-200/80 shadow-soft space-y-5"
            >
              {/* Card Header */}
              <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2.5">
                  <BarChart2 className="w-5 h-5 text-[#2563EB]" />
                  <h2 className="text-base sm:text-lg font-display font-bold text-[#14213D]">
                    Live Queue Status
                  </h2>
                </div>

                {currentToken ? (
                  <span
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${
                      currentToken.status === 'Serving'
                        ? 'bg-[#2563EB] text-white border-[#2563EB]'
                        : 'bg-emerald-50 text-emerald-700 border-emerald-200/70'
                    }`}
                  >
                    <span
                      className={`w-2 h-2 rounded-full animate-pulse ${
                        currentToken.status === 'Serving' ? 'bg-white' : 'bg-emerald-500'
                      }`}
                    />
                    {currentToken.status} {socketConnected ? '• Live' : '• Syncing'}
                  </span>
                ) : (
                  <span className="text-xs font-semibold text-slate-500 bg-[#F7F9FC] px-3 py-1 rounded-full border border-slate-200">
                    {bookingsLoading ? 'Loading...' : 'Standby'}
                  </span>
                )}
              </div>

              {currentToken ? (
                <>
                  {/* Circular Donut Progress + Counter Details */}
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-6 items-center py-2">
                    {/* Circular Ring */}
                    <div className="sm:col-span-5 flex flex-col items-center">
                      <div className="relative w-32 h-32 flex items-center justify-center">
                        <svg className="w-full h-full -rotate-90" viewBox="0 0 128 128">
                          <circle
                            cx="64"
                            cy="64"
                            r={ringRadius}
                            fill="none"
                            stroke="#E2E8F0"
                            strokeWidth="12"
                          />
                          <motion.circle
                            cx="64"
                            cy="64"
                            r={ringRadius}
                            fill="none"
                            stroke="#2563EB"
                            strokeWidth="12"
                            strokeLinecap="round"
                            strokeDasharray={ringCircumference}
                            initial={{ strokeDashoffset: ringCircumference }}
                            animate={{ strokeDashoffset: ringOffset }}
                            transition={{ duration: 0.7, ease: 'easeOut' }}
                          />
                        </svg>
                        <div className="absolute inset-0 flex flex-col items-center justify-center">
                          <span className="text-2xl font-display font-extrabold text-[#14213D]">
                            {queueProgressPercent}%
                          </span>
                        </div>
                      </div>
                      <span className="text-xs font-semibold text-[#14213D] mt-2">
                        Queue Progress
                      </span>
                    </div>

                    {/* Right Side Details */}
                    <div className="sm:col-span-7 space-y-3.5 sm:border-l border-slate-100 sm:pl-6">
                      <div className="flex items-center gap-3 text-sm">
                        <div className="w-8 h-8 rounded-lg bg-[#EAF2FF] text-[#2563EB] flex items-center justify-center flex-shrink-0">
                          <Users className="w-4 h-4" />
                        </div>
                        <div>
                          <p className="font-bold text-[#14213D]">
                            {currentToken.peopleAhead} People Ahead
                          </p>
                          <p className="text-[11px] text-slate-500">
                            Token {currentToken.tokenCode} • Pos #{currentToken.positionInQueue} •{' '}
                            <span className="font-semibold text-[#2563EB]">
                              {currentToken.feeFormatted || 'Free'}
                            </span>
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 text-sm">
                        <div className="w-8 h-8 rounded-lg bg-[#EAF2FF] text-[#2563EB] flex items-center justify-center flex-shrink-0">
                          <Monitor className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="font-bold text-[#14213D] truncate">
                            {currentToken.counterNumber || 'Counter 1'}
                          </p>
                          <p className="text-[11px] text-slate-500 truncate">
                            {currentToken.businessName} • {currentToken.serviceName}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 text-sm">
                        <div className="w-8 h-8 rounded-lg bg-[#EAF2FF] text-[#2563EB] flex items-center justify-center flex-shrink-0">
                          <Clock className="w-4 h-4" />
                        </div>
                        <div>
                          <p className="font-bold text-[#14213D]">
                            ~ {currentToken.estimatedWaitMin} min
                          </p>
                          <p className="text-[11px] text-slate-500">
                            Now Serving: <strong className="text-[#14213D]">{currentToken.currentServing}</strong>
                            {currentToken.bookingType === 'scheduled' && currentToken.slotTime
                              ? ` • ${currentToken.slotTime}`
                              : ''}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Light-Blue Info Strip */}
                  <div className="rounded-xl bg-[#EAF2FF] border border-[#2563EB]/20 px-4 py-2.5 flex items-center gap-2.5 text-xs text-[#14213D] font-medium">
                    <Info className="w-4 h-4 text-[#2563EB] flex-shrink-0" />
                    <span>
                      {currentToken.status === 'Serving'
                        ? `Your token is being called now at ${currentToken.counterNumber || 'the counter'}. Please proceed.`
                        : currentToken.status === 'Near Turn'
                        ? `You are almost up! Please stay near ${currentToken.counterNumber || 'your counter'}.`
                        : 'You are in queue. Updates arrive automatically via real-time live sync.'}
                    </span>
                  </div>

                  {/* Compact Scannable QR Ticket Pass + Live Refresh Control */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-[#F7F9FC] border border-slate-200/80">
                    <div className="flex items-center gap-3.5">
                      <div className="p-1.5 bg-white rounded-xl border border-slate-200 flex-shrink-0">
                        <QRCodeSVG
                          value={currentToken.qrCodeData || currentToken.tokenCode}
                          size={52}
                          level="M"
                          fgColor="#14213D"
                        />
                      </div>
                      <div>
                        <p className="text-xs font-bold text-[#14213D]">
                          Digital QR Pass {currentToken.checkedIn ? '• Checked In ✓' : ''}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          Scan at kiosk • {currentToken.staffName || 'On-Duty Specialist'}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => refreshCustomerData()}
                      className="h-9 px-3.5 rounded-xl bg-[#14213D] hover:bg-[#0f192e] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors flex-shrink-0"
                    >
                      <RotateCw className="w-3.5 h-3.5" />
                      <span>Sync Queue</span>
                    </button>
                  </div>

                  {/* Action Buttons */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <Link
                      to={`/track?id=${currentToken.tokenCode}`}
                      className="h-10 px-4 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-semibold text-xs transition-all flex items-center justify-center gap-1.5"
                    >
                      <span>Full Tracker</span>
                      <ExternalLink className="w-3.5 h-3.5 text-[#EAF2FF]" />
                    </Link>

                    <button
                      type="button"
                      disabled={
                        actionBusyId === currentToken.id || currentToken.bookingType === 'scheduled'
                      }
                      onClick={() => handlePostponeActive(currentToken)}
                      title={
                        currentToken.bookingType === 'scheduled'
                          ? 'Scheduled bookings keep fixed slot windows'
                          : 'Hold position by postponing 10 minutes'
                      }
                      className="h-10 px-4 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-50 text-[#14213D] font-semibold text-xs transition-colors flex items-center justify-center gap-1.5"
                    >
                      <Clock className="w-3.5 h-3.5 text-amber-600" />
                      <span>Postpone 10m</span>
                    </button>

                    <button
                      type="button"
                      disabled={
                        actionBusyId === currentToken.id || currentToken.status === 'Serving'
                      }
                      onClick={() => handleCancelActive(currentToken)}
                      className="h-10 px-4 rounded-xl bg-white border border-rose-200 hover:bg-rose-50 disabled:opacity-50 text-rose-700 font-semibold text-xs transition-colors"
                    >
                      {actionBusyId === currentToken.id ? 'Cancelling...' : 'Cancel Token'}
                    </button>
                  </div>
                </>
              ) : (
                <div className="py-10 text-center space-y-4">
                  <Ticket className="w-11 h-11 text-slate-300 mx-auto" />
                  <h4 className="text-base font-bold text-[#14213D]">No Active Token Right Now</h4>
                  <p className="text-xs text-slate-500 max-w-sm mx-auto">
                    Ready to visit a hospital, bank, salon, or civic office? Select a business to book your spot.
                  </p>
                  <button
                    type="button"
                    onClick={() => handleBookNew(null)}
                    className="ql-btn-primary h-10 px-5"
                  >
                    <span>Book Your Digital Token</span>
                    <ArrowRight className="w-4 h-4 text-[#EAF2FF]" />
                  </button>
                </div>
              )}
            </motion.div>
          )}

          {/* Right Card: Your Recent Activity Timeline */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, delay: 0.14 }}
            className={`${
              activeView === 'history' ? 'xl:col-span-12' : 'xl:col-span-6'
            } bg-white rounded-2xl p-6 border border-slate-200/80 shadow-soft space-y-5`}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <History className="w-5 h-5 text-[#2563EB]" />
                <h2 className="text-base sm:text-lg font-display font-bold text-[#14213D]">
                  Your Recent Activity
                </h2>
              </div>
              <Link
                to="/my-tokens"
                className="text-xs font-semibold text-[#2563EB] hover:text-[#1D4ED8] inline-flex items-center gap-1"
              >
                <span>View All</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {recentActivityTokens.length === 0 ? (
              <p className="text-xs text-slate-500 py-8 text-center">
                No booking activity yet. Book your first digital token to get started.
              </p>
            ) : (
              <div className="relative pl-6 space-y-5 before:content-[''] before:absolute before:left-[7px] before:top-2 before:bottom-2 before:w-0.5 before:bg-[#EAF2FF]">
                {recentActivityTokens.map((item) => {
                  const code = item.tokenCode || item.id;
                  const isServing = item.status === 'Serving';
                  const isNearTurn = item.status === 'Near Turn';
                  const isActive = item.status === 'Confirmed' || item.status === 'Waiting' || isNearTurn;
                  const isCancelled = item.status === 'Cancelled' || item.status === 'No Show';

                  const badgeClass = isServing
                    ? 'bg-[#2563EB] text-white'
                    : isNearTurn
                    ? 'bg-amber-50 text-amber-800 border border-amber-200'
                    : isActive
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/70'
                    : isCancelled
                    ? 'bg-rose-50 text-rose-700 border border-rose-200/70'
                    : 'bg-[#EAF2FF] text-[#2563EB] border border-[#2563EB]/15';

                  return (
                    <div key={item.id} className="relative flex items-center justify-between gap-3">
                      <span className="absolute -left-6 top-1.5 w-3.5 h-3.5 rounded-full bg-[#2563EB] ring-4 ring-white" />
                      <div className="min-w-0">
                        <p className="text-xs sm:text-sm font-bold text-[#14213D] truncate">
                          {item.serviceName} ({code})
                        </p>
                        <p className="text-[11px] text-slate-500 truncate mt-0.5">
                          {item.businessName} • {item.bookedAt} • {item.feeFormatted || 'Free'}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 flex-shrink-0">
                        <span className={`px-3 py-1 rounded-full text-[11px] font-semibold ${badgeClass}`}>
                          {item.status}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </motion.div>
        </div>

        {/* 4. Secondary Row: Booking History & Upcoming Scheduled Table, Recommended Businesses & Live Notifications */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* History / Scheduled / Cancelled Table */}
          {(activeView === 'tokens' || activeView === 'history') && (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: 0.16 }}
              className="xl:col-span-7 bg-white rounded-2xl p-6 border border-slate-200/80 shadow-soft space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
                <h3 className="text-base font-display font-bold text-[#14213D] flex items-center gap-2">
                  <History className="w-4 h-4 text-[#2563EB]" />
                  <span>Bookings & History</span>
                </h3>
                <div className="flex flex-wrap items-center gap-1.5">
                  {[
                    { id: 'all', label: 'All' },
                    { id: 'scheduled', label: `Scheduled (${upcomingScheduledTokens.length})` },
                    { id: 'completed', label: `Completed (${completedTokens.length})` },
                    { id: 'cancelled', label: `Cancelled (${cancelledTokens.length})` },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setHistoryFilter(tab.id)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                        historyFilter === tab.id
                          ? 'bg-[#2563EB] text-white'
                          : 'bg-[#F7F9FC] text-slate-600 hover:text-[#14213D]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              {filteredHistory.length === 0 ? (
                <p className="text-xs text-slate-500 py-6 text-center">
                  No bookings found in this category yet.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-[#F7F9FC] text-slate-500 uppercase text-[11px] font-semibold border-b border-slate-100">
                        <th className="py-3 px-4">Token</th>
                        <th className="py-3 px-4">Business & Service</th>
                        <th className="py-3 px-4">Fee</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4 text-right">Details</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredHistory.map((item) => (
                        <tr key={item.id} className="hover:bg-slate-50/70 transition-colors">
                          <td className="py-3.5 px-4 font-mono font-bold text-[#14213D]">
                            {item.tokenCode}
                          </td>
                          <td className="py-3.5 px-4">
                            <p className="font-semibold text-[#14213D]">{item.businessName}</p>
                            <p className="text-[11px] text-slate-500">
                              {item.serviceName} • {item.slotTime || item.bookedAt}
                            </p>
                          </td>
                          <td className="py-3.5 px-4 font-mono font-semibold text-[#14213D]">
                            {item.feeFormatted || 'Free'}
                          </td>
                          <td className="py-3.5 px-4">
                            <span
                              className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${
                                item.status === 'Completed'
                                  ? 'text-emerald-700 bg-emerald-50 border-emerald-200'
                                  : item.status === 'Cancelled' || item.status === 'No Show'
                                  ? 'text-rose-700 bg-rose-50 border-rose-200'
                                  : 'text-[#2563EB] bg-[#EAF2FF] border-[#2563EB]/20'
                              }`}
                            >
                              {item.status.toUpperCase()}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            <Link
                              to={`/track?id=${item.tokenCode}`}
                              className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-[#14213D] hover:bg-[#EAF2FF] hover:text-[#2563EB] transition-colors inline-flex items-center"
                            >
                              View
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </motion.div>
          )}

          {/* Right Stack: Recommended Businesses + Notifications */}
          <div className={`${activeView === 'status' ? 'xl:col-span-12 grid grid-cols-1 md:grid-cols-2 gap-6' : 'xl:col-span-5 space-y-6'}`}>
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: 0.18 }}
              className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-soft space-y-4"
            >
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div>
                  <h3 className="text-base font-display font-bold text-[#14213D]">
                    Recommended Businesses
                  </h3>
                  <p className="text-xs text-slate-500">
                    Popular locations with shortest wait times
                  </p>
                </div>
                <Link
                  to="/explore"
                  className="text-xs font-semibold text-[#2563EB] hover:underline"
                >
                  Browse All
                </Link>
              </div>

              <div className="space-y-3">
                {filteredRecommended.slice(0, 3).map((biz) => (
                  <div
                    key={biz.id}
                    className="p-3.5 rounded-xl border border-slate-200/80 hover:border-[#2563EB]/40 transition-all flex items-center justify-between gap-3 bg-[#F7F9FC] hover:bg-white group"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={biz.image}
                        alt={biz.name}
                        className="w-12 h-12 rounded-xl object-cover ring-1 ring-slate-200 flex-shrink-0"
                      />
                      <div className="min-w-0">
                        <h4 className="text-xs font-bold text-[#14213D] group-hover:text-[#2563EB] transition-colors truncate">
                          {biz.name}
                        </h4>
                        <p className="text-[11px] text-slate-500 truncate">{biz.categoryLabel}</p>
                        <span className="text-[11px] font-semibold text-[#2563EB] block mt-0.5">
                          ~{biz.avgWaitMin}m wait • {biz.currentQueueCount} in line
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleBookNew(biz)}
                      className="h-9 px-3.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold shadow-sm transition-colors whitespace-nowrap flex-shrink-0"
                    >
                      Book
                    </button>
                  </div>
                ))}
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: 0.2 }}
              className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-soft space-y-4"
            >
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <h3 className="text-base font-display font-bold text-[#14213D] flex items-center gap-2">
                  <BellRing className="w-4 h-4 text-[#2563EB]" />
                  <span>Recent Notifications</span>
                  {unreadNotificationsCount > 0 && (
                    <span className="text-[10px] font-bold bg-rose-500 text-white px-2 py-0.5 rounded-full">
                      {unreadNotificationsCount}
                    </span>
                  )}
                </h3>
                {unreadNotificationsCount > 0 ? (
                  <button
                    type="button"
                    onClick={() => markAllNotificationsRead()}
                    className="text-[11px] font-semibold text-[#2563EB] hover:underline"
                  >
                    Mark all read
                  </button>
                ) : (
                  <span className="text-[11px] bg-[#EAF2FF] text-[#2563EB] px-2.5 py-0.5 rounded-full font-semibold">
                    Synced
                  </span>
                )}
              </div>

              <div className="space-y-2.5 text-xs">
                {notifications.length === 0 ? (
                  <p className="text-xs text-slate-500 py-4 text-center">
                    No notifications yet. Booking confirmations and live queue updates appear here.
                  </p>
                ) : (
                  notifications.slice(0, 4).map((notif) => (
                    <button
                      key={notif.id}
                      type="button"
                      onClick={() => {
                        if (!notif.isRead) markNotificationRead(notif.id);
                      }}
                      className={`w-full text-left p-3.5 rounded-xl border transition-colors ${
                        notif.isRead
                          ? 'bg-[#F7F9FC] border-slate-200/80'
                          : 'bg-[#EAF2FF]/70 border-[#2563EB]/30'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-bold text-[#14213D]">{notif.title}</p>
                        {!notif.isRead && (
                          <span className="text-[10px] font-bold text-[#2563EB]">New</span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-600 mt-0.5">{notif.message}</p>
                      <span className="text-[10px] text-slate-400 mt-1 block">
                        {notif.createdAtIST || 'Just now'}
                      </span>
                    </button>
                  ))
                )}
              </div>
            </motion.div>
          </div>
        </div>
          </>
        )}

        {/* 5. My Visit Planner & Payment History Sections on Default Dashboard View */}
        {activeView === 'tokens' && (
          <div className="space-y-6">
            <VisitPlannerSection
              bookings={tokens}
              payments={payments}
              loading={bookingsLoading}
              error={bookingsError}
              onRetry={() => {
                refreshMyBookings();
                refreshMyPayments();
              }}
              onOpenReceipt={openReceiptModal}
              onOpenBookingModal={() => handleBookNew(null)}
            />

            <PaymentHistorySection
              payments={payments}
              summary={paymentSummary}
              loading={paymentsLoading}
              error={paymentsError}
              onRetry={refreshMyPayments}
              onOpenReceipt={openReceiptModal}
            />
          </div>
        )}
      </div>

      <BookingModal
        isOpen={bookingModalOpen}
        onClose={() => setBookingModalOpen(false)}
        initialBusiness={selectedBizForBooking}
      />

      <PaymentReceiptModal
        isOpen={receiptModalOpen}
        onClose={() => setReceiptModalOpen(false)}
        receipt={receiptData}
        loading={receiptLoading}
        error={receiptError}
        onRetry={() => openReceiptModal(selectedReceiptId)}
      />
    </CustomerSidebar>
  );
};
