import React, { useMemo, useState } from 'react';
import {
  Receipt,
  CreditCard,
  CheckCircle2,
  XCircle,
  AlertCircle,
  RefreshCw,
  Printer,
  ShieldCheck,
  Building2,
  CalendarDays,
  Ticket,
} from 'lucide-react';
import { Modal } from '../common/Modal';

function getPaymentStatusBadge(status) {
  switch (status) {
    case 'paid':
      return {
        label: 'Paid',
        classes: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      };
    case 'failed':
      return {
        label: 'Failed',
        classes: 'bg-red-50 text-red-700 border-red-200',
      };
    case 'cancelled':
      return {
        label: 'Cancelled',
        classes: 'bg-slate-100 text-slate-600 border-slate-200',
      };
    case 'refund_required':
      return {
        label: 'Refund Required',
        classes: 'bg-amber-50 text-amber-700 border-amber-200',
      };
    case 'created':
    default:
      return {
        label: 'Pending',
        classes: 'bg-blue-50 text-[#2563EB] border-blue-200',
      };
  }
}

/**
 * Payment Receipt Modal powered directly by GET /api/payments/:id/receipt.
 */
export function PaymentReceiptModal({
  isOpen,
  onClose,
  receipt,
  loading = false,
  error = null,
  onRetry,
}) {
  const statusBadge = getPaymentStatusBadge(receipt?.status);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Payment Receipt"
      subtitle={receipt?.receiptNumber ? `Receipt #${receipt.receiptNumber}` : 'Official QueueLess transaction record'}
      maxWidth="max-w-lg"
    >
      {loading ? (
        <div className="py-10 flex flex-col items-center justify-center gap-3 text-slate-500">
          <div className="w-8 h-8 rounded-full border-2 border-[#2563EB] border-t-transparent animate-spin" />
          <p className="text-xs font-semibold">Fetching verified receipt from server...</p>
        </div>
      ) : error ? (
        <div className="rounded-xl border border-red-200 bg-red-50 p-5 space-y-3">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-bold text-red-800">Unable to load payment receipt</p>
              <p className="text-xs text-red-700 mt-0.5">{error}</p>
            </div>
          </div>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-red-200 text-xs font-bold text-red-700 hover:bg-red-100 transition"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Retry
            </button>
          )}
        </div>
      ) : receipt ? (
        <div className="space-y-4">
          {/* Amount & Status Banner */}
          <div className="rounded-2xl bg-[#F7F9FC] border border-slate-200 p-4 flex items-center justify-between gap-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Transaction Amount
              </p>
              <p className="text-2xl font-extrabold text-[#14213D] mt-0.5">
                {receipt.amountFormatted || `₹${receipt.amountInr ?? 0}`}
              </p>
              <p className="text-xs text-slate-500 mt-0.5">
                {receipt.paidAtIST || receipt.createdAtIST || '—'}
              </p>
            </div>

            <div className="flex flex-col items-end gap-1.5">
              <span
                className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-bold border ${statusBadge.classes}`}
              >
                {statusBadge.label}
              </span>
              {receipt.razorpaySignatureVerified ? (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Signature Verified
                </span>
              ) : receipt.paymentGateway === 'demo' ? (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2563EB]">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Demo Gateway (Dev)
                </span>
              ) : null}
            </div>
          </div>

          {/* Booking & Service Details */}
          <div className="rounded-xl border border-slate-200 divide-y divide-slate-100 text-xs">
            <div className="px-4 py-2.5 flex items-center justify-between gap-4">
              <span className="text-slate-500 font-medium flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-[#2563EB]" />
                Business
              </span>
              <span className="font-bold text-[#14213D] text-right">{receipt.businessName || '—'}</span>
            </div>
            <div className="px-4 py-2.5 flex items-center justify-between gap-4">
              <span className="text-slate-500 font-medium">Service</span>
              <span className="font-bold text-[#14213D] text-right">{receipt.serviceName || '—'}</span>
            </div>
            <div className="px-4 py-2.5 flex items-center justify-between gap-4">
              <span className="text-slate-500 font-medium flex items-center gap-1.5">
                <Ticket className="w-3.5 h-3.5 text-[#2563EB]" />
                Queue Token
              </span>
              <span className="font-bold text-[#14213D] text-right">
                {receipt.tokenCode || 'Not Issued'}
                {receipt.bookingStatus ? ` (${receipt.bookingStatus})` : ''}
              </span>
            </div>
            <div className="px-4 py-2.5 flex items-center justify-between gap-4">
              <span className="text-slate-500 font-medium flex items-center gap-1.5">
                <CalendarDays className="w-3.5 h-3.5 text-[#2563EB]" />
                Visit Date & Time
              </span>
              <span className="font-bold text-[#14213D] text-right">
                {receipt.dateKey || '—'}
                {receipt.slotTime ? ` · ${receipt.slotTime}` : ''}
              </span>
            </div>
            <div className="px-4 py-2.5 flex items-center justify-between gap-4">
              <span className="text-slate-500 font-medium">Customer</span>
              <span className="font-bold text-[#14213D] text-right">
                {receipt.customerName || '—'}
                {receipt.customerEmail ? ` · ${receipt.customerEmail}` : ''}
              </span>
            </div>
          </div>

          {/* Gateway Reference IDs */}
          <div className="rounded-xl bg-[#F7F9FC] border border-slate-200 p-3.5 space-y-2 text-[11px]">
            <div className="flex items-center justify-between gap-3">
              <span className="text-slate-500 font-semibold">Payment Method</span>
              <span className="font-bold text-[#14213D] uppercase">
                {receipt.paymentMethod || 'Razorpay'}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-slate-500 font-semibold">Razorpay Order ID</span>
              <span className="font-mono font-semibold text-[#14213D] break-all text-right">
                {receipt.razorpayOrderId || '—'}
              </span>
            </div>
            {receipt.razorpayPaymentId && (
              <div className="flex items-center justify-between gap-3">
                <span className="text-slate-500 font-semibold">Razorpay Payment ID</span>
                <span className="font-mono font-semibold text-[#14213D] break-all text-right">
                  {receipt.razorpayPaymentId}
                </span>
              </div>
            )}
            {receipt.failureReason && (
              <div className="pt-1 border-t border-slate-200 text-red-700 font-medium">
                Note: {receipt.failureReason}
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-[#14213D] transition"
            >
              <Printer className="w-3.5 h-3.5" />
              Print Receipt
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-bold transition"
            >
              Done
            </button>
          </div>
        </div>
      ) : null}
    </Modal>
  );
}

/**
 * Dynamic Customer Payment History section wired to GET /api/payments/my.
 */
export default function PaymentHistorySection({
  payments = [],
  summary = {
    totalCount: 0,
    paidCount: 0,
    failedOrCancelledCount: 0,
    totalAmountPaidFormatted: '₹0.00',
  },
  loading = false,
  error = null,
  onRetry,
  onOpenReceipt,
}) {
  const [statusFilter, setStatusFilter] = useState('all');

  const filteredPayments = useMemo(() => {
    if (statusFilter === 'all') return payments;
    return payments.filter((p) => p.status === statusFilter);
  }, [payments, statusFilter]);

  const filterPills = [
    { key: 'all', label: 'All' },
    { key: 'paid', label: 'Paid' },
    { key: 'failed', label: 'Failed' },
    { key: 'cancelled', label: 'Cancelled' },
    { key: 'refund_required', label: 'Refund Required' },
  ];

  return (
    <section
      aria-label="Payment History"
      className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden"
    >
      {/* Header + Summary Strip */}
      <div className="px-6 py-5 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#EAF2FF] text-[#2563EB] flex items-center justify-center shrink-0">
            <CreditCard className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-extrabold text-[#14213D]">Payment History & Receipts</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Verified Razorpay transactions, payment statuses, and downloadable digital receipts.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="px-3 py-1.5 rounded-xl bg-[#F7F9FC] border border-slate-200 text-xs">
            <span className="text-slate-500">Total Paid: </span>
            <span className="font-extrabold text-[#14213D]">
              {summary?.totalAmountPaidFormatted || '₹0.00'}
            </span>
          </div>
          <div className="px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs">
            <span className="text-emerald-700 font-bold">{summary?.paidCount || 0} Paid</span>
          </div>
          <div className="px-3 py-1.5 rounded-xl bg-slate-100 border border-slate-200 text-xs">
            <span className="text-slate-600 font-bold">
              {summary?.failedOrCancelledCount || 0} Failed/Cancelled
            </span>
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="px-6 py-3 bg-[#F7F9FC]/60 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {filterPills.map((pill) => {
            const active = statusFilter === pill.key;
            return (
              <button
                key={pill.key}
                type="button"
                onClick={() => setStatusFilter(pill.key)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                  active
                    ? 'bg-[#2563EB] text-white shadow-xs'
                    : 'bg-white border border-slate-200 text-slate-600 hover:text-[#14213D]'
                }`}
              >
                {pill.label}
              </button>
            );
          })}
        </div>

        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-[#14213D] transition disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        )}
      </div>

      {/* Body */}
      <div className="p-6">
        {loading ? (
          <div className="space-y-3">
            {[1, 2].map((item) => (
              <div
                key={item}
                className="h-16 rounded-xl bg-[#F7F9FC] border border-slate-200 animate-pulse"
              />
            ))}
          </div>
        ) : error ? (
          <div className="rounded-xl border border-red-200 bg-red-50/70 p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-bold text-red-800">Unable to load payment history</p>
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
        ) : filteredPayments.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-[#F7F9FC] p-8 text-center">
            <div className="w-12 h-12 rounded-2xl bg-white border border-slate-200 text-slate-400 flex items-center justify-center mx-auto mb-3 shadow-xs">
              {statusFilter === 'paid' ? (
                <CheckCircle2 className="w-5 h-5" />
              ) : statusFilter === 'failed' || statusFilter === 'cancelled' ? (
                <XCircle className="w-5 h-5" />
              ) : (
                <Receipt className="w-5 h-5" />
              )}
            </div>
            <p className="text-sm font-bold text-[#14213D]">
              {statusFilter === 'all'
                ? 'No payment transactions yet'
                : `No ${statusFilter.replace('_', ' ')} transactions`}
            </p>
            <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
              Paid service bookings processed via Razorpay will appear here with downloadable digital receipts. Free bookings do not create payment charges.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredPayments.map((payment) => {
              const badge = getPaymentStatusBadge(payment.status);
              const targetId = payment.id || payment.paymentId;
              return (
                <div
                  key={targetId || payment.razorpayOrderId}
                  className="rounded-xl border border-slate-200 bg-white hover:border-[#2563EB]/40 transition p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-4"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-extrabold text-[#14213D] truncate">
                        {payment.businessName || 'QueueLess Business'}
                      </span>
                      <span className="text-slate-300">•</span>
                      <span className="text-xs font-semibold text-[#2563EB] truncate">
                        {payment.serviceName || 'Paid Service'}
                      </span>
                      {payment.tokenCode && (
                        <span className="px-2 py-0.5 rounded-md bg-[#14213D] text-white text-[10px] font-bold">
                          {payment.tokenCode}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500">
                      <span>Receipt: <strong className="text-slate-700">{payment.receiptNumber || '—'}</strong></span>
                      <span>Date: <strong className="text-slate-700">{payment.paidAtIST || payment.createdAtIST || payment.dateKey || '—'}</strong></span>
                      <span>Method: <strong className="text-slate-700 uppercase">{payment.paymentMethod || 'Razorpay'}</strong></span>
                    </div>

                    {payment.failureReason && (
                      <p className="text-[11px] text-red-600">{payment.failureReason}</p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between md:justify-end gap-3 shrink-0">
                    <div className="text-left md:text-right">
                      <p className="text-sm font-extrabold text-[#14213D]">
                        {payment.amountFormatted || `₹${payment.amountInr ?? 0}`}
                      </p>
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border mt-1 ${badge.classes}`}
                      >
                        {badge.label}
                      </span>
                    </div>

                    {onOpenReceipt && (
                      <button
                        type="button"
                        onClick={() => onOpenReceipt(targetId)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-[#F7F9FC] hover:bg-[#EAF2FF] hover:border-[#2563EB]/40 text-xs font-bold text-[#14213D] hover:text-[#2563EB] transition"
                      >
                        <Receipt className="w-3.5 h-3.5" />
                        View Receipt
                      </button>
                    )}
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
