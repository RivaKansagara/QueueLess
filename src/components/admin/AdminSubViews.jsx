import React, { useState } from 'react';
import {
  Building2,
  ClipboardCheck,
  CheckCircle2,
  XCircle,
  Plus,
  Pencil,
  Power,
  Search,
  RefreshCw,
  Ticket,
  CreditCard,
  BarChart3,
  Settings,
  Volume2,
  VolumeX,
  Layers,
  Clock,
  ShieldCheck,
  AlertCircle,
  ArrowRight,
  MapPin,
  Mail,
  Phone,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { Modal } from '../common/Modal';

const CHART_COLORS = ['#2563EB', '#14213D', '#3B82F6', '#60A5FA', '#94A3B8', '#1E40AF'];

/**
 * 1. Admin Dashboard Overview (strictly fed from GET /api/admin/overview)
 */
export const AdminOverviewSection = ({
  overview,
  loading = false,
  error = '',
  onRefresh,
  onNavigateTab,
}) => {
  const stats = overview?.stats || {};
  const recentRequests = overview?.recentRequests || [];
  const recentBookings = overview?.recentBookings || [];

  const kpiCards = [
    {
      label: 'Approved Businesses',
      value: stats.activeBusinesses ?? 0,
      sub: `${stats.totalBusinesses ?? 0} total (${stats.inactiveBusinesses ?? 0} inactive)`,
      icon: Building2,
      tab: 'businesses',
    },
    {
      label: 'Pending Requests',
      value: stats.pendingRequests ?? 0,
      sub: `${stats.approvedRequests ?? 0} approved • ${stats.rejectedRequests ?? 0} rejected`,
      icon: ClipboardCheck,
      tab: 'requests',
    },
    {
      label: 'Active Services & Staff',
      value: `${stats.activeServices ?? 0} / ${stats.activeStaff ?? 0}`,
      sub: `${stats.totalServices ?? 0} services • ${stats.totalStaff ?? 0} staff`,
      icon: Layers,
      tab: 'services',
    },
    {
      label: 'Paid Revenue & Bookings',
      value: stats.totalRevenueFormatted || '₹0.00',
      sub: `${stats.paidPaymentsCount ?? 0} paid • ${stats.todayBookings ?? 0} bookings today`,
      icon: CreditCard,
      tab: 'payments',
    },
  ];

  return (
    <div className="space-y-6">
      {error && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={onRefresh}
            className="px-3 py-1 rounded-lg bg-white border border-rose-200 text-rose-700"
          >
            Retry
          </button>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.label}
              type="button"
              onClick={() => onNavigateTab && onNavigateTab(card.tab)}
              className="text-left p-5 rounded-2xl bg-white border border-slate-200/90 shadow-soft hover:border-[#2563EB]/40 transition-all space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-500">{card.label}</span>
                <div className="w-9 h-9 rounded-xl bg-[#EAF2FF] text-[#2563EB] flex items-center justify-center">
                  <Icon className="w-4 h-4" />
                </div>
              </div>
              <p className="text-2xl font-display font-extrabold text-[#14213D]">
                {loading && !overview ? '—' : card.value}
              </p>
              <p className="text-[11px] text-slate-500 font-medium">{card.sub}</p>
            </button>
          );
        })}
      </div>

      {/* Live Queue Snapshot */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl bg-white border border-slate-200/80">
          <span className="text-[11px] font-semibold text-slate-500 block">Waiting Today</span>
          <span className="text-xl font-bold text-[#2563EB] mt-0.5 block">{stats.waitingNow ?? 0}</span>
        </div>
        <div className="p-4 rounded-xl bg-white border border-slate-200/80">
          <span className="text-[11px] font-semibold text-slate-500 block">Serving Now</span>
          <span className="text-xl font-bold text-[#14213D] mt-0.5 block">{stats.servingNow ?? 0}</span>
        </div>
        <div className="p-4 rounded-xl bg-white border border-slate-200/80">
          <span className="text-[11px] font-semibold text-slate-500 block">Completed Today</span>
          <span className="text-xl font-bold text-[#14213D] mt-0.5 block">{stats.completedToday ?? 0}</span>
        </div>
        <div className="p-4 rounded-xl bg-white border border-slate-200/80">
          <span className="text-[11px] font-semibold text-slate-500 block">Total All-Time Bookings</span>
          <span className="text-xl font-bold text-[#14213D] mt-0.5 block">{stats.totalBookings ?? 0}</span>
        </div>
      </div>

      {/* Two-Column Recent Activity */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl p-6 border border-slate-200/90 shadow-soft space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="text-base font-bold text-[#14213D]">Recent Business Requests</h3>
            <button
              type="button"
              onClick={() => onNavigateTab('requests')}
              className="text-xs font-bold text-[#2563EB] hover:underline inline-flex items-center gap-1"
            >
              <span>Manage Requests</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          {recentRequests.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">
              No business registration requests submitted yet.
            </p>
          ) : (
            <div className="space-y-2.5">
              {recentRequests.map((req) => (
                <div
                  key={req.id}
                  className="p-3.5 rounded-xl bg-[#F7F9FC] border border-slate-200/70 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#14213D] truncate">{req.businessName}</p>
                    <p className="text-[11px] text-slate-500 truncate">
                      {req.ownerName} • {req.city}, {req.state}
                    </p>
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                      req.status === 'approved'
                        ? 'bg-[#EAF2FF] text-[#2563EB]'
                        : req.status === 'rejected'
                          ? 'bg-rose-100 text-rose-700'
                          : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {req.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white rounded-2xl p-6 border border-slate-200/90 shadow-soft space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="text-base font-bold text-[#14213D]">Latest Platform Bookings</h3>
            <button
              type="button"
              onClick={() => onNavigateTab('bookings')}
              className="text-xs font-bold text-[#2563EB] hover:underline inline-flex items-center gap-1"
            >
              <span>View All</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          {recentBookings.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">No bookings recorded yet.</p>
          ) : (
            <div className="space-y-2.5">
              {recentBookings.slice(0, 5).map((bk) => (
                <div
                  key={bk.id}
                  className="p-3.5 rounded-xl bg-[#F7F9FC] border border-slate-200/70 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-[#2563EB]">{bk.tokenCode}</span>
                      <span className="text-xs font-bold text-[#14213D] truncate">{bk.customerName}</span>
                    </div>
                    <p className="text-[11px] text-slate-500 truncate">
                      {bk.businessName} • {bk.serviceName}
                    </p>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-white border border-slate-200 text-[#14213D]">
                    {bk.status}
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

/**
 * 2. Business Registration Requests (Approve -> Unique Business ID, or Reject)
 */
export const AdminBusinessRequestsSection = ({
  requests = [],
  counts = { all: 0, pending: 0, approved: 0, rejected: 0 },
  statusFilter = 'pending',
  onChangeFilter,
  loading = false,
  error = '',
  onRefresh,
  onApprove,
  onReject,
}) => {
  const [busyId, setBusyId] = useState('');
  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectReason, setRejectReason] = useState('');

  const handleApproveClick = async (reqItem) => {
    if (busyId) return;
    setBusyId(reqItem.id);
    try {
      await onApprove(reqItem.id);
    } finally {
      setBusyId('');
    }
  };

  const handleRejectSubmit = async (e) => {
    e.preventDefault();
    if (!rejectTarget || busyId) return;
    setBusyId(rejectTarget.id);
    try {
      await onReject(rejectTarget.id, rejectReason.trim());
      setRejectTarget(null);
      setRejectReason('');
    } finally {
      setBusyId('');
    }
  };

  const tabs = [
    { key: 'pending', label: `Pending (${counts.pending ?? 0})` },
    { key: 'approved', label: `Approved (${counts.approved ?? 0})` },
    { key: 'rejected', label: `Rejected (${counts.rejected ?? 0})` },
    { key: 'all', label: `All (${counts.all ?? 0})` },
  ];

  return (
    <div className="bg-white rounded-2xl p-6 sm:p-8 border border-slate-200/90 shadow-soft space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
        <div>
          <h3 className="text-xl font-bold text-[#14213D]">Business Registration Requests</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Review incoming business onboarding requests. Approving generates a unique Business ID and activates the venue.
          </p>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="h-10 px-3.5 rounded-xl border border-slate-200 bg-white hover:bg-[#F7F9FC] text-xs font-semibold text-[#14213D] inline-flex items-center gap-1.5 self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 text-[#2563EB] ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => onChangeFilter(tab.key)}
            className={`h-9 px-3.5 rounded-xl text-xs font-bold transition-colors ${
              statusFilter === tab.key
                ? 'bg-[#2563EB] text-white'
                : 'bg-[#F7F9FC] text-slate-600 hover:text-[#14213D] border border-slate-200'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
          {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-3">
          {[1, 2].map((i) => (
            <div key={i} className="h-24 rounded-xl bg-[#F7F9FC] animate-pulse border border-slate-200" />
          ))}
        </div>
      ) : requests.length === 0 ? (
        <div className="p-10 rounded-xl bg-[#F7F9FC] border border-dashed border-slate-200 text-center text-xs text-slate-500">
          No {statusFilter !== 'all' ? statusFilter : ''} business registration requests found.
        </div>
      ) : (
        <div className="space-y-4">
          {requests.map((reqItem) => {
            const isBusy = busyId === reqItem.id;
            return (
              <div
                key={reqItem.id}
                className="p-5 rounded-2xl bg-[#F7F9FC] border border-slate-200/90 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-2 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h4 className="text-base font-bold text-[#14213D]">{reqItem.businessName}</h4>
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#EAF2FF] text-[#2563EB]">
                      {reqItem.businessTypeLabel}
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                        reqItem.status === 'approved'
                          ? 'bg-emerald-100 text-emerald-800'
                          : reqItem.status === 'rejected'
                            ? 'bg-rose-100 text-rose-700'
                            : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {reqItem.status}
                    </span>
                    {reqItem.businessCode && (
                      <span className="px-2.5 py-0.5 rounded-md bg-[#14213D] text-white font-mono text-[10px] font-bold">
                        {reqItem.businessCode}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                    <span className="font-semibold text-[#14213D]">Owner: {reqItem.ownerName}</span>
                    <span className="inline-flex items-center gap-1">
                      <Mail className="w-3.5 h-3.5 text-[#2563EB]" />
                      {reqItem.email}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Phone className="w-3.5 h-3.5 text-slate-400" />
                      {reqItem.phone}
                    </span>
                  </div>

                  <p className="text-xs text-slate-600 inline-flex items-start gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-[#2563EB] flex-shrink-0 mt-0.5" />
                    <span>
                      {reqItem.address}, {reqItem.city}, {reqItem.state}
                    </span>
                  </p>

                  {reqItem.description && (
                    <p className="text-xs text-slate-500 italic">&ldquo;{reqItem.description}&rdquo;</p>
                  )}
                  {reqItem.rejectionReason && (
                    <p className="text-xs text-rose-700 font-medium">
                      Rejection Reason: {reqItem.rejectionReason}
                    </p>
                  )}
                </div>

                {reqItem.status === 'pending' && (
                  <div className="flex items-center gap-2.5 flex-shrink-0">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleApproveClick(reqItem)}
                      className="h-10 px-4 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-xs"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>{isBusy ? 'Approving...' : 'Approve Business'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => {
                        setRejectTarget(reqItem);
                        setRejectReason('');
                      }}
                      className="h-10 px-4 rounded-xl bg-rose-50 hover:bg-rose-100 disabled:opacity-60 text-rose-700 border border-rose-200 text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <XCircle className="w-4 h-4" />
                      <span>Reject</span>
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Reject Reason Modal */}
      <Modal
        isOpen={Boolean(rejectTarget)}
        onClose={() => !busyId && setRejectTarget(null)}
        title="Reject Registration Request"
        subtitle={rejectTarget ? `${rejectTarget.businessName} (${rejectTarget.email})` : ''}
      >
        <form onSubmit={handleRejectSubmit} className="space-y-4">
          <div>
            <label className="ql-label">Rejection Reason (Optional)</label>
            <textarea
              rows={3}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Provide reason for rejecting this business application..."
              className="w-full p-3.5 bg-[#F7F9FC] border border-slate-200 rounded-xl text-xs text-[#14213D] focus:bg-white focus:border-[#2563EB] outline-none resize-none"
            />
          </div>
          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
            <button
              type="button"
              disabled={Boolean(busyId)}
              onClick={() => setRejectTarget(null)}
              className="ql-btn-secondary h-10"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={Boolean(busyId)}
              className="h-10 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold"
            >
              {busyId ? 'Rejecting...' : 'Confirm Reject'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

/**
 * 3. Business Management (Add, Edit, Activate/Deactivate across ALL businesses)
 */
export const AdminBusinessManagementSection = ({
  businesses = [],
  loading = false,
  onRefresh,
  onCreateBusiness,
  onUpdateBusiness,
  onToggleBusinessStatus,
  onOpenBusinessServices,
  onOpenBusinessStaff,
}) => {
  const [search, setSearch] = useState('');
  const [togglingId, setTogglingId] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingBiz, setEditingBiz] = useState(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [formData, setFormData] = useState({
    name: '',
    category: 'healthcare',
    ownerName: '',
    contactEmail: '',
    phone: '',
    address: '',
    city: '',
    state: '',
    openHours: '09:00 AM – 06:00 PM IST',
    description: '',
  });

  const filtered = businesses.filter((b) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return `${b.name} ${b.businessCode} ${b.city} ${b.state || ''} ${b.categoryLabel}`.toLowerCase().includes(q);
  });

  const openAdd = () => {
    setEditingBiz(null);
    setFormData({
      name: '',
      category: 'healthcare',
      ownerName: '',
      contactEmail: '',
      phone: '',
      address: '',
      city: '',
      state: '',
      openHours: '09:00 AM – 06:00 PM IST',
      description: '',
    });
    setFormError('');
    setModalOpen(true);
  };

  const openEdit = (biz) => {
    setEditingBiz(biz);
    setFormData({
      name: biz.name || '',
      category: biz.category || 'healthcare',
      ownerName: biz.ownerName || '',
      contactEmail: biz.contactEmail || '',
      phone: biz.phone || '',
      address: biz.address || '',
      city: biz.city || '',
      state: biz.state || '',
      openHours: biz.openHours || '09:00 AM – 06:00 PM IST',
      description: biz.description || '',
    });
    setFormError('');
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (saving) return;
    setFormError('');
    setSaving(true);
    try {
      if (editingBiz) {
        await onUpdateBusiness(editingBiz.mongoId, formData);
      } else {
        await onCreateBusiness(formData);
      }
      setModalOpen(false);
    } catch (err) {
      setFormError(err.message || 'Unable to save business.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bg-white rounded-2xl p-6 sm:p-8 border border-slate-200/90 shadow-soft space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
        <div>
          <h3 className="text-xl font-bold text-[#14213D]">Business Management</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Add, edit, activate, or deactivate any venue on QueueLess and drill into its services or staff.
          </p>
        </div>

        <div className="flex items-center gap-2.5 self-start sm:self-auto">
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="h-10 px-3.5 rounded-xl border border-slate-200 bg-white hover:bg-[#F7F9FC] text-xs font-semibold text-[#14213D] inline-flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#2563EB] ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={openAdd}
            className="h-10 px-4 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold shadow-sm inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>Add Business</span>
          </button>
        </div>
      </div>

      <div className="relative max-w-sm">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by business name, ID, or city..."
          className="w-full h-11 pl-10 pr-4 bg-[#F7F9FC] border border-slate-200 rounded-xl text-xs font-medium text-[#14213D] outline-none focus:bg-white focus:border-[#2563EB]"
        />
      </div>

      {loading && businesses.length === 0 ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-24 rounded-xl bg-[#F7F9FC] animate-pulse border border-slate-200" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="p-10 rounded-xl bg-[#F7F9FC] border border-dashed border-slate-200 text-center text-xs text-slate-500">
          No matching businesses found.
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((biz) => {
            const isToggling = togglingId === biz.mongoId;
            return (
              <div
                key={biz.mongoId}
                className="p-5 rounded-2xl bg-[#F7F9FC] border border-slate-200/90 flex flex-col xl:flex-row xl:items-center justify-between gap-4"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h4 className="text-base font-bold text-[#14213D]">{biz.name}</h4>
                    <span className="px-2.5 py-0.5 rounded-md bg-[#14213D] text-white font-mono text-[10px] font-bold">
                      {biz.businessCode}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-[#EAF2FF] text-[#2563EB] text-[10px] font-bold">
                      {biz.categoryLabel}
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                        biz.isActive
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-slate-200 text-slate-700'
                      }`}
                    >
                      {biz.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </div>

                  <p className="text-xs text-slate-600">
                    {biz.address}, {biz.city}
                    {biz.state ? `, ${biz.state}` : ''} • {biz.openHours}
                  </p>
                  <div className="flex flex-wrap items-center gap-4 text-[11px] font-semibold text-slate-500 pt-0.5">
                    <span>Services: <strong className="text-[#14213D]">{biz.servicesCount}</strong></span>
                    <span>Staff: <strong className="text-[#14213D]">{biz.staffCount}</strong></span>
                    <span>Active Queue: <strong className="text-[#2563EB]">{biz.activeBookingsCount}</strong></span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 flex-shrink-0">
                  <button
                    type="button"
                    onClick={() => onOpenBusinessServices(biz.mongoId)}
                    className="h-9 px-3 rounded-xl bg-white border border-slate-200 hover:border-[#2563EB]/40 text-xs font-semibold text-[#14213D]"
                  >
                    Services
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenBusinessStaff(biz.mongoId)}
                    className="h-9 px-3 rounded-xl bg-white border border-slate-200 hover:border-[#2563EB]/40 text-xs font-semibold text-[#14213D]"
                  >
                    Staff
                  </button>
                  <button
                    type="button"
                    onClick={() => openEdit(biz)}
                    className="h-9 px-3 rounded-xl bg-white border border-slate-200 hover:border-[#2563EB]/40 text-xs font-semibold text-[#14213D] inline-flex items-center gap-1"
                  >
                    <Pencil className="w-3.5 h-3.5 text-[#2563EB]" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    disabled={isToggling}
                    onClick={async () => {
                      setTogglingId(biz.mongoId);
                      try {
                        await onToggleBusinessStatus(biz.mongoId, !biz.isActive);
                      } finally {
                        setTogglingId('');
                      }
                    }}
                    className={`h-9 px-3 rounded-xl text-xs font-semibold border inline-flex items-center gap-1 ${
                      biz.isActive
                        ? 'bg-rose-50 hover:bg-rose-100 text-rose-700 border-rose-200'
                        : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-200'
                    }`}
                  >
                    <Power className="w-3.5 h-3.5" />
                    <span>{isToggling ? 'Updating...' : biz.isActive ? 'Deactivate' : 'Activate'}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit Business Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => !saving && setModalOpen(false)}
        title={editingBiz ? 'Edit Business Profile' : 'Add Approved Business'}
        subtitle={editingBiz ? `${editingBiz.name} (${editingBiz.businessCode})` : 'Creates a new business with a unique Business ID'}
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleSave} className="space-y-4 text-xs">
          {formError && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-semibold">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="ql-label">Business Name *</label>
              <input
                type="text"
                required
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="ql-input"
              />
            </div>
            <div>
              <label className="ql-label">Business Type *</label>
              <select
                value={formData.category}
                onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                className="ql-input cursor-pointer"
              >
                <option value="healthcare">Hospitals & Clinics</option>
                <option value="finance">Banks & Financial</option>
                <option value="salons">Salons & Spas</option>
                <option value="government">Government Offices</option>
                <option value="service_centers">Service Centers</option>
                <option value="other">Other Service Businesses</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="ql-label">Owner / Contact Name</label>
              <input
                type="text"
                value={formData.ownerName}
                onChange={(e) => setFormData({ ...formData, ownerName: e.target.value })}
                className="ql-input"
              />
            </div>
            <div>
              <label className="ql-label">Contact Email</label>
              <input
                type="email"
                value={formData.contactEmail}
                onChange={(e) => setFormData({ ...formData, contactEmail: e.target.value })}
                className="ql-input"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="ql-label">Phone</label>
              <input
                type="tel"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                className="ql-input"
              />
            </div>
            <div>
              <label className="ql-label">Operating Hours</label>
              <input
                type="text"
                value={formData.openHours}
                onChange={(e) => setFormData({ ...formData, openHours: e.target.value })}
                className="ql-input"
              />
            </div>
          </div>

          <div>
            <label className="ql-label">Address *</label>
            <input
              type="text"
              required
              value={formData.address}
              onChange={(e) => setFormData({ ...formData, address: e.target.value })}
              className="ql-input"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="ql-label">City *</label>
              <input
                type="text"
                required
                value={formData.city}
                onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                className="ql-input"
              />
            </div>
            <div>
              <label className="ql-label">State</label>
              <input
                type="text"
                value={formData.state}
                onChange={(e) => setFormData({ ...formData, state: e.target.value })}
                className="ql-input"
              />
            </div>
          </div>

          <div>
            <label className="ql-label">Description</label>
            <textarea
              rows={2}
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              className="w-full p-3 bg-[#F7F9FC] border border-slate-200 rounded-xl text-xs text-[#14213D] focus:bg-white focus:border-[#2563EB] outline-none resize-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
            <button
              type="button"
              disabled={saving}
              onClick={() => setModalOpen(false)}
              className="ql-btn-secondary h-10"
            >
              Cancel
            </button>
            <button type="submit" disabled={saving} className="ql-btn-primary h-10">
              {saving ? 'Saving...' : editingBiz ? 'Save Changes' : 'Create Business'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

/**
 * 4. Global Queue & Bookings Ledger
 */
export const AdminBookingsSection = ({
  bookings = [],
  businesses = [],
  businessFilter,
  statusFilter,
  searchQuery,
  onChangeFilters,
  loading = false,
  onRefresh,
}) => {
  return (
    <div className="bg-white rounded-2xl p-6 sm:p-8 border border-slate-200/90 shadow-soft space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
        <div>
          <h3 className="text-xl font-bold text-[#14213D] flex items-center gap-2">
            <Ticket className="w-5 h-5 text-[#2563EB]" />
            <span>Platform Queue & Bookings</span>
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Real-time bookings across all approved businesses in MongoDB.
          </p>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="h-10 px-3.5 rounded-xl border border-slate-200 bg-white hover:bg-[#F7F9FC] text-xs font-semibold text-[#14213D] inline-flex items-center gap-1.5 self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 text-[#2563EB] ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => onChangeFilters({ q: e.target.value })}
          placeholder="Search token, customer, business..."
          className="ql-input h-10 text-xs"
        />
        <select
          value={businessFilter}
          onChange={(e) => onChangeFilters({ businessId: e.target.value })}
          className="ql-input h-10 text-xs cursor-pointer"
        >
          <option value="all">All Businesses</option>
          {businesses.map((b) => (
            <option key={b.mongoId} value={b.mongoId}>
              {b.name}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => onChangeFilters({ status: e.target.value })}
          className="ql-input h-10 text-xs cursor-pointer"
        >
          <option value="all">All Statuses</option>
          <option value="Waiting">Waiting</option>
          <option value="Confirmed">Confirmed</option>
          <option value="Near Turn">Near Turn</option>
          <option value="Serving">Serving</option>
          <option value="Completed">Completed</option>
          <option value="Cancelled">Cancelled</option>
          <option value="No Show">No Show</option>
        </select>
      </div>

      {bookings.length === 0 ? (
        <div className="p-10 rounded-xl bg-[#F7F9FC] border border-dashed border-slate-200 text-center text-xs text-slate-500">
          {loading ? 'Loading bookings...' : 'No bookings match the selected filters.'}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#F7F9FC] text-slate-500 uppercase text-[11px] font-semibold border-b border-slate-100">
                <th className="py-3 px-4">Token</th>
                <th className="py-3 px-4">Business & Service</th>
                <th className="py-3 px-4">Visitor</th>
                <th className="py-3 px-4">Date & Slot</th>
                <th className="py-3 px-4">Payment</th>
                <th className="py-3 px-4 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {bookings.map((bk) => (
                <tr key={bk.id} className="hover:bg-[#F7F9FC]/60">
                  <td className="py-3.5 px-4 font-mono font-bold text-[#14213D]">{bk.tokenCode}</td>
                  <td className="py-3.5 px-4">
                    <p className="font-bold text-[#14213D]">{bk.businessName}</p>
                    <p className="text-[11px] text-slate-500">{bk.serviceName}</p>
                  </td>
                  <td className="py-3.5 px-4">
                    <p className="font-semibold text-[#14213D]">{bk.customerName}</p>
                    <p className="text-[11px] text-slate-500">{bk.customerPhone}</p>
                  </td>
                  <td className="py-3.5 px-4 text-slate-600">
                    {bk.dateKey} • {bk.slotTime || 'Walk-in'}
                  </td>
                  <td className="py-3.5 px-4">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                        bk.paymentStatus === 'paid'
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {bk.paymentStatus === 'paid' ? `Paid (${bk.amountPaidFormatted})` : 'Free'}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#EAF2FF] text-[#14213D]">
                      {bk.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

/**
 * 5. Global Payments Ledger (strictly MongoDB payments collection)
 */
export const AdminPaymentsSection = ({
  payments = [],
  summary = { totalCount: 0, paidCount: 0, failedOrCancelledCount: 0, refundRequiredCount: 0, totalPaidFormatted: '₹0.00' },
  businesses = [],
  businessFilter,
  statusFilter,
  searchQuery,
  onChangeFilters,
  loading = false,
  onRefresh,
}) => {
  return (
    <div className="bg-white rounded-2xl p-6 sm:p-8 border border-slate-200/90 shadow-soft space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
        <div>
          <h3 className="text-xl font-bold text-[#14213D] flex items-center gap-2">
            <CreditCard className="w-5 h-5 text-[#2563EB]" />
            <span>Platform Payments</span>
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Database-backed Razorpay and Demo Mode transactions across all businesses.
          </p>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="h-10 px-3.5 rounded-xl border border-slate-200 bg-white hover:bg-[#F7F9FC] text-xs font-semibold text-[#14213D] inline-flex items-center gap-1.5 self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 text-[#2563EB] ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
        <div className="p-4 rounded-xl bg-[#EAF2FF]/60 border border-[#2563EB]/20">
          <span className="text-slate-500 font-semibold block">Total Paid Revenue</span>
          <span className="text-lg font-extrabold text-[#14213D] mt-0.5 block">
            {summary.totalPaidFormatted}
          </span>
        </div>
        <div className="p-4 rounded-xl bg-[#F7F9FC] border border-slate-200">
          <span className="text-slate-500 font-semibold block">Paid Transactions</span>
          <span className="text-lg font-extrabold text-emerald-700 mt-0.5 block">{summary.paidCount}</span>
        </div>
        <div className="p-4 rounded-xl bg-[#F7F9FC] border border-slate-200">
          <span className="text-slate-500 font-semibold block">Failed / Cancelled</span>
          <span className="text-lg font-extrabold text-rose-700 mt-0.5 block">
            {summary.failedOrCancelledCount}
          </span>
        </div>
        <div className="p-4 rounded-xl bg-[#F7F9FC] border border-slate-200">
          <span className="text-slate-500 font-semibold block">Refund Required</span>
          <span className="text-lg font-extrabold text-amber-700 mt-0.5 block">
            {summary.refundRequiredCount}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => onChangeFilters({ q: e.target.value })}
          placeholder="Search receipt, order ID, customer..."
          className="ql-input h-10 text-xs"
        />
        <select
          value={businessFilter}
          onChange={(e) => onChangeFilters({ businessId: e.target.value })}
          className="ql-input h-10 text-xs cursor-pointer"
        >
          <option value="all">All Businesses</option>
          {businesses.map((b) => (
            <option key={b.mongoId} value={b.mongoId}>
              {b.name}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => onChangeFilters({ status: e.target.value })}
          className="ql-input h-10 text-xs cursor-pointer"
        >
          <option value="all">All Payment Statuses</option>
          <option value="paid">Paid</option>
          <option value="created">Created / Pending</option>
          <option value="failed">Failed</option>
          <option value="cancelled">Cancelled</option>
          <option value="refund_required">Refund Required</option>
        </select>
      </div>

      {payments.length === 0 ? (
        <div className="p-10 rounded-xl bg-[#F7F9FC] border border-dashed border-slate-200 text-center text-xs text-slate-500">
          {loading ? 'Loading payment records...' : 'No payments match the selected filters.'}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#F7F9FC] text-slate-500 uppercase text-[11px] font-semibold border-b border-slate-100">
                <th className="py-3 px-4">Receipt & Order</th>
                <th className="py-3 px-4">Business & Service</th>
                <th className="py-3 px-4">Customer</th>
                <th className="py-3 px-4">Amount & Method</th>
                <th className="py-3 px-4">Timestamp</th>
                <th className="py-3 px-4 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {payments.map((p) => (
                <tr key={p.id} className="hover:bg-[#F7F9FC]/60">
                  <td className="py-3.5 px-4">
                    <p className="font-mono font-bold text-[#14213D]">{p.receiptNumber}</p>
                    <p className="text-[10px] font-mono text-slate-400">{p.razorpayOrderId}</p>
                  </td>
                  <td className="py-3.5 px-4">
                    <p className="font-bold text-[#14213D]">{p.businessName}</p>
                    <p className="text-[11px] text-slate-500">
                      {p.serviceName} {p.tokenCode ? `• ${p.tokenCode}` : ''}
                    </p>
                  </td>
                  <td className="py-3.5 px-4">
                    <p className="font-semibold text-[#14213D]">{p.customerName || '—'}</p>
                    <p className="text-[11px] text-slate-500">{p.customerEmail}</p>
                  </td>
                  <td className="py-3.5 px-4">
                    <p className="font-extrabold text-[#14213D]">{p.amountFormatted}</p>
                    <p className="text-[10px] uppercase text-slate-500">
                      {p.paymentGateway} {p.paymentMethod ? `• ${p.paymentMethod}` : ''}
                    </p>
                  </td>
                  <td className="py-3.5 px-4 text-slate-600">{p.paidAtIST || p.createdAtIST}</td>
                  <td className="py-3.5 px-4 text-right">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                        p.status === 'paid'
                          ? 'bg-emerald-100 text-emerald-800'
                          : p.status === 'refund_required'
                            ? 'bg-amber-100 text-amber-800'
                            : p.status === 'failed' || p.status === 'cancelled'
                              ? 'bg-rose-100 text-rose-700'
                              : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {p.status.replace('_', ' ')}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

/**
 * 6. Reports & Analytics (100% live MongoDB aggregations from overview API)
 */
export const AdminReportsAnalyticsSection = ({ overview, onRefresh, loading = false }) => {
  const perf = overview?.businessPerformance || [];
  const categories = overview?.businessesByCategory || [];

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl p-6 sm:p-8 border border-slate-200/90 shadow-soft space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div>
            <h3 className="text-xl font-bold text-[#14213D] flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-[#2563EB]" />
              <span>Platform Reports & Analytics</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Aggregated strictly from live MongoDB businesses, bookings, and verified payments.
            </p>
          </div>
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="h-10 px-3.5 rounded-xl border border-slate-200 bg-white hover:bg-[#F7F9FC] text-xs font-semibold text-[#14213D] inline-flex items-center gap-1.5 self-start sm:self-auto"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#2563EB] ${loading ? 'animate-spin' : ''}`} />
            <span>Sync Analytics</span>
          </button>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          <div className="p-5 rounded-2xl bg-[#F7F9FC] border border-slate-200/80 space-y-3">
            <h4 className="text-sm font-bold text-[#14213D]">Bookings by Business</h4>
            {perf.length === 0 ? (
              <p className="text-xs text-slate-500 py-12 text-center">No business data available.</p>
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={perf.slice(0, 8)}>
                    <XAxis dataKey="businessCode" tick={{ fontSize: 10, fill: '#64748B' }} />
                    <YAxis tick={{ fontSize: 11, fill: '#64748B' }} allowDecimals={false} />
                    <Tooltip />
                    <Bar dataKey="totalBookings" name="Total Bookings" fill="#2563EB" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="completedBookings" name="Completed" fill="#14213D" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          <div className="p-5 rounded-2xl bg-[#F7F9FC] border border-slate-200/80 space-y-3">
            <h4 className="text-sm font-bold text-[#14213D]">Venues by Category</h4>
            {categories.length === 0 ? (
              <p className="text-xs text-slate-500 py-12 text-center">No category distribution available.</p>
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categories}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      outerRadius={82}
                      label={(entry) => `${entry.name} (${entry.value})`}
                    >
                      {categories.map((entry, idx) => (
                        <Cell key={entry.name} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </div>

        {/* Business Breakdown Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#F7F9FC] text-slate-500 uppercase text-[11px] font-semibold border-b border-slate-100">
                <th className="py-3 px-4">Business ID & Name</th>
                <th className="py-3 px-4">Services</th>
                <th className="py-3 px-4">Staff</th>
                <th className="py-3 px-4">Waiting / Total Bookings</th>
                <th className="py-3 px-4 text-right">Paid Revenue</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {perf.map((row) => (
                <tr key={row.id} className="hover:bg-[#F7F9FC]/60">
                  <td className="py-3.5 px-4">
                    <span className="font-mono font-bold text-[#2563EB] mr-2">{row.businessCode}</span>
                    <span className="font-bold text-[#14213D]">{row.name}</span>
                  </td>
                  <td className="py-3.5 px-4">{row.activeServicesCount} / {row.servicesCount}</td>
                  <td className="py-3.5 px-4">{row.staffCount}</td>
                  <td className="py-3.5 px-4">{row.waitingBookings} waiting • {row.totalBookings} total</td>
                  <td className="py-3.5 px-4 text-right font-extrabold text-[#14213D]">{row.revenueFormatted}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

/**
 * 7. Settings (Read-only authenticated Admin & System Details + Sound Toggle)
 */
export const AdminSettingsSection = ({ currentUser, overview, soundEnabled, toggleSound }) => {
  const stats = overview?.stats || {};
  return (
    <div className="bg-white rounded-2xl p-6 sm:p-8 border border-slate-200/90 shadow-soft space-y-6">
      <div className="pb-4 border-b border-slate-100">
        <h3 className="text-xl font-bold text-[#14213D] flex items-center gap-2">
          <Settings className="w-5 h-5 text-[#2563EB]" />
          <span>Admin & Platform Settings</span>
        </h3>
        <p className="text-xs text-slate-500 mt-0.5">
          Authenticated administrator session and live system defaults.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
        <div className="p-4 rounded-xl bg-[#F7F9FC] border border-slate-200/80 space-y-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#2563EB] flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4" />
            Administrator Account
          </span>
          <p className="font-bold text-sm text-[#14213D]">{currentUser?.name || 'Admin'}</p>
          <p className="text-slate-600">{currentUser?.email}</p>
          <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#14213D] text-white text-[10px] font-bold uppercase">
            Role: {currentUser?.role}
          </span>
        </div>

        <div className="p-4 rounded-xl bg-[#F7F9FC] border border-slate-200/80 space-y-2.5">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#2563EB] flex items-center gap-1.5">
            <Clock className="w-4 h-4" />
            Platform Defaults & Alerts
          </span>
          <p className="text-slate-600">
            Timezone: <strong className="text-[#14213D]">Asia/Kolkata (IST)</strong> • Currency:{' '}
            <strong className="text-[#14213D]">INR (₹)</strong>
          </p>
          <p className="text-slate-600">
            Active Venues: <strong className="text-[#14213D]">{stats.activeBusinesses ?? 0}</strong> •
            Pending Approvals: <strong className="text-[#2563EB]">{stats.pendingRequests ?? 0}</strong>
          </p>
          <button
            type="button"
            onClick={toggleSound}
            className="h-9 px-3.5 rounded-xl bg-white border border-slate-200 hover:bg-[#EAF2FF] text-xs font-bold text-[#14213D] inline-flex items-center gap-2"
          >
            {soundEnabled ? (
              <Volume2 className="w-4 h-4 text-[#2563EB]" />
            ) : (
              <VolumeX className="w-4 h-4 text-slate-400" />
            )}
            <span>Notification Chimes: {soundEnabled ? 'Enabled' : 'Muted'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
