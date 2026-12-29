import React from 'react';
import {
  BriefcaseMedical,
  ArrowRight,
  Clock,
  Users,
  CheckCircle2,
  AlertOctagon,
  BarChart3,
  Building2,
  Mail,
  ShieldCheck,
  MonitorCheck,
  MapPin,
  RefreshCw,
  AlertCircle,
  Ticket,
  Layers,
} from 'lucide-react';

/**
 * Service Overview Page: lists only active services assigned to the logged-in staff member,
 * enriched with real backend queue metrics and direct navigation to Queue Management.
 */
export const StaffServiceOverview = ({
  assignedServices = [],
  serviceQueuesById = {},
  servicesLoading = false,
  servicesError = '',
  onRetry,
  onManageServiceQueue,
}) => {
  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-soft flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#EAF2FF] text-[#2563EB] flex items-center justify-center flex-shrink-0">
            <BriefcaseMedical className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-display font-bold text-[#14213D]">Service Overview</h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Live status across all service queues assigned to your staff account.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onRetry}
          disabled={servicesLoading}
          className="h-10 px-4 rounded-xl bg-[#F7F9FC] hover:bg-[#EAF2FF] border border-slate-200 text-xs font-semibold text-[#14213D] inline-flex items-center gap-2 self-start sm:self-auto transition-colors disabled:opacity-60"
        >
          <RefreshCw className={`w-4 h-4 text-[#2563EB] ${servicesLoading ? 'animate-spin' : ''}`} />
          <span>Refresh Services</span>
        </button>
      </div>

      {servicesError && (
        <div className="bg-white rounded-2xl p-5 border border-rose-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs text-rose-700 font-semibold">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{servicesError}</span>
          </div>
          <button
            type="button"
            onClick={onRetry}
            className="h-9 px-3.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold border border-rose-200 self-start sm:self-auto"
          >
            Retry
          </button>
        </div>
      )}

      {servicesLoading && assignedServices.length === 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {[1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="rounded-2xl bg-white border border-slate-200/80 p-6 space-y-4 animate-pulse"
            >
              <div className="h-4 w-2/3 bg-slate-200 rounded" />
              <div className="h-16 bg-[#F7F9FC] rounded-xl" />
              <div className="h-10 bg-[#EAF2FF] rounded-xl" />
            </div>
          ))}
        </div>
      ) : assignedServices.length === 0 ? (
        <div className="bg-white rounded-2xl p-10 border border-dashed border-slate-300 text-center space-y-2">
          <Layers className="w-10 h-10 text-slate-300 mx-auto" />
          <h2 className="text-base font-bold text-[#14213D]">No Services Assigned</h2>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Ask your Business Admin to assign one or more services to your staff profile to start managing queues.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {assignedServices.map((srv) => {
            const detailedQueue = serviceQueuesById[srv.id] || null;
            const currentServingCode =
              detailedQueue?.currentlyServing?.tokenCode ||
              (srv.queueSummary?.servingCount > 0 ? srv.queueSummary?.currentServing : null) ||
              'None';
            const nextTokenCode = detailedQueue?.nextToken?.tokenCode || 'None';
            const waitingCount =
              detailedQueue?.summary?.waitingCount ?? srv.queueSummary?.waitingCount ?? 0;
            const completedCount =
              detailedQueue?.summary?.completedCount ?? srv.queueSummary?.completedCount ?? 0;
            const isServing =
              Boolean(detailedQueue?.currentlyServing) || (srv.queueSummary?.servingCount ?? 0) > 0;

            const queueStatusLabel = isServing
              ? 'Serving Active'
              : waitingCount > 0
              ? 'Visitors Waiting'
              : 'Idle / Ready';

            return (
              <div
                key={srv.id}
                className="bg-white rounded-2xl border border-slate-200/80 shadow-soft p-5 flex flex-col justify-between gap-5 hover:border-[#2563EB]/40 transition-colors"
              >
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <span className="text-[11px] font-bold text-[#2563EB] bg-[#EAF2FF] px-2.5 py-0.5 rounded-full inline-block">
                        {srv.assignedCounterName || 'Assigned Counter'}
                      </span>
                      <h2 className="text-base font-extrabold text-[#14213D] mt-2 truncate">
                        {srv.name}
                      </h2>
                      <p className="text-xs text-slate-500 mt-0.5 line-clamp-2">
                        {srv.description || `Duration: ${srv.durationMinutes || 15} min • ${srv.feeFormatted || 'Free'}`}
                      </p>
                    </div>

                    <span
                      className={`px-2.5 py-1 rounded-full text-[11px] font-bold border flex-shrink-0 ${
                        isServing
                          ? 'bg-[#2563EB] text-white border-[#2563EB]'
                          : waitingCount > 0
                          ? 'bg-[#EAF2FF] text-[#2563EB] border-[#2563EB]/25'
                          : 'bg-slate-100 text-slate-600 border-slate-200'
                      }`}
                    >
                      {queueStatusLabel}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 bg-[#F7F9FC] p-3.5 rounded-xl border border-slate-100 text-xs">
                    <div>
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">
                        Current Serving
                      </span>
                      <span className="font-mono text-sm font-black text-[#2563EB] mt-0.5 block">
                        {currentServingCode}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">
                        Next Token
                      </span>
                      <span className="font-mono text-sm font-bold text-[#14213D] mt-0.5 block">
                        {nextTokenCode}
                      </span>
                    </div>
                    <div className="pt-2 border-t border-slate-200/70">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">
                        Waiting
                      </span>
                      <span className="text-sm font-extrabold text-[#14213D] mt-0.5 block">
                        {waitingCount}
                      </span>
                    </div>
                    <div className="pt-2 border-t border-slate-200/70">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">
                        Completed Today
                      </span>
                      <span className="text-sm font-extrabold text-[#14213D] mt-0.5 block">
                        {completedCount}
                      </span>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onManageServiceQueue(srv.id)}
                  className="w-full h-10 px-4 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors shadow-xs"
                >
                  <span>Open Queue Management</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

/**
 * Reports Page: displays real aggregated backend queue statistics for assigned services
 * without inventing synthetic trends or unsupported metrics.
 */
export const StaffReportsView = ({
  assignedServices = [],
  serviceQueuesById = {},
  dateKey = '',
  businessInfo = null,
  loading = false,
  onRefresh,
  onManageServiceQueue,
}) => {
  const rows = assignedServices.map((srv) => {
    const detailed = serviceQueuesById[srv.id] || null;
    const summary = detailed?.summary || srv.queueSummary || {};
    const waiting = Number(summary.waitingCount || 0);
    const completed = Number(summary.completedCount || 0);
    const noShow = Number(summary.noShowCount || 0);
    const servingCount = Number(summary.servingCount || 0);
    const currentServing =
      detailed?.currentlyServing?.tokenCode ||
      (servingCount > 0 ? srv.queueSummary?.currentServing : null) ||
      'None';
    const nextToken = detailed?.nextToken?.tokenCode || 'None';

    return {
      id: srv.id,
      name: srv.name,
      counterName: srv.assignedCounterName || 'Counter 1',
      currentServing,
      nextToken,
      waiting,
      walkInWaiting: Number(summary.walkInWaitingCount || 0),
      scheduledWaiting: Number(summary.scheduledWaitingCount || 0),
      completed,
      noShow,
      servingCount,
    };
  });

  const totals = rows.reduce(
    (acc, r) => ({
      served: acc.served + r.completed,
      waiting: acc.waiting + r.waiting,
      completed: acc.completed + r.completed,
      noShow: acc.noShow + r.noShow,
    }),
    { served: 0, waiting: 0, completed: 0, noShow: 0 }
  );

  const reportCards = [
    {
      label: 'Total Tokens Served',
      value: totals.served,
      note: 'Completed across assigned services',
      icon: Ticket,
    },
    {
      label: 'Waiting Tokens',
      value: totals.waiting,
      note: 'Active waiting in assigned queues',
      icon: Users,
    },
    {
      label: 'Completed Tokens',
      value: totals.completed,
      note: dateKey ? `IST Date: ${dateKey}` : 'Today',
      icon: CheckCircle2,
    },
    {
      label: 'No-Show Tokens',
      value: totals.noShow,
      note: 'Marked No-Show today',
      icon: AlertOctagon,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-soft flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#EAF2FF] text-[#2563EB] flex items-center justify-center flex-shrink-0">
            <BarChart3 className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-display font-bold text-[#14213D]">Queue Summary Reports</h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Live database totals across your assigned services at {businessInfo?.name || 'your venue'}
              {dateKey ? ` • IST Date: ${dateKey}` : ''}.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="h-10 px-4 rounded-xl bg-[#F7F9FC] hover:bg-[#EAF2FF] border border-slate-200 text-xs font-semibold text-[#14213D] inline-flex items-center gap-2 self-start sm:self-auto transition-colors disabled:opacity-60"
        >
          <RefreshCw className={`w-4 h-4 text-[#2563EB] ${loading ? 'animate-spin' : ''}`} />
          <span>Sync Report Data</span>
        </button>
      </div>

      {/* 4 Summary Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 sm:gap-5">
        {reportCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-soft space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500">{card.label}</span>
                <div className="w-9 h-9 rounded-xl bg-[#EAF2FF] text-[#2563EB] flex items-center justify-center">
                  <Icon className="w-4 h-4" />
                </div>
              </div>
              <p className="text-3xl font-display font-extrabold text-[#14213D]">{card.value}</p>
              <p className="text-[11px] text-slate-500">{card.note}</p>
            </div>
          );
        })}
      </div>

      {/* Service-Wise Queue Summary Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-soft overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-[#14213D]">Service-Wise Queue Summary</h2>
            <p className="text-xs text-slate-500">
              Aggregated from live queue endpoints for assigned services only.
            </p>
          </div>
          <span className="text-[11px] font-semibold text-[#2563EB] bg-[#EAF2FF] px-3 py-1 rounded-full">
            {rows.length} Assigned {rows.length === 1 ? 'Service' : 'Services'}
          </span>
        </div>

        {rows.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-500">
            No assigned services available to report on.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#F7F9FC] text-slate-500 uppercase text-[11px] tracking-wider font-semibold border-b border-slate-100">
                  <th className="py-3.5 px-6">Service</th>
                  <th className="py-3.5 px-6">Counter</th>
                  <th className="py-3.5 px-6">Serving</th>
                  <th className="py-3.5 px-6">Next Token</th>
                  <th className="py-3.5 px-6">Waiting (Walk-in / Sched.)</th>
                  <th className="py-3.5 px-6">Completed</th>
                  <th className="py-3.5 px-6">No-Show</th>
                  <th className="py-3.5 px-6 text-right">Manage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((r) => (
                  <tr key={r.id} className="hover:bg-[#F7F9FC]/70 transition-colors">
                    <td className="py-4 px-6 font-bold text-[#14213D]">{r.name}</td>
                    <td className="py-4 px-6 text-slate-600">{r.counterName}</td>
                    <td className="py-4 px-6 font-mono font-bold text-[#2563EB]">
                      {r.currentServing}
                    </td>
                    <td className="py-4 px-6 font-mono font-semibold text-[#14213D]">
                      {r.nextToken}
                    </td>
                    <td className="py-4 px-6 text-[#14213D] font-semibold">
                      {r.waiting}{' '}
                      <span className="text-slate-400 font-normal">
                        ({r.walkInWaiting} / {r.scheduledWaiting})
                      </span>
                    </td>
                    <td className="py-4 px-6 font-bold text-[#14213D]">{r.completed}</td>
                    <td className="py-4 px-6 font-semibold text-rose-700">{r.noShow}</td>
                    <td className="py-4 px-6 text-right">
                      <button
                        type="button"
                        onClick={() => onManageServiceQueue(r.id)}
                        className="px-3 py-1.5 rounded-lg bg-[#EAF2FF] hover:bg-[#2563EB] text-[#2563EB] hover:text-white text-xs font-bold transition-colors"
                      >
                        Queue
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

/**
 * Read-Only Profile Settings Page: shows actual authenticated staff account, business,
 * assigned services, and counter details (no unsupported editing controls).
 */
export const StaffProfileView = ({
  currentUser = null,
  businessInfo = null,
  assignedServices = [],
  selectedService = null,
}) => {
  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl p-6 sm:p-7 border border-slate-200/80 shadow-soft flex flex-col sm:flex-row sm:items-center gap-5">
        <img
          src={currentUser?.avatar || '/images/avatar-staff.jpg'}
          alt={currentUser?.name || 'Staff Member'}
          className="w-20 h-20 rounded-2xl object-cover ring-4 ring-[#EAF2FF] flex-shrink-0"
        />
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#EAF2FF] text-[#2563EB] uppercase tracking-wider">
              {currentUser?.role || 'staff'}
            </span>
            {businessInfo?.categoryLabel && (
              <span className="text-xs font-semibold text-slate-500">
                {businessInfo.categoryLabel}
              </span>
            )}
          </div>
          <h1 className="text-2xl font-display font-bold text-[#14213D] truncate">
            {currentUser?.name || 'Staff Member'}
          </h1>
          <p className="text-xs text-slate-500 flex items-center gap-1.5">
            <Mail className="w-3.5 h-3.5 text-[#2563EB]" />
            <span>{currentUser?.email || 'Not available'}</span>
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Account & Business Details */}
        <div className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-soft space-y-4">
          <h2 className="text-base font-bold text-[#14213D] flex items-center gap-2 pb-3 border-b border-slate-100">
            <ShieldCheck className="w-4 h-4 text-[#2563EB]" />
            <span>Staff Account & Venue Details</span>
          </h2>

          <div className="space-y-3 text-xs">
            <div className="p-3.5 rounded-xl bg-[#F7F9FC] border border-slate-100 flex items-center justify-between gap-3">
              <span className="text-slate-500 font-medium">Staff Name</span>
              <span className="font-bold text-[#14213D]">{currentUser?.name || '—'}</span>
            </div>
            <div className="p-3.5 rounded-xl bg-[#F7F9FC] border border-slate-100 flex items-center justify-between gap-3">
              <span className="text-slate-500 font-medium">Email Address</span>
              <span className="font-bold text-[#14213D]">{currentUser?.email || '—'}</span>
            </div>
            <div className="p-3.5 rounded-xl bg-[#F7F9FC] border border-slate-100 flex items-center justify-between gap-3">
              <span className="text-slate-500 font-medium">Assigned Role</span>
              <span className="font-bold text-[#2563EB] uppercase">{currentUser?.role || 'staff'}</span>
            </div>
            <div className="p-3.5 rounded-xl bg-[#F7F9FC] border border-slate-100 flex items-center justify-between gap-3">
              <span className="text-slate-500 font-medium flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-[#2563EB]" />
                Business / Hospital
              </span>
              <span className="font-bold text-[#14213D] text-right">
                {businessInfo?.name || '—'}
              </span>
            </div>
            {businessInfo?.city && (
              <div className="p-3.5 rounded-xl bg-[#F7F9FC] border border-slate-100 flex items-center justify-between gap-3">
                <span className="text-slate-500 font-medium flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-[#2563EB]" />
                  City & Hours
                </span>
                <span className="font-bold text-[#14213D] text-right">
                  {businessInfo.city}
                  {businessInfo.openHours ? ` • ${businessInfo.openHours}` : ''}
                </span>
              </div>
            )}
            <div className="p-3.5 rounded-xl bg-[#F7F9FC] border border-slate-100 flex items-center justify-between gap-3">
              <span className="text-slate-500 font-medium flex items-center gap-1.5">
                <MonitorCheck className="w-3.5 h-3.5 text-[#2563EB]" />
                Active Service Counter
              </span>
              <span className="font-bold text-[#14213D]">
                {selectedService?.assignedCounterName ||
                  assignedServices[0]?.assignedCounterName ||
                  'Assigned per service'}
              </span>
            </div>
          </div>
        </div>

        {/* Assigned Services & Counters */}
        <div className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-soft space-y-4">
          <h2 className="text-base font-bold text-[#14213D] flex items-center gap-2 pb-3 border-b border-slate-100">
            <Clock className="w-4 h-4 text-[#2563EB]" />
            <span>Assigned Services & Counters ({assignedServices.length})</span>
          </h2>

          {assignedServices.length === 0 ? (
            <div className="p-6 rounded-xl bg-[#F7F9FC] border border-dashed border-slate-200 text-xs text-slate-500 text-center">
              No services assigned yet. Contact your Business Admin for service permissions.
            </div>
          ) : (
            <div className="space-y-3">
              {assignedServices.map((srv) => (
                <div
                  key={srv.id}
                  className="p-4 rounded-xl bg-[#F7F9FC] border border-slate-200/70 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#14213D] truncate">{srv.name}</p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Duration: {srv.durationMinutes || 15} min • Fee: {srv.feeFormatted || 'Free'}
                    </p>
                  </div>
                  <span className="px-3 py-1 rounded-full bg-[#EAF2FF] text-[#2563EB] text-xs font-bold flex-shrink-0">
                    {srv.assignedCounterName || 'Counter 1'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
