import React from 'react';
import {
  Layers,
  ArrowRight,
  PhoneCall,
  CheckCircle2,
  RotateCcw,
  AlertOctagon,
  AlertCircle,
  Check,
  CalendarClock,
  ListChecks,
  Clock,
  UserCheck,
} from 'lucide-react';

/**
 * Shared Service Queue selector, 4 Queue Controls, and Queue Ledger table
 * reused by both Staff Dashboard and dedicated Queue Management views.
 */
export const StaffQueueWorkspace = ({
  assignedServices = [],
  servicesLoading = false,
  servicesError = '',
  selectedServiceId = '',
  selectedService = null,
  onSelectService,
  onRetryServices,
  onViewAllServices,
  queueData = null,
  queueLoading = false,
  queueError = '',
  onRetryQueue,
  dateKey = '',
  listTab = 'waiting',
  onChangeListTab,
  actionPending = '',
  actionError = '',
  onCallNext,
  onComplete,
  onRecall,
  onRequestNoShow,
  showFocusedHero = false,
}) => {
  const currentlyServing = queueData?.currentlyServing || null;
  const nextToken = queueData?.nextToken || null;
  const waitingTokens = queueData?.waitingTokens || [];
  const completedTokens = queueData?.completedTokens || [];
  const noShowTokens = queueData?.noShowTokens || [];

  return (
    <div className="space-y-6">
      {/* Service Queue Card + Action Buttons */}
      <div className="bg-white rounded-2xl p-5 sm:p-6 border border-slate-200/80 shadow-soft space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#EAF2FF] text-[#2563EB] flex items-center justify-center flex-shrink-0">
              <Layers className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-display font-bold text-[#14213D]">Service Queue</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Select an assigned service to manage its live queue.
              </p>
            </div>
          </div>

          {onViewAllServices && (
            <button
              type="button"
              onClick={onViewAllServices}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#EAF2FF] hover:bg-[#2563EB] text-[#2563EB] hover:text-white text-xs font-bold transition-colors self-start sm:self-auto"
            >
              <span>View All Services</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Service Selection Dropdown */}
        <div>
          <select
            aria-label="Select assigned service"
            value={selectedServiceId}
            onChange={onSelectService}
            disabled={servicesLoading || assignedServices.length === 0}
            className="w-full h-11 px-4 bg-[#F7F9FC] border border-slate-200 focus:bg-white focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15 rounded-xl text-xs sm:text-sm font-semibold text-[#14213D] outline-none cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed transition-all"
          >
            <option value="">
              {servicesLoading
                ? 'Loading your assigned services...'
                : assignedServices.length === 0
                ? 'No services assigned'
                : '-- Select a Service to Manage Queue --'}
            </option>
            {assignedServices.map((srv) => (
              <option key={srv.id} value={srv.id}>
                {srv.name} — {srv.queueSummary?.waitingCount ?? 0} waiting
                {(srv.queueSummary?.servingCount ?? 0) > 0
                  ? `, ${srv.queueSummary.servingCount} serving`
                  : ''}
              </option>
            ))}
          </select>
        </div>

        {servicesError && (
          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{servicesError}</span>
            </div>
            <button
              type="button"
              onClick={onRetryServices}
              className="px-3 py-1 rounded-lg bg-white border border-rose-200 text-rose-700 hover:bg-rose-100"
            >
              Retry
            </button>
          </div>
        )}

        {!servicesLoading && !servicesError && assignedServices.length === 0 && (
          <div className="p-6 rounded-xl bg-[#F7F9FC] border border-dashed border-slate-300 text-center space-y-1.5">
            <p className="text-sm font-bold text-[#14213D]">No Services Assigned</p>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Your account does not currently have any active services assigned. Ask your Business Admin to assign one or more services to your staff profile.
            </p>
          </div>
        )}

        {!servicesLoading && assignedServices.length > 0 && !selectedServiceId && (
          <div className="p-4 rounded-xl bg-[#EAF2FF]/60 border border-[#2563EB]/20 flex items-center gap-2.5 text-xs text-[#14213D]">
            <AlertCircle className="w-4 h-4 text-[#2563EB] flex-shrink-0" />
            <span>Choose a service above to view tokens and manage its queue.</span>
          </div>
        )}

        {/* Active Desk Banner (Focused Queue View or Serving Context) */}
        {selectedServiceId && queueData && (
          <div
            className={`rounded-xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
              currentlyServing
                ? 'bg-[#EAF2FF]/55 border-[#2563EB]/30'
                : 'bg-[#F7F9FC] border-slate-200/80'
            }`}
          >
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  {queueData?.service?.name || selectedService?.name}
                </span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                    currentlyServing
                      ? 'bg-[#2563EB] text-white'
                      : 'bg-white text-slate-600 border border-slate-200'
                  }`}
                >
                  {currentlyServing ? 'Serving Now' : 'Ready For Next'}
                </span>
              </div>

              {currentlyServing ? (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1 text-xs">
                  <span className="font-mono text-lg font-black text-[#14213D]">
                    {currentlyServing.tokenCode}
                  </span>
                  <span className="font-semibold text-[#14213D] inline-flex items-center gap-1">
                    <UserCheck className="w-3.5 h-3.5 text-[#2563EB]" />
                    {currentlyServing.customerName}
                  </span>
                  {currentlyServing.customerPhone && (
                    <span className="text-slate-500">{currentlyServing.customerPhone}</span>
                  )}
                  {currentlyServing.slotTime && (
                    <span className="text-slate-500">{currentlyServing.slotTime}</span>
                  )}
                </div>
              ) : (
                <p className="text-xs text-slate-500 mt-1">
                  Desk is idle. {nextToken ? `Next in queue: ${nextToken.tokenCode} (${nextToken.customerName}).` : 'No visitors currently waiting.'}
                </p>
              )}
            </div>

            {showFocusedHero && nextToken && (
              <div className="px-3.5 py-2 rounded-xl bg-white border border-slate-200/80 text-xs flex-shrink-0">
                <span className="text-[10px] font-semibold uppercase text-slate-400 block">
                  Up Next
                </span>
                <span className="font-mono font-extrabold text-[#14213D]">
                  {nextToken.tokenCode} • {nextToken.customerName}
                </span>
              </div>
            )}
          </div>
        )}

        {actionError && (
          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{actionError}</span>
          </div>
        )}

        {/* 4 Queue Control Buttons */}
        {selectedServiceId && (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
            <button
              type="button"
              disabled={
                Boolean(actionPending) ||
                Boolean(currentlyServing) ||
                waitingTokens.length === 0 ||
                queueLoading
              }
              onClick={onCallNext}
              className="h-11 px-4 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] disabled:bg-slate-200 disabled:text-slate-500 disabled:cursor-not-allowed text-white text-xs font-bold shadow-xs transition-colors flex items-center justify-center gap-2"
            >
              <PhoneCall className="w-4 h-4" />
              <span>{actionPending === 'call-next' ? 'Calling Next...' : 'Call Next Token'}</span>
            </button>

            <button
              type="button"
              disabled={Boolean(actionPending) || !currentlyServing || queueLoading}
              onClick={onComplete}
              className="h-11 px-4 rounded-xl bg-[#EAF2FF] hover:bg-[#DBEAFE] disabled:opacity-50 disabled:cursor-not-allowed text-[#14213D] text-xs font-bold border border-[#2563EB]/25 transition-colors flex items-center justify-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4 text-[#2563EB]" />
              <span>{actionPending === 'complete' ? 'Completing...' : 'Mark Completed'}</span>
            </button>

            <button
              type="button"
              disabled={Boolean(actionPending) || !currentlyServing || queueLoading}
              onClick={onRecall}
              className="h-11 px-4 rounded-xl bg-[#F7F9FC] hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed text-[#14213D] text-xs font-bold border border-slate-200 transition-colors flex items-center justify-center gap-2"
            >
              <RotateCcw className="w-4 h-4 text-[#2563EB]" />
              <span>{actionPending === 'recall' ? 'Sending...' : 'Recall'}</span>
            </button>

            <button
              type="button"
              disabled={Boolean(actionPending) || !currentlyServing || queueLoading}
              onClick={() => onRequestNoShow({ booking: currentlyServing, tag: 'no-show' })}
              className="h-11 px-4 rounded-xl bg-rose-50/80 hover:bg-rose-100 disabled:opacity-50 disabled:cursor-not-allowed text-rose-700 text-xs font-bold border border-rose-200 transition-colors flex items-center justify-center gap-2"
            >
              <AlertOctagon className="w-4 h-4 text-rose-600" />
              <span>{actionPending === 'no-show' ? 'Updating...' : 'Skip / No-Show'}</span>
            </button>
          </div>
        )}
      </div>

      {/* Queue Error / Loading / Ledger */}
      {selectedServiceId && queueLoading && !queueData ? (
        <div
          aria-label="Loading queue ledger"
          className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-soft space-y-3 animate-pulse"
        >
          <div className="h-5 w-44 bg-slate-200 rounded" />
          <div className="h-10 bg-[#F7F9FC] rounded-xl" />
          <div className="h-10 bg-[#F7F9FC] rounded-xl" />
          <div className="h-10 bg-[#F7F9FC] rounded-xl" />
        </div>
      ) : selectedServiceId && queueError && !queueData ? (
        <div className="bg-white rounded-2xl p-6 border border-rose-200 shadow-soft flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-rose-700 text-xs">
            <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
            <div>
              <p className="font-bold text-rose-900">Failed to load service queue</p>
              <p className="mt-0.5">{queueError}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onRetryQueue}
            className="h-9 px-4 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold border border-rose-200 self-start sm:self-auto"
          >
            Retry
          </button>
        </div>
      ) : selectedServiceId && queueData ? (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-soft overflow-hidden">
          <div className="p-5 sm:px-6 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-[#EAF2FF] text-[#2563EB] flex items-center justify-center flex-shrink-0">
                <ListChecks className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-base font-bold text-[#14213D]">Queue Ledger</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Live queue status and history • IST Date: {queueData?.dateKey || dateKey}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              {[
                { id: 'waiting', label: `Waiting (${waitingTokens.length})` },
                { id: 'completed', label: `Completed (${completedTokens.length})` },
                { id: 'no_show', label: `No-Show (${noShowTokens.length})` },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onChangeListTab(tab.id)}
                  className={`h-9 px-3.5 rounded-xl text-xs font-bold transition-colors ${
                    listTab === tab.id
                      ? 'bg-[#2563EB] text-white shadow-xs'
                      : 'bg-[#F7F9FC] text-slate-600 hover:text-[#14213D] border border-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Waiting Tab */}
          {listTab === 'waiting' && (
            waitingTokens.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-500">
                No visitors currently waiting in queue for {selectedService?.name || 'this service'}.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#F7F9FC] text-slate-500 uppercase text-[11px] tracking-wider font-semibold border-b border-slate-100">
                      <th className="py-3.5 px-5">#</th>
                      <th className="py-3.5 px-5">Token Number</th>
                      <th className="py-3.5 px-5">Service Name</th>
                      <th className="py-3.5 px-5">Visitor Name</th>
                      <th className="py-3.5 px-5">Waiting Time</th>
                      <th className="py-3.5 px-5">Queue Status</th>
                      <th className="py-3.5 px-5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {waitingTokens.map((item, idx) => (
                      <tr key={item.id} className="hover:bg-[#F7F9FC]/70 transition-colors">
                        <td className="py-3.5 px-5 text-slate-500 font-semibold">{idx + 1}</td>
                        <td className="py-3.5 px-5 font-mono font-bold text-[#14213D]">
                          <div className="flex items-center gap-2">
                            <span>{item.tokenCode}</span>
                            {item.checkedIn && (
                              <span
                                className="inline-flex items-center gap-0.5 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#EAF2FF] text-[#2563EB] border border-[#2563EB]/20"
                                title="QR Checked-In"
                              >
                                <Check className="w-2.5 h-2.5" /> Checked In
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3.5 px-5 text-[#14213D] font-medium">
                          <div>{item.serviceName || selectedService?.name}</div>
                          <span className="text-[11px] text-slate-400 inline-flex items-center gap-1 mt-0.5">
                            <CalendarClock className="w-3 h-3 text-[#2563EB]" />
                            {item.bookingType === 'scheduled'
                              ? `Scheduled (${item.slotTime})`
                              : 'Walk-in Live'}
                          </span>
                        </td>
                        <td className="py-3.5 px-5">
                          <span className="font-semibold text-[#14213D] block">
                            {item.customerName}
                          </span>
                          {item.customerPhone && (
                            <span className="text-[11px] text-slate-500">{item.customerPhone}</span>
                          )}
                        </td>
                        <td className="py-3.5 px-5 text-slate-700 font-medium">
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5 text-[#2563EB]" />
                            {Number.isFinite(item.estimatedWaitMin) && item.estimatedWaitMin > 0
                              ? `~${item.estimatedWaitMin} min`
                              : 'Next Up'}
                          </span>
                        </td>
                        <td className="py-3.5 px-5">
                          <span
                            className={`px-2.5 py-1 rounded-full text-[11px] font-semibold ${
                              item.status === 'Near Turn'
                                ? 'bg-[#2563EB] text-white'
                                : 'bg-[#EAF2FF] text-[#14213D]'
                            }`}
                          >
                            {item.status}
                          </span>
                        </td>
                        <td className="py-3.5 px-5 text-right">
                          <button
                            type="button"
                            disabled={Boolean(actionPending)}
                            onClick={() => onRequestNoShow({ booking: item, tag: item.id })}
                            className="px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 disabled:opacity-50 text-rose-700 text-xs font-semibold border border-rose-200/70 transition-colors"
                          >
                            {actionPending === item.id ? 'Updating...' : 'No-Show'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          )}

          {/* Completed Tab */}
          {listTab === 'completed' && (
            completedTokens.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-500">
                No completed tokens recorded today for {selectedService?.name || 'this service'}.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#F7F9FC] text-slate-500 uppercase text-[11px] tracking-wider font-semibold border-b border-slate-100">
                      <th className="py-3.5 px-5">#</th>
                      <th className="py-3.5 px-5">Token Number</th>
                      <th className="py-3.5 px-5">Service Name</th>
                      <th className="py-3.5 px-5">Visitor Name</th>
                      <th className="py-3.5 px-5">Completed At</th>
                      <th className="py-3.5 px-5 text-right">Queue Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {completedTokens.map((item, idx) => (
                      <tr key={item.id} className="hover:bg-[#F7F9FC]/70 transition-colors">
                        <td className="py-3.5 px-5 text-slate-500 font-semibold">{idx + 1}</td>
                        <td className="py-3.5 px-5 font-mono font-bold text-[#14213D]">
                          {item.tokenCode}
                        </td>
                        <td className="py-3.5 px-5 text-[#14213D] font-medium">
                          {item.serviceName || selectedService?.name}
                        </td>
                        <td className="py-3.5 px-5 font-semibold text-[#14213D]">
                          {item.customerName}
                        </td>
                        <td className="py-3.5 px-5 text-slate-600">
                          {item.completedAtIST || item.bookedAt}
                        </td>
                        <td className="py-3.5 px-5 text-right">
                          <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#EAF2FF] text-[#2563EB] border border-[#2563EB]/20">
                            Completed
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          )}

          {/* No-Show Tab */}
          {listTab === 'no_show' && (
            noShowTokens.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-500">
                No no-show tokens recorded today for {selectedService?.name || 'this service'}.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#F7F9FC] text-slate-500 uppercase text-[11px] tracking-wider font-semibold border-b border-slate-100">
                      <th className="py-3.5 px-5">#</th>
                      <th className="py-3.5 px-5">Token Number</th>
                      <th className="py-3.5 px-5">Service Name</th>
                      <th className="py-3.5 px-5">Visitor Name</th>
                      <th className="py-3.5 px-5">Booked Time</th>
                      <th className="py-3.5 px-5 text-right">Queue Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {noShowTokens.map((item, idx) => (
                      <tr key={item.id} className="hover:bg-[#F7F9FC]/70 transition-colors">
                        <td className="py-3.5 px-5 text-slate-500 font-semibold">{idx + 1}</td>
                        <td className="py-3.5 px-5 font-mono font-bold text-[#14213D]">
                          {item.tokenCode}
                        </td>
                        <td className="py-3.5 px-5 text-[#14213D] font-medium">
                          {item.serviceName || selectedService?.name}
                        </td>
                        <td className="py-3.5 px-5 font-semibold text-[#14213D]">
                          {item.customerName}
                        </td>
                        <td className="py-3.5 px-5 text-slate-600">{item.bookedAt}</td>
                        <td className="py-3.5 px-5 text-right">
                          <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-rose-100 text-rose-800">
                            No Show
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          )}
        </div>
      ) : null}
    </div>
  );
};
