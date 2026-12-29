import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CalendarDays,
  Clock,
  Building2,
  Ticket,
  Receipt,
  RefreshCw,
  AlertCircle,
  Search,
  CheckCircle2,
  XCircle,
  Hourglass,
  ArrowUpRight,
  Plus,
} from 'lucide-react';

const UPCOMING_STATUSES = new Set(['Confirmed', 'Waiting', 'Near Turn', 'Serving']);
const CANCELLED_STATUSES = new Set(['Cancelled', 'No Show']);

function getQueueStatusBadge(status) {
  switch (status) {
    case 'Serving':
      return {
        label: 'Serving Now',
        classes: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      };
    case 'Near Turn':
      return {
        label: 'Near Turn',
        classes: 'bg-amber-50 text-amber-700 border-amber-200',
      };
    case 'Waiting':
      return {
        label: 'Waiting',
        classes: 'bg-blue-50 text-[#2563EB] border-blue-200',
      };
    case 'Confirmed':
      return {
        label: 'Confirmed',
        classes: 'bg-indigo-50 text-indigo-700 border-indigo-200',
      };
    case 'Completed':
      return {
        label: 'Completed',
        classes: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      };
    case 'Cancelled':
      return {
        label: 'Cancelled',
        classes: 'bg-slate-100 text-slate-600 border-slate-200',
      };
    case 'No Show':
      return {
        label: 'No Show',
        classes: 'bg-red-50 text-red-700 border-red-200',
      };
    default:
      return {
        label: status || 'Scheduled',
        classes: 'bg-slate-100 text-slate-700 border-slate-200',
      };
  }
}

function resolveVisitPaymentBadge(visit, paymentByBookingOrOrder) {
  if (visit.kind === 'failed_payment') {
    if (visit.status === 'refund_required') {
      return {
        label: 'Refund Required',
        classes: 'bg-amber-50 text-amber-700 border-amber-200',
      };
    }
    if (visit.status === 'cancelled') {
      return {
        label: 'Cancelled',
        classes: 'bg-slate-100 text-slate-600 border-slate-200',
      };
    }
    return {
      label: 'Failed',
      classes: 'bg-red-50 text-red-700 border-red-200',
    };
  }

  const linkedPayment =
    paymentByBookingOrOrder.get(visit.paymentId) ||
    paymentByBookingOrOrder.get(visit.id) ||
    paymentByBookingOrOrder.get(visit.razorpayOrderId);

  if (linkedPayment?.status === 'refund_required' || visit.paymentStatus === 'refunded') {
    return {
      label: 'Refund Required',
      classes: 'bg-amber-50 text-amber-700 border-amber-200',
    };
  }

  if (linkedPayment?.status === 'failed') {
    return {
      label: 'Failed',
      classes: 'bg-red-50 text-red-700 border-red-200',
    };
  }

  if (linkedPayment?.status === 'cancelled') {
    return {
      label: 'Cancelled',
      classes: 'bg-slate-100 text-slate-600 border-slate-200',
    };
  }

  if (visit.paymentStatus === 'paid' || linkedPayment?.status === 'paid') {
    return {
      label: `Paid${visit.amountPaidFormatted ? ` (${visit.amountPaidFormatted})` : ''}`,
      classes: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    };
  }

  if (visit.status === 'Cancelled' && visit.isPaidService) {
    return {
      label: 'Cancelled',
      classes: 'bg-slate-100 text-slate-600 border-slate-200',
    };
  }

  return {
    label: 'Free',
    classes: 'bg-slate-100 text-slate-700 border-slate-200',
  };
}

function getVisitWaitSummary(visit) {
  if (!UPCOMING_STATUSES.has(visit.status)) {
    if (visit.status === 'Completed') return 'Visit completed';
    if (visit.status === 'Cancelled') return 'Booking cancelled';
    if (visit.status === 'No Show') return 'Marked as no-show';
    return '—';
  }

  if (visit.status === 'Serving') {
    return visit.counterNumber ? `Serving at Counter ${visit.counterNumber}` : 'Your turn now';
  }

  const wait = Number.isFinite(visit.estimatedWaitMin) ? visit.estimatedWaitMin : null;
  const ahead = Number.isFinite(visit.peopleAhead) ? visit.peopleAhead : null;

  if (wait !== null && ahead !== null) {
    return `~${wait} min (${ahead} ${ahead === 1 ? 'person' : 'people'} ahead)`;
  }
  if (wait !== null) {
    return `~${wait} min`;
  }
  if (ahead !== null) {
    return `${ahead} ${ahead === 1 ? 'person' : 'people'} ahead`;
  }
  return 'Queue tracking live';
}

