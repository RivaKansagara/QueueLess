import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Ticket,
  ArrowRight,
  Volume2,
  QrCode,
  X,
  Calendar,
  CheckCircle2,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useQueue } from '../context/QueueContext';
import { CustomerSidebar } from '../components/layout/CustomerSidebar';
import { DigitalTicketPass } from '../components/booking/DigitalTicketPass';

const ACTIVE_STATUSES = new Set(['Confirmed', 'Waiting', 'Near Turn', 'Serving']);

export const MyTokensPage = () => {
  const { tokens, bookingsLoading, cancelToken, checkInToken, addToast } = useQueue();
  const [activeTab, setActiveTab] = useState('active'); // 'active' | 'scheduled' | 'history'
  const [qrModalToken, setQrModalToken] = useState(null);
  const [busyId, setBusyId] = useState('');

  const activeTokens = tokens.filter((t) => ACTIVE_STATUSES.has(t.status));
  const scheduledTokens = tokens.filter(
    (t) => t.bookingType === 'scheduled' && ACTIVE_STATUSES.has(t.status)
  );
  const pastTokens = tokens.filter((t) => !ACTIVE_STATUSES.has(t.status));

  const displayed =
    activeTab === 'active'
      ? activeTokens
      : activeTab === 'scheduled'
      ? scheduledTokens
      : pastTokens;

  const handleCancel = async (token) => {
    if (!token || busyId) return;
    setBusyId(token.id);
    try {
      await cancelToken(token.id);
    } catch (err) {
      addToast({
        title: 'Cancellation Error',
        message: err.message || 'Could not cancel booking.',
        type: 'error',
      });
    } finally {
      setBusyId('');
    }
  };

  const handleCheckIn = async (token) => {
    if (!token || busyId || token.checkedIn) return;
    setBusyId(token.id);
    try {
      const updated = await checkInToken({
        bookingId: token.id,
        qrToken: token.qrCodeData,
      });
      if (qrModalToken?.id === updated.id) setQrModalToken(updated);
    } catch (err) {
      addToast({
        title: 'Check-In Failed',
        message: err.message || 'QR verification failed.',
        type: 'error',
      });
    } finally {
      setBusyId('');
    }
  };

  return (
    <CustomerSidebar activeKey="tokens" activeTokenCount={activeTokens.length}>
      <div className="p-5 sm:p-8 max-w-5xl mx-auto space-y-7">
        {/* Page Header */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white rounded-2xl p-6 sm:p-7 border border-slate-200/80 shadow-soft flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EAF2FF] text-[#2563EB] text-xs font-semibold uppercase tracking-wider mb-2">
              <Ticket className="w-3.5 h-3.5" />
              Visitor Hub
            </span>
            <h1 className="text-2xl sm:text-3xl font-display font-bold text-[#14213D] tracking-tight">
              My Digital Tokens
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              Track active queues, inspect signed QR passes, manage scheduled slots, and review past visits.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link to="/user/settings" className="ql-btn-secondary h-10 px-4">
              <Volume2 className="w-4 h-4 text-[#2563EB]" />
              <span>Profile & Settings</span>
            </Link>
            <Link to="/explore" className="ql-btn-primary h-10 px-5">
              <span>Book New Token</span>
              <ArrowRight className="w-4 h-4 text-[#EAF2FF]" />
            </Link>
          </div>
        </motion.div>

        {/* Tab Buttons */}
        <div className="flex items-center gap-2 p-1.5 bg-white rounded-xl border border-slate-200 shadow-sm max-w-md">
          <button
            onClick={() => setActiveTab('active')}
            className={`flex-1 h-9 text-xs font-semibold rounded-lg transition-all ${
              activeTab === 'active'
                ? 'bg-[#2563EB] text-white shadow-sm'
                : 'text-slate-600 hover:text-[#14213D]'
            }`}
          >
            Active ({activeTokens.length})
          </button>
          <button
            onClick={() => setActiveTab('scheduled')}
            className={`flex-1 h-9 text-xs font-semibold rounded-lg transition-all ${
              activeTab === 'scheduled'
                ? 'bg-[#2563EB] text-white shadow-sm'
                : 'text-slate-600 hover:text-[#14213D]'
            }`}
          >
            Scheduled ({scheduledTokens.length})
          </button>
          <button
            onClick={() => setActiveTab('history')}
            className={`flex-1 h-9 text-xs font-semibold rounded-lg transition-all ${
              activeTab === 'history'
                ? 'bg-[#2563EB] text-white shadow-sm'
                : 'text-slate-600 hover:text-[#14213D]'
            }`}
          >
            History ({pastTokens.length})
          </button>
        </div>

        {/* Token Cards Grid */}
        {bookingsLoading && tokens.length === 0 ? (
          <div className="bg-white rounded-2xl p-12 text-center border border-slate-200/80 shadow-soft">
            <span className="w-7 h-7 border-2 border-[#2563EB] border-t-transparent rounded-full animate-spin inline-block mb-3" />
            <p className="text-sm font-semibold text-[#14213D]">Loading your bookings...</p>
          </div>
        ) : displayed.length === 0 ? (
          <div className="bg-white rounded-2xl p-12 text-center border border-slate-200/80 shadow-soft">
            <Ticket className="w-12 h-12 text-slate-300 mx-auto mb-3" />
            <h3 className="text-base font-bold text-[#14213D]">
              No {activeTab} bookings found
            </h3>
            <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
              {activeTab === 'active'
                ? 'You do not have any tokens currently active in queue. Explore businesses to book your digital token!'
                : activeTab === 'scheduled'
                ? 'You do not have any upcoming scheduled appointments.'
                : 'Your completed and cancelled bookings will appear here.'}
            </p>
            <Link to="/explore" className="mt-6 ql-btn-primary h-10 px-5">
              <span>Explore Businesses</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {displayed.map((token) => {
              const code = token.tokenCode || token.id;
              const isActive = ACTIVE_STATUSES.has(token.status);
              const isServing = token.status === 'Serving';
              const isNearTurn = token.status === 'Near Turn';
              const isCancelled = token.status === 'Cancelled' || token.status === 'No Show';

              return (
                <div
                  key={token.id}
                  className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-soft hover:shadow-soft-md hover:-translate-y-0.5 transition-all duration-200 flex flex-col justify-between space-y-4"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xl font-bold text-[#14213D]">{code}</span>
                      <span
                        className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full uppercase tracking-wider ${
                          isServing
                            ? 'bg-[#2563EB] text-white'
                            : isNearTurn
                            ? 'bg-amber-50 text-amber-800 border border-amber-200'
                            : isCancelled
                            ? 'bg-rose-50 text-rose-700 border border-rose-200'
                            : !isActive
                            ? 'bg-slate-100 text-slate-700'
                            : 'bg-[#EAF2FF] text-[#2563EB]'
                        }`}
                      >
                        {token.status}
                      </span>
                    </div>

                    <h3 className="text-base font-bold text-[#14213D] mt-2">{token.serviceName}</h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {token.businessName} • {token.counterNumber || 'Counter 1'} •{' '}
                      <strong className="text-[#14213D]">{token.feeFormatted || 'Free'}</strong>
                    </p>
                    <p className="text-[11px] text-slate-500 mt-1 flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-[#2563EB]" />
                      <span>
                        {token.bookingType === 'scheduled' ? 'Scheduled: ' : 'Walk-in: '}
                        {token.bookingDate} • {token.slotTime}
                      </span>
                    </p>
                  </div>

                  {/* Queue Status Pill */}
                  {isActive && (
                    <div className="p-4 rounded-xl bg-[#F7F9FC] border border-slate-200/80 flex items-center justify-between text-xs">
                      <div>
                        <span className="text-slate-500 block text-[11px] font-semibold uppercase">
                          Ahead in Line
                        </span>
                        <span className="font-bold text-[#2563EB] text-sm">
                          {token.peopleAhead ?? 0} people
                        </span>
                      </div>
                      <div className="text-center">
                        <span className="text-slate-500 block text-[11px] font-semibold uppercase">
                          Now Serving
                        </span>
                        <span className="font-mono font-bold text-[#14213D] text-sm">
                          {token.currentServing}
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="text-slate-500 block text-[11px] font-semibold uppercase">
                          Est. Wait
                        </span>
                        <span className="font-bold text-[#14213D] text-sm">
                          ~{token.estimatedWaitMin ?? 0} mins
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Actions */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
                    <div className="flex items-center gap-3">
                      <Link
                        to={`/track?id=${code}`}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2563EB] hover:text-[#1D4ED8]"
                      >
                        <span>Track Live</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>

                      <button
                        type="button"
                        onClick={() => setQrModalToken(token)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#14213D] hover:text-[#2563EB]"
                      >
                        <QrCode className="w-3.5 h-3.5 text-[#2563EB]" />
                        <span>QR Pass</span>
                      </button>
                    </div>

                    {isActive && token.status !== 'Serving' && (
                      <button
                        type="button"
                        disabled={busyId === token.id}
                        onClick={() => handleCancel(token)}
                        className="text-xs text-rose-600 hover:text-rose-700 disabled:opacity-50 font-semibold"
                      >
                        {busyId === token.id ? 'Cancelling...' : 'Cancel Token'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* QR Pass Modal with One-Time Check-In */}
      <AnimatePresence>
        {qrModalToken && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#14213D]/55 backdrop-blur-sm">
            <div className="relative w-full max-w-md space-y-3">
              <button
                type="button"
                onClick={() => setQrModalToken(null)}
                aria-label="Close QR pass"
                className="absolute -top-3 -right-3 z-20 w-9 h-9 rounded-full bg-white text-[#14213D] shadow-lg flex items-center justify-center hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>

              <DigitalTicketPass
                token={qrModalToken}
                onClose={() => setQrModalToken(null)}
              />

              {ACTIVE_STATUSES.has(qrModalToken.status) && !qrModalToken.checkedIn && (
                <button
                  type="button"
                  disabled={busyId === qrModalToken.id}
                  onClick={() => handleCheckIn(qrModalToken)}
                  className="w-full h-11 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-bold uppercase tracking-wider shadow-lg flex items-center justify-center gap-2"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>
                    {busyId === qrModalToken.id
                      ? 'Verifying QR Check-In...'
                      : 'Verify Arrival QR Check-In'}
                  </span>
                </button>
              )}
            </div>
          </div>
        )}
      </AnimatePresence>
    </CustomerSidebar>
  );
};
