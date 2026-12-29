import React, { useState, useEffect, useCallback } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Search,
  Clock,
  CheckCircle2,
  Volume2,
  VolumeX,
  QrCode,
  MapPin,
  Sparkles,
  ArrowRight,
  RotateCw,
  Building2,
  Ticket,
  AlertCircle,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useQueue } from '../context/QueueContext';
import { trackTokenPublicApi } from '../utils/apiClient';
import { getSocketInstance } from '../utils/socketClient';

const ACTIVE_STATUS_SET = new Set(['Confirmed', 'Waiting', 'Near Turn', 'Serving']);

export const LiveTrackPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const tokenQuery = searchParams.get('id');

  const {
    tokens,
    activeTokenId,
    setActiveTokenId,
    activeToken,
    postponeToken,
    checkInToken,
    cancelToken,
    refreshCustomerData,
    soundEnabled,
    toggleSound,
    addToast,
    businesses,
    socketConnected,
    currentUser,
  } = useQueue();

  const [inputTokenId, setInputTokenId] = useState(tokenQuery || '');
  const [showQRModal, setShowQRModal] = useState(false);
  const [trackedPublic, setTrackedPublic] = useState(null);
  const [trackingLoading, setTrackingLoading] = useState(false);
  const [trackingError, setTrackingError] = useState('');
  const [actionBusy, setActionBusy] = useState(false);

  const loadTokenFromBackend = useCallback(async (code) => {
    const clean = String(code || '').trim().toUpperCase();
    if (!clean) {
      setTrackedPublic(null);
      setTrackingError('');
      return;
    }
    setTrackingLoading(true);
    setTrackingError('');
    try {
      const res = await trackTokenPublicApi(clean);
      setTrackedPublic(res?.tracking || null);
    } catch (err) {
      setTrackedPublic(null);
      setTrackingError(err.message || `Token "${clean}" was not found.`);
    } finally {
      setTrackingLoading(false);
    }
  }, []);

  // Sync token from URL query or activeToken
  useEffect(() => {
    if (tokenQuery) {
      const clean = tokenQuery.trim().toUpperCase();
      setActiveTokenId(clean);
      setInputTokenId(clean);
      loadTokenFromBackend(clean);
    } else if (activeToken?.tokenCode) {
      setInputTokenId(activeToken.tokenCode);
      setTrackedPublic(null);
      setTrackingError('');
    }
  }, [tokenQuery, activeToken?.tokenCode, setActiveTokenId, loadTokenFromBackend]);

  const ownedMatch =
    tokens.find(
      (t) =>
        t.tokenCode === (tokenQuery || activeTokenId || '').toUpperCase() ||
        t.id === (tokenQuery || activeTokenId)
    ) ||
    (!tokenQuery ? activeToken : null);

  const current = ownedMatch || trackedPublic;
  const isOwner = Boolean(ownedMatch && currentUser);

  // Subscribe to Socket.IO queue updates for tracked queue room
  useEffect(() => {
    const socket = getSocketInstance();
    if (!socket || !current?.businessId) return undefined;

    socket.emit('queue:subscribe', {
      businessSlug: current.businessId,
      serviceSlug: current.serviceId,
      dateKey: current.dateKey,
    });

    const onQueueUpdate = (summary) => {
      if (summary?.businessId === current.businessId && current.tokenCode) {
        loadTokenFromBackend(current.tokenCode);
      }
    };
    socket.on('queue:updated', onQueueUpdate);

    return () => {
      socket.emit('queue:unsubscribe', {
        businessSlug: current.businessId,
        serviceSlug: current.serviceId,
        dateKey: current.dateKey,
      });
      socket.off('queue:updated', onQueueUpdate);
    };
  }, [current?.businessId, current?.serviceId, current?.dateKey, current?.tokenCode, loadTokenFromBackend]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const clean = inputTokenId.trim().toUpperCase();
    if (clean) {
      setActiveTokenId(clean);
      setSearchParams({ id: clean });
      loadTokenFromBackend(clean);
    }
  };

  const handleRefresh = async () => {
    if (current?.tokenCode) {
      await loadTokenFromBackend(current.tokenCode);
    }
    if (currentUser) {
      await refreshCustomerData();
    }
    addToast({
      title: 'Queue Refreshed',
      message: 'Live queue status synchronized with server.',
      type: 'info',
    });
  };

  const handlePostpone = async () => {
    if (!current?.id || actionBusy) return;
    setActionBusy(true);
    try {
      await postponeToken(current.id, 10);
      await loadTokenFromBackend(current.tokenCode);
    } catch (err) {
      addToast({ title: 'Postpone Notice', message: err.message, type: 'warning' });
    } finally {
      setActionBusy(false);
    }
  };

  const handleCheckIn = async () => {
    if (!current?.id || !current?.qrCodeData || actionBusy || current.checkedIn) return;
    setActionBusy(true);
    try {
      await checkInToken({ bookingId: current.id, qrToken: current.qrCodeData });
      await loadTokenFromBackend(current.tokenCode);
    } catch (err) {
      addToast({ title: 'QR Check-In Error', message: err.message, type: 'error' });
    } finally {
      setActionBusy(false);
    }
  };

  const handleCancel = async () => {
    if (!current?.id || actionBusy) return;
    setActionBusy(true);
    try {
      await cancelToken(current.id);
      await loadTokenFromBackend(current.tokenCode);
    } catch (err) {
      addToast({ title: 'Cancellation Error', message: err.message, type: 'error' });
    } finally {
      setActionBusy(false);
    }
  };

  const matchedBiz = current
    ? businesses.find(
        (b) => b.id === current.businessId || b.name === current.businessName
      )
    : null;

  const getStatusBadge = () => {
    if (!current) return null;
    if (current.status === 'Serving') {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#2563EB] text-white text-xs font-bold ring-2 ring-[#2563EB]/30 animate-pulse">
          <span className="w-2 h-2 rounded-full bg-white"></span>
          NOW SERVING AT COUNTER
        </span>
      );
    }
    if (current.status === 'Near Turn' || (ACTIVE_STATUS_SET.has(current.status) && current.peopleAhead === 0)) {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EAF2FF] text-amber-900 text-xs font-bold border border-amber-300">
          <span className="w-2 h-2 rounded-full bg-amber-600 animate-ping"></span>
          NEAR TURN – PROCEED TOWARD COUNTER
        </span>
      );
    }
    if (current.status === 'Completed') {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold border border-emerald-200">
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
          SERVICE COMPLETED
        </span>
      );
    }
    if (current.status === 'Cancelled' || current.status === 'No Show') {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-50 text-rose-700 text-xs font-bold border border-rose-200">
          {current.status.toUpperCase()}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EAF2FF] text-[#14213D] text-xs font-bold border border-blue-200">
        <span className="w-2 h-2 rounded-full bg-[#2563EB]"></span>
        {current.status.toUpperCase()} IN REAL-TIME QUEUE
      </span>
    );
  };

  return (
    <div className="min-h-screen bg-[#F7F9FC] py-10 md:py-16">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        {/* Top Search & Token Selector Bar */}
        <div className="bg-white rounded-3xl p-5 sm:p-6 shadow-soft border border-slate-200">
          <form onSubmit={handleSearchSubmit} className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#64748B] absolute left-4 top-3.5" />
              <input
                type="text"
                value={inputTokenId}
                onChange={(e) => setInputTokenId(e.target.value)}
                placeholder="Enter your Token ID (e.g. QL-MED-101)..."
                className="w-full pl-11 pr-4 py-3 bg-[#F7F9FC] focus:bg-white text-xs font-mono font-bold text-[#14213D] rounded-2xl border border-slate-200 focus:border-[#2563EB] outline-none uppercase tracking-wider"
              />
            </div>
            <button
              type="submit"
              className="bg-[#2563EB] hover:bg-[#1D4ED8] text-white px-7 py-3 rounded-2xl text-xs font-bold uppercase tracking-wider transition-colors flex items-center justify-center gap-2 shadow-soft"
            >
              <span>Track Live Token</span>
              <ArrowRight className="w-4 h-4 text-[#EAF2FF]" />
            </button>
          </form>

          {/* User's other tokens pills */}
          {tokens.length > 0 && (
            <div className="mt-4 pt-3 border-t border-gray-100 flex items-center gap-2 text-xs overflow-x-auto">
              <span className="text-[#64748B] text-[11px] whitespace-nowrap font-medium">
                Your tokens:
              </span>
              {tokens.map((t) => {
                const code = t.tokenCode || t.id;
                const isCurrent = current && code === current.tokenCode;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setActiveTokenId(code);
                      setSearchParams({ id: code });
                      setInputTokenId(code);
                      loadTokenFromBackend(code);
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-mono font-bold transition-all whitespace-nowrap ${
                      isCurrent
                        ? 'bg-[#14213D] text-white shadow-sm'
                        : 'bg-[#F7F9FC] text-[#14213D] hover:bg-[#EAF2FF] border border-slate-200'
                    }`}
                  >
                    {code}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Loading / Not Found / Empty states */}
        {trackingLoading && !current ? (
          <div className="bg-white rounded-3xl p-12 text-center border border-slate-200 shadow-soft">
            <span className="w-7 h-7 border-2 border-[#2563EB] border-t-transparent rounded-full animate-spin inline-block mb-3" />
            <p className="text-sm font-semibold text-[#14213D]">Fetching live queue position...</p>
          </div>
        ) : trackingError && !current ? (
          <div className="bg-white rounded-3xl p-10 text-center border border-rose-200 shadow-soft space-y-3">
            <AlertCircle className="w-10 h-10 text-rose-500 mx-auto" />
            <h3 className="text-base font-bold text-[#14213D]">Token Not Found</h3>
            <p className="text-xs text-slate-500 max-w-md mx-auto">{trackingError}</p>
            <Link to="/explore" className="ql-btn-primary h-10 px-5 inline-flex items-center gap-2">
              <span>Explore Businesses & Book Token</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        ) : !current ? (
          <div className="bg-white rounded-3xl p-12 text-center border border-slate-200 shadow-soft space-y-3">
            <Ticket className="w-12 h-12 text-slate-300 mx-auto" />
            <h3 className="text-lg font-bold text-[#14213D]">Track Any Active Queue Token</h3>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Enter your token ID above or sign in to track your active walk-in and scheduled bookings in real time.
            </p>
            <div className="pt-2 flex flex-wrap justify-center gap-3">
              <Link to="/explore" className="ql-btn-primary h-10 px-5 inline-flex items-center gap-2">
                <span>Browse Businesses</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              {!currentUser && (
                <Link to="/login" className="ql-btn-secondary h-10 px-5 inline-flex items-center">
                  Sign In to View My Tokens
                </Link>
              )}
            </div>
          </div>
        ) : (
          <div className="bg-white rounded-3xl shadow-soft-lg border border-slate-200 overflow-hidden relative">
            {/* Top Banner with Venue Photograph */}
            <div className="relative h-44 sm:h-52 w-full overflow-hidden">
              <img
                src={matchedBiz?.image || '/images/hospital-waiting.jpg'}
                alt={current.businessName}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0f192e] via-[#14213D]/80 to-transparent"></div>

              <div className="absolute inset-0 p-6 sm:p-8 flex flex-col justify-end text-white">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2 mb-2">
                      <span className="px-2.5 py-0.5 rounded-full bg-white/20 backdrop-blur-md text-[11px] font-bold uppercase tracking-wider text-[#EAF2FF]">
                        {current.categoryLabel || matchedBiz?.categoryLabel || 'Service Venue'}
                      </span>
                      {matchedBiz?.address && (
                        <span className="text-xs text-white/80 flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-[#EAF2FF]" />
                          {matchedBiz.address}
                        </span>
                      )}
                    </div>
                    <h2 className="text-xl sm:text-2xl font-display font-black text-white">
                      {current.businessName}
                    </h2>
                    <p className="text-xs text-white/80 mt-0.5">
                      {current.serviceName}
                      {isOwner && current.customerName ? ` • Visitor: ${current.customerName}` : ''}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={toggleSound}
                      className="p-3 rounded-2xl bg-white/20 backdrop-blur-md hover:bg-white/30 text-white transition-all"
                      title={soundEnabled ? 'Mute chimes' : 'Enable chimes'}
                    >
                      {soundEnabled ? (
                        <Volume2 className="w-5 h-5 text-[#EAF2FF]" />
                      ) : (
                        <VolumeX className="w-5 h-5 text-red-300" />
                      )}
                    </button>
                    {isOwner && current.qrCodeData && (
                      <button
                        onClick={() => setShowQRModal(true)}
                        className="px-4 py-3 rounded-2xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-bold uppercase tracking-wider flex items-center gap-2 shadow-soft transition-all"
                      >
                        <QrCode className="w-4 h-4 text-[#EAF2FF]" />
                        <span>View QR Pass</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Ticket Header & Counter Callout */}
            <div className="p-6 sm:p-8 border-b border-gray-100 bg-[#F7F9FC]/50">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div>
                  <div className="flex flex-wrap items-center gap-3 mb-2">
                    {getStatusBadge()}
                    <span className="text-xs text-[#64748B]">
                      {socketConnected ? 'Socket.IO Live Synced' : 'Auto-Sync Active'}
                    </span>
                  </div>
                  <div className="flex items-baseline gap-3">
                    <span className="text-4xl sm:text-5xl font-mono font-black text-[#14213D] tracking-tight">
                      {current.tokenCode}
                    </span>
                    {ACTIVE_STATUS_SET.has(current.status) && (
                      <span className="text-xs font-bold text-[#2563EB] bg-[#EAF2FF] px-3 py-1 rounded-full uppercase">
                        Pos #{current.positionInQueue || 1}
                      </span>
                    )}
                  </div>
                </div>

                {/* Assigned Counter Pill */}
                <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-soft flex items-center gap-4">
                  <div className="w-12 h-12 rounded-2xl bg-[#EAF2FF] flex items-center justify-center text-[#2563EB]">
                    <Building2 className="w-6 h-6" />
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-bold text-[#64748B] block">
                      Assigned Counter
                    </span>
                    <span className="text-xl sm:text-2xl font-black text-[#14213D] block">
                      {current.counterNumber || 'Counter 1'}
                    </span>
                    <span className="text-[11px] text-[#2563EB] font-semibold block">
                      Serving Now: {current.currentServing}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Key Queue Metrics Row */}
            <div className="p-6 sm:p-8 grid grid-cols-1 sm:grid-cols-3 gap-4 border-b border-gray-100">
              <div className="p-5 rounded-2xl bg-[#F7F9FC] border border-slate-200 text-center">
                <span className="text-[11px] uppercase font-bold text-[#64748B] block">
                  People Ahead of You
                </span>
                <span className="text-3xl font-mono font-black text-[#2563EB] block mt-1">
                  {current.status === 'Serving' ? '0' : current.peopleAhead ?? 0}
                </span>
                <span className="text-[11px] text-[#64748B] mt-1 block">
                  {current.status === 'Serving' ? 'Currently being attended' : 'Visitors in front'}
                </span>
              </div>

              <div className="p-5 rounded-2xl bg-[#F7F9FC] border border-slate-200 text-center">
                <span className="text-[11px] uppercase font-bold text-[#64748B] block">
                  Estimated Wait Time
                </span>
                <span className="text-3xl font-mono font-black text-[#14213D] block mt-1">
                  {current.status === 'Serving' || !ACTIVE_STATUS_SET.has(current.status)
                    ? '0 mins'
                    : `~${current.estimatedWaitMin ?? 0} mins`}
                </span>
                <span className="text-[11px] text-[#64748B] mt-1 block">
                  {current.slotTime || 'Live IST queue projection'}
                </span>
              </div>

              <div className="p-5 rounded-2xl bg-[#F7F9FC] border border-slate-200 text-center">
                <span className="text-[11px] uppercase font-bold text-[#64748B] block">
                  Check-in Status
                </span>
                <span className="text-base font-bold text-emerald-800 block mt-2">
                  {current.checkedIn ? '✓ Verified via QR' : 'Pending Arrival Check-In'}
                </span>
                <span className="text-[11px] text-[#64748B] mt-1 block">
                  {current.checkedInAtIST || 'Show QR code on arrival'}
                </span>
              </div>
            </div>

            {/* Owner Interactive Controls + Live Sync Strip */}
            <div className="p-6 sm:p-8 space-y-6">
              {isOwner && ACTIVE_STATUS_SET.has(current.status) && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <button
                    type="button"
                    disabled={actionBusy || current.bookingType === 'scheduled'}
                    onClick={handlePostpone}
                    className="py-3.5 px-4 rounded-2xl border border-slate-200 hover:bg-[#F7F9FC] disabled:opacity-50 text-xs font-bold text-[#14213D] transition-all flex items-center justify-center gap-2"
                  >
                    <Clock className="w-4 h-4 text-amber-600" />
                    <span>Postpone 10 Mins</span>
                  </button>

                  <button
                    type="button"
                    disabled={actionBusy || current.checkedIn}
                    onClick={handleCheckIn}
                    className={`py-3.5 px-4 rounded-2xl text-xs font-bold transition-all flex items-center justify-center gap-2 ${
                      current.checkedIn
                        ? 'bg-[#EAF2FF] text-[#2563EB] border border-[#2563EB]/20 cursor-default'
                        : 'bg-[#2563EB] text-white hover:bg-[#1D4ED8] shadow-soft'
                    }`}
                  >
                    <CheckCircle2 className="w-4 h-4 text-[#EAF2FF]" />
                    <span>{current.checkedIn ? 'Checked-In ✓' : 'Verify QR Check-In'}</span>
                  </button>

                  <button
                    type="button"
                    disabled={actionBusy || current.status === 'Serving'}
                    onClick={handleCancel}
                    className="py-3.5 px-4 rounded-2xl border border-rose-200 hover:bg-rose-50 disabled:opacity-50 text-xs font-bold text-rose-700 transition-all flex items-center justify-center gap-2"
                  >
                    <span>Cancel Token</span>
                  </button>
                </div>
              )}

              <div className="p-5 rounded-2xl bg-[#EAF2FF]/50 border border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-bold text-[#14213D] flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-[#2563EB]" />
                    Real-Time Queue Synchronization ({socketConnected ? 'Connected' : 'Auto-Polling'})
                  </p>
                  <p className="text-[11px] text-[#64748B] mt-0.5">
                    Queue changes from cancellations, check-ins, and counter updates reflect automatically without page refresh.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleRefresh}
                  className="px-5 py-2.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-bold shadow-soft transition-all flex items-center gap-2 flex-shrink-0"
                >
                  <RotateCw className="w-3.5 h-3.5 text-[#EAF2FF]" />
                  <span>Sync Live Status</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* QR Entry Pass Modal */}
      <AnimatePresence>
        {showQRModal && current && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#14213D]/55 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 10 }}
              className="bg-white rounded-2xl p-6 sm:p-8 max-w-sm w-full text-center shadow-2xl border border-slate-200 relative"
            >
              <div className="w-12 h-12 rounded-2xl bg-[#EAF2FF] flex items-center justify-center text-[#2563EB] mx-auto mb-3">
                <QrCode className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-display font-bold text-[#14213D]">Touchless QR Pass</h3>
              <p className="text-xs text-slate-500 mt-1 mb-6">
                Present this signed QR code at {current.businessName}. One-time verification.
              </p>

              <div className="p-4 bg-[#F7F9FC] rounded-2xl border border-slate-200 inline-block mb-4">
                <QRCodeSVG
                  value={current.qrCodeData || current.tokenCode}
                  size={160}
                  level="H"
                  fgColor="#14213D"
                />
              </div>

              <div className="font-mono text-xl font-black text-[#14213D] mb-4">
                {current.tokenCode}
              </div>

              {!current.checkedIn && isOwner && ACTIVE_STATUS_SET.has(current.status) && (
                <button
                  type="button"
                  disabled={actionBusy}
                  onClick={handleCheckIn}
                  className="w-full h-10 mb-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors"
                >
                  {actionBusy ? 'Verifying...' : 'Verify QR Check-In Now'}
                </button>
              )}

              <button
                onClick={() => setShowQRModal(false)}
                className="w-full h-11 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-800 transition-colors"
              >
                Close Pass
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