function getSortTimestamp(item) {
  const raw = item.slotStartAt || item.bookedAt || item.createdAt || item.bookingDate;
  const ms = raw ? new Date(raw).getTime() : 0;
  return Number.isFinite(ms) ? ms : 0;
}

/**
 * Dynamic My Visit Planner section displaying upcoming visits, completed history,
 * cancelled/missed visits, live wait estimates, and payment statuses from MongoDB.
 */
export default function VisitPlannerSection({
  bookings = [],
  payments = [],
  loading = false,
  error = null,
  onRetry,
  onOpenReceipt,
  onOpenBookingModal,
  defaultTab = 'upcoming',
}) {
  const [plannerTab, setPlannerTab] = useState(defaultTab);
  const [query, setQuery] = useState('');

  const paymentByBookingOrOrder = useMemo(() => {
    const map = new Map();
    for (const p of payments) {
      if (p.id) map.set(p.id, p);
      if (p.paymentId) map.set(p.paymentId, p);
      if (p.bookingId) map.set(p.bookingId, p);
      if (p.razorpayOrderId) map.set(p.razorpayOrderId, p);
    }
    return map;
  }, [payments]);

  const { upcomingVisits, completedVisits, cancelledVisits, allVisits } = useMemo(() => {
    const normalizedBookings = bookings.map((b) => ({
      ...b,
      kind: 'booking',
      displayDate: b.bookingDate || b.dateKey || '—',
      arrivalTime: b.slotTime || b.bookingTime || 'Walk-in',
    }));

    // Include unpaid/abandoned failed/cancelled/refund_required payment attempts that never created a booking
    const unmatchedFailedPayments = payments
      .filter(
        (p) =>
          !p.bookingId &&
          (p.status === 'failed' || p.status === 'cancelled' || p.status === 'refund_required')
      )
      .map((p) => ({
        kind: 'failed_payment',
        id: p.id,
        paymentId: p.paymentId || p.id,
        razorpayOrderId: p.razorpayOrderId,
        businessName: p.businessName || 'QueueLess Business',
        serviceName: p.serviceName || 'Paid Service',
        bookingType: p.bookingType || 'walk_in',
        displayDate: p.dateKey || p.createdDateIST || '—',
        arrivalTime: p.slotTime || (p.bookingType === 'walk_in' ? 'Walk-in' : '—'),
        tokenCode: p.tokenCode || 'Not Issued',
        status: p.status === 'refund_required' ? 'Cancelled' : p.status === 'cancelled' ? 'Cancelled' : 'Payment Failed',
        paymentStatus: p.status,
        failureReason: p.failureReason,
        amountPaidFormatted: p.amountFormatted,
        createdAt: p.createdAt,
        receiptLookupId: p.id || p.paymentId,
      }));

    const upcoming = normalizedBookings
      .filter((b) => UPCOMING_STATUSES.has(b.status))
      .sort((a, b) => getSortTimestamp(a) - getSortTimestamp(b));

    const completed = normalizedBookings
      .filter((b) => b.status === 'Completed')
      .sort((a, b) => getSortTimestamp(b) - getSortTimestamp(a));

    const cancelled = [
      ...normalizedBookings.filter((b) => CANCELLED_STATUSES.has(b.status)),
      ...unmatchedFailedPayments,
    ].sort((a, b) => getSortTimestamp(b) - getSortTimestamp(a));

    const all = [...upcoming, ...completed, ...cancelled];

    return {
      upcomingVisits: upcoming,
      completedVisits: completed,
      cancelledVisits: cancelled,
      allVisits: all,
    };
  }, [bookings, payments]);

  const activeList = useMemo(() => {
    const source =
      plannerTab === 'upcoming'
        ? upcomingVisits
        : plannerTab === 'completed'
        ? completedVisits
        : plannerTab === 'cancelled'
        ? cancelledVisits
        : allVisits;

    const q = query.trim().toLowerCase();
    if (!q) return source;
    return source.filter((item) => {
      const hay = `${item.businessName || ''} ${item.serviceName || ''} ${item.tokenCode || ''} ${item.displayDate || ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [plannerTab, upcomingVisits, completedVisits, cancelledVisits, allVisits, query]);

  const tabs = [
    { key: 'upcoming', label: 'Upcoming Visits', count: upcomingVisits.length },
    { key: 'completed', label: 'Completed History', count: completedVisits.length },
    { key: 'cancelled', label: 'Cancelled & Failed', count: cancelledVisits.length },
    { key: 'all', label: 'All Visits', count: allVisits.length },
  ];

  return (
    <section
      aria-label="My Visit Planner"
      className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden"
    >
      {/* Header */}
      <div className="px-6 py-5 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#EAF2FF] text-[#2563EB] flex items-center justify-center shrink-0">
            <CalendarDays className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-extrabold text-[#14213D]">My Visit Planner</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Your upcoming appointments, live queue wait estimates, completed visits, and booking payment statuses.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 sm:flex-initial sm:w-56">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search visit, token, service..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 bg-[#F7F9FC] text-[#14213D] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB]"
            />
          </div>
          {onOpenBookingModal && (
            <button
              type="button"
              onClick={onOpenBookingModal}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-bold transition shadow-sm"
            >
              <Plus className="w-3.5 h-3.5" />
              Plan New Visit
            </button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="px-6 pt-3 pb-0 border-b border-slate-100 bg-[#F7F9FC]/60 flex items-center gap-2 overflow-x-auto">
        {tabs.map((tab) => {
          const isActive = plannerTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setPlannerTab(tab.key)}
              className={`px-3.5 py-2.5 text-xs font-bold border-b-2 whitespace-nowrap transition flex items-center gap-2 ${
                isActive
                  ? 'border-[#2563EB] text-[#2563EB]'
                  : 'border-transparent text-slate-500 hover:text-[#14213D]'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                  isActive ? 'bg-[#EAF2FF] text-[#2563EB]' : 'bg-slate-200/70 text-slate-600'
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Body */}
      <div className="p-6">
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[1, 2].map((skeleton) => (
              <div
                key={skeleton}
                className="rounded-xl border border-slate-200 p-4 bg-[#F7F9FC] animate-pulse space-y-3"
              >
                <div className="h-4 w-2/5 bg-slate-200 rounded" />
                <div className="h-3 w-3/5 bg-slate-200 rounded" />
                <div className="h-10 w-full bg-slate-200 rounded-lg" />
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="rounded-xl border border-red-200 bg-red-50/70 p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-bold text-red-800">Unable to load your visit planner</p>
                <p className="text-xs text-red-700 mt-0.5">{error}</p>
              </div>
            </div>
            {onRetry && (
              <button
                type="button"
                onClick={onRetry}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-red-200 text-xs font-bold text-red-700 hover:bg-red-100 transition self-start sm:self-auto"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Retry
              </button>
            )}
          </div>
        ) : activeList.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-[#F7F9FC] p-8 text-center">
            <div className="w-12 h-12 rounded-2xl bg-white border border-slate-200 text-slate-400 flex items-center justify-center mx-auto mb-3 shadow-xs">
              {plannerTab === 'completed' ? (
                <CheckCircle2 className="w-5 h-5" />
              ) : plannerTab === 'cancelled' ? (
                <XCircle className="w-5 h-5" />
              ) : (
                <CalendarDays className="w-5 h-5" />
              )}
            </div>
            <p className="text-sm font-bold text-[#14213D]">
              {query.trim()
                ? 'No visits match your search'
                : plannerTab === 'upcoming'
                ? 'No upcoming visits planned'
                : plannerTab === 'completed'
                ? 'No completed visits yet'
                : plannerTab === 'cancelled'
                ? 'No cancelled or failed visits'
                : 'No visits recorded yet'}
            </p>
            <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
              {query.trim()
                ? 'Try searching by a different business name, service, or token number.'
                : 'Book a walk-in token or scheduled appointment to see live queue updates and arrival details here.'}
            </p>
            {!query.trim() && onOpenBookingModal && plannerTab === 'upcoming' && (
              <button
                type="button"
                onClick={onOpenBookingModal}
                className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-bold transition shadow-sm"
              >
                <Plus className="w-3.5 h-3.5" />
                Book a Visit
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {activeList.map((visit) => {
              const queueBadge = getQueueStatusBadge(visit.status);
              const paymentBadge = resolveVisitPaymentBadge(visit, paymentByBookingOrOrder);
              const waitSummary = getVisitWaitSummary(visit);
              const linkedPayment =
                paymentByBookingOrOrder.get(visit.paymentId) ||
                paymentByBookingOrOrder.get(visit.id) ||
                paymentByBookingOrOrder.get(visit.razorpayOrderId);
              const receiptLookupId =
                visit.receiptLookupId || visit.paymentId || linkedPayment?.id || linkedPayment?.paymentId;
              const isUpcoming = visit.kind === 'booking' && UPCOMING_STATUSES.has(visit.status);

              return (
                <div
                  key={`${visit.kind}-${visit.id || visit.razorpayOrderId}`}
                  className="rounded-xl border border-slate-200 bg-white hover:border-[#2563EB]/40 hover:shadow-md transition p-4 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    {/* Top row: Business + Token */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
                          <Building2 className="w-3.5 h-3.5 text-[#2563EB] shrink-0" />
                          <span className="truncate">{visit.businessName || 'QueueLess Partner'}</span>
                          <span className="px-2 py-0.5 rounded-full bg-[#EAF2FF] text-[#2563EB] text-[10px] font-bold uppercase tracking-wide shrink-0">
                            {visit.bookingType === 'scheduled' ? 'Scheduled' : 'Walk-in'}
                          </span>
                        </div>
                        <h3 className="text-sm font-extrabold text-[#14213D] mt-1 truncate">
                          {visit.serviceName}
                        </h3>
                      </div>

                      <div className="px-2.5 py-1.5 rounded-xl bg-[#14213D] text-white text-right shrink-0">
                        <p className="text-[9px] uppercase tracking-wider text-slate-300 font-semibold">
                          Token
                        </p>
                        <p className="text-xs font-extrabold tracking-tight flex items-center gap-1">
                          <Ticket className="w-3 h-3 text-blue-300" />
                          {visit.tokenCode}
                        </p>
                      </div>
                    </div>

                    {/* Visit metadata grid */}
                    <div className="grid grid-cols-2 gap-2.5 rounded-xl bg-[#F7F9FC] p-3 border border-slate-100 text-xs">
                      <div>
                        <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                          Booking Date
                        </p>
                        <p className="font-bold text-[#14213D] mt-0.5">{visit.displayDate}</p>
                      </div>
                      <div>
                        <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                          Arrival Time
                        </p>
                        <p className="font-bold text-[#14213D] mt-0.5 flex items-center gap-1">
                          <Clock className="w-3 h-3 text-[#2563EB] shrink-0" />
                          <span className="truncate">{visit.arrivalTime}</span>
                        </p>
                      </div>
                      <div className="col-span-2 pt-1 border-t border-slate-200/70 flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold text-slate-500 flex items-center gap-1.5">
                          <Hourglass className="w-3.5 h-3.5 text-[#2563EB] shrink-0" />
                          Estimated Wait:
                        </span>
                        <span className="text-[11px] font-bold text-[#14213D] text-right">
                          {waitSummary}
                        </span>
                      </div>
                    </div>

                    {visit.failureReason && visit.kind === 'failed_payment' && (
                      <p className="text-[11px] text-red-600 bg-red-50 border border-red-100 rounded-lg px-2.5 py-1.5">
                        {visit.failureReason}
                      </p>
                    )}
                  </div>

                  {/* Bottom bar: Badges + Actions */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold border ${queueBadge.classes}`}
                      >
                        {queueBadge.label}
                      </span>
                      <span
                        className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold border ${paymentBadge.classes}`}
                      >
                        {paymentBadge.label}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      {receiptLookupId && onOpenReceipt && (
                        <button
                          type="button"
                          onClick={() => onOpenReceipt(receiptLookupId)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-[#EAF2FF] hover:border-[#2563EB]/40 text-[11px] font-bold text-[#14213D] hover:text-[#2563EB] transition"
                        >
                          <Receipt className="w-3.5 h-3.5" />
                          Receipt
                        </button>
                      )}
                      {isUpcoming && (
                        <Link
                          to={`/track?id=${encodeURIComponent(visit.tokenCode)}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#EAF2FF] hover:bg-[#2563EB] text-[#2563EB] hover:text-white text-[11px] font-bold transition"
                        >
                          Track Live
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </Link>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
