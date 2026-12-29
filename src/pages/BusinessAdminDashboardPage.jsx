import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  ClipboardCheck,
  Building2,
  Layers,
  Users,
  Ticket,
  CreditCard,
  BarChart3,
  Settings,
  LogOut,
  Menu,
  X,
  Plus,
  Pencil,
  Power,
  Trash2,
  RefreshCw,
  AlertCircle,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { useQueue } from '../context/QueueContext';
import { Modal } from '../components/common/Modal';
import { ConfirmLogoutModal } from '../components/common/ConfirmLogoutModal';
import { StaffManagementSection } from '../components/admin/StaffManagementSection';
import {
  AdminOverviewSection,
  AdminBusinessRequestsSection,
  AdminBusinessManagementSection,
  AdminBookingsSection,
  AdminPaymentsSection,
  AdminReportsAnalyticsSection,
  AdminSettingsSection,
} from '../components/admin/AdminSubViews';
import {
  fetchAdminOverviewApi,
  fetchAdminBusinessRequestsApi,
  approveBusinessRequestApi,
  rejectBusinessRequestApi,
  fetchAdminBusinessesApi,
  createAdminBusinessApi,
  updateAdminBusinessApi,
  updateAdminBusinessStatusApi,
  fetchAdminServicesApi,
  createAdminServiceApi,
  updateAdminServiceApi,
  deleteAdminServiceApi,
  fetchAdminBookingsApi,
  fetchAdminPaymentsApi,
} from '../utils/apiClient';

export const BusinessAdminDashboardPage = ({ initialTab = 'overview' }) => {
  const navigate = useNavigate();
  const {
    currentUser,
    businesses: publicBusinesses,
    refreshBusinesses,
    socketConnected,
    soundEnabled,
    toggleSound,
    addToast,
    logout,
  } = useQueue();

  const isGlobalAdmin = currentUser?.role === 'admin';

  const [activeTab, setActiveTab] = useState(initialTab);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);

  // Global Admin Overview & Analytics State
  const [overview, setOverview] = useState(null);
  const [overviewLoading, setOverviewLoading] = useState(false);
  const [overviewError, setOverviewError] = useState('');

  // Business Registration Requests State
  const [requests, setRequests] = useState([]);
  const [requestCounts, setRequestCounts] = useState({ all: 0, pending: 0, approved: 0, rejected: 0 });
  const [requestStatusFilter, setRequestStatusFilter] = useState('pending');
  const [requestsLoading, setRequestsLoading] = useState(false);
  const [requestsError, setRequestsError] = useState('');

  // Businesses State
  const [adminBusinesses, setAdminBusinesses] = useState([]);
  const [businessesLoading, setBusinessesLoading] = useState(false);

  // Services State (All Businesses for admin, single business for business_admin)
  const [serviceBizFilter, setServiceBizFilter] = useState('all');
  const [staffBizFilter, setStaffBizFilter] = useState('all');
  const [adminServices, setAdminServices] = useState([]);
  const [loadingAdminServices, setLoadingAdminServices] = useState(true);
  const [adminServicesError, setAdminServicesError] = useState('');
  const [togglingServiceId, setTogglingServiceId] = useState('');
  const [deletingService, setDeletingService] = useState(null);
  const [serviceDeleting, setServiceDeleting] = useState(false);

  // Add/Edit Service Modal State
  const [serviceModalOpen, setServiceModalOpen] = useState(false);
  const [editingService, setEditingService] = useState(null);
  const [serviceSaving, setServiceSaving] = useState(false);
  const [serviceErrors, setServiceErrors] = useState({});
  const [serviceForm, setServiceForm] = useState({
    businessId: '',
    name: '',
    duration: '15',
    feeType: 'fixed',
    feeAmount: '500',
    assignedCounterName: 'Counter 1',
    desc: '',
  });

  // Global Bookings & Payments State
  const [adminBookings, setAdminBookings] = useState([]);
  const [bookingsLoading, setBookingsLoading] = useState(false);
  const [bookingFilters, setBookingFilters] = useState({ businessId: 'all', status: 'all', q: '' });

  const [adminPayments, setAdminPayments] = useState([]);
  const [paymentSummary, setPaymentSummary] = useState({
    totalCount: 0,
    paidCount: 0,
    failedOrCancelledCount: 0,
    refundRequiredCount: 0,
    totalPaidFormatted: '₹0.00',
  });
  const [paymentsLoading, setPaymentsLoading] = useState(false);
  const [paymentFilters, setPaymentFilters] = useState({ businessId: 'all', status: 'all', q: '' });

  const handleTabSelect = (tabId) => {
    setActiveTab(tabId);
    if (tabId === 'staff') {
      navigate('/admin/staff');
    } else if (window.location.pathname === '/admin/staff') {
      navigate('/admin/dashboard');
    }
  };

  // Loaders
  const loadOverview = useCallback(async () => {
    if (!isGlobalAdmin) return;
    setOverviewLoading(true);
    setOverviewError('');
    try {
      const res = await fetchAdminOverviewApi();
      setOverview(res);
    } catch (err) {
      setOverviewError(err.message || 'Unable to load platform overview.');
    } finally {
      setOverviewLoading(false);
    }
  }, [isGlobalAdmin]);

  const loadRequests = useCallback(
    async (filterOverride) => {
      if (!isGlobalAdmin) return;
      const targetFilter = filterOverride ?? requestStatusFilter;
      setRequestsLoading(true);
      setRequestsError('');
      try {
        const res = await fetchAdminBusinessRequestsApi(targetFilter);
        setRequests(Array.isArray(res?.requests) ? res.requests : []);
        if (res?.counts) setRequestCounts(res.counts);
      } catch (err) {
        setRequestsError(err.message || 'Unable to load business requests.');
      } finally {
        setRequestsLoading(false);
      }
    },
    [isGlobalAdmin, requestStatusFilter]
  );

  const loadAdminBusinesses = useCallback(async () => {
    if (!isGlobalAdmin) return;
    setBusinessesLoading(true);
    try {
      const res = await fetchAdminBusinessesApi();
      setAdminBusinesses(Array.isArray(res?.businesses) ? res.businesses : []);
    } catch (err) {
      addToast({
        title: 'Businesses Load Notice',
        message: err.message || 'Unable to load businesses.',
        type: 'warning',
      });
    } finally {
      setBusinessesLoading(false);
    }
  }, [isGlobalAdmin, addToast]);

  const loadAdminServices = useCallback(
    async (bizOverride) => {
      const bizId = bizOverride ?? (isGlobalAdmin ? serviceBizFilter : '');
      setLoadingAdminServices(true);
      setAdminServicesError('');
      try {
        const res = await fetchAdminServicesApi(bizId);
        setAdminServices(Array.isArray(res?.services) ? res.services : []);
      } catch (err) {
        setAdminServicesError(err.message || 'Unable to load services.');
      } finally {
        setLoadingAdminServices(false);
      }
    },
    [isGlobalAdmin, serviceBizFilter]
  );

  const loadBookings = useCallback(
    async (overrideFilters) => {
      if (!isGlobalAdmin) return;
      const f = overrideFilters || bookingFilters;
      setBookingsLoading(true);
      try {
        const res = await fetchAdminBookingsApi(f);
        setAdminBookings(Array.isArray(res?.bookings) ? res.bookings : []);
      } catch {
        // Handled cleanly
      } finally {
        setBookingsLoading(false);
      }
    },
    [isGlobalAdmin, bookingFilters]
  );

  const loadPayments = useCallback(
    async (overrideFilters) => {
      if (!isGlobalAdmin) return;
      const f = overrideFilters || paymentFilters;
      setPaymentsLoading(true);
      try {
        const res = await fetchAdminPaymentsApi(f);
        setAdminPayments(Array.isArray(res?.payments) ? res.payments : []);
        if (res?.summary) setPaymentSummary(res.summary);
      } catch {
        // Handled cleanly
      } finally {
        setPaymentsLoading(false);
      }
    },
    [isGlobalAdmin, paymentFilters]
  );

  useEffect(() => {
    if (isGlobalAdmin) {
      loadOverview();
      loadRequests();
      loadAdminBusinesses();
      loadAdminServices();
      loadBookings();
      loadPayments();
    } else if (currentUser?.role === 'business_admin') {
      loadAdminServices();
    }
  }, [
    isGlobalAdmin,
    currentUser?.role,
    loadOverview,
    loadRequests,
    loadAdminBusinesses,
    loadAdminServices,
    loadBookings,
    loadPayments,
  ]);

  // Menu items tailored cleanly for Global Admin vs legacy business_admin
  const menuItems = isGlobalAdmin
    ? [
        { id: 'overview', label: 'Dashboard Overview', icon: LayoutDashboard },
        {
          id: 'requests',
          label: 'Registration Requests',
          icon: ClipboardCheck,
          badge: (requestCounts.pending ?? overview?.stats?.pendingRequests ?? 0) || null,
        },
        { id: 'businesses', label: 'Business Management', icon: Building2 },
        { id: 'services', label: 'Service Management', icon: Layers },
        { id: 'staff', label: 'Staff Management', icon: Users },
        { id: 'bookings', label: 'Queue & Bookings', icon: Ticket },
        { id: 'payments', label: 'Payments', icon: CreditCard },
        { id: 'reports', label: 'Reports & Analytics', icon: BarChart3 },
        { id: 'settings', label: 'Settings', icon: Settings },
      ]
    : [
        { id: 'services', label: 'Service Management', icon: Layers },
        { id: 'staff', label: 'Staff Management', icon: Users },
        { id: 'settings', label: 'Settings', icon: Settings },
      ];

  const scopedBusinessForLegacy =
    publicBusinesses.find(
      (b) => b.mongoId === currentUser?.businessId || b.id === currentUser?.businessId
    ) || null;

  // Request Handlers
  const handleApproveRequest = async (requestId) => {
    try {
      const res = await approveBusinessRequestApi(requestId);
      addToast({
        title: 'Business Approved',
        message: res?.message || 'Business approved and unique Business ID generated.',
        type: 'success',
      });
      await Promise.all([loadRequests(), loadAdminBusinesses(), loadOverview(), refreshBusinesses()]);
    } catch (err) {
      addToast({
        title: 'Approval Failed',
        message: err.message || 'Unable to approve registration request.',
        type: 'error',
      });
    }
  };

  const handleRejectRequest = async (requestId, reason) => {
    try {
      const res = await rejectBusinessRequestApi(requestId, { reason });
      addToast({
        title: 'Request Rejected',
        message: res?.message || 'Registration request marked rejected.',
        type: 'info',
      });
      await Promise.all([loadRequests(), loadOverview()]);
    } catch (err) {
      addToast({
        title: 'Reject Failed',
        message: err.message || 'Unable to reject request.',
        type: 'error',
      });
    }
  };

  // Business Management Handlers
  const handleCreateBusiness = async (payload) => {
    const res = await createAdminBusinessApi(payload);
    addToast({
      title: 'Business Created',
      message: res?.message || 'Approved business added.',
      type: 'success',
    });
    await Promise.all([loadAdminBusinesses(), loadOverview(), refreshBusinesses()]);
  };

  const handleUpdateBusiness = async (businessId, payload) => {
    const res = await updateAdminBusinessApi(businessId, payload);
    addToast({
      title: 'Business Updated',
      message: res?.message || 'Business profile saved.',
      type: 'success',
    });
    await Promise.all([loadAdminBusinesses(), loadOverview(), refreshBusinesses()]);
  };

  const handleToggleBusinessStatus = async (businessId, nextIsActive) => {
    const res = await updateAdminBusinessStatusApi(businessId, nextIsActive);
    addToast({
      title: nextIsActive ? 'Business Activated' : 'Business Deactivated',
      message: res?.message || 'Business status updated.',
      type: 'info',
    });
    await Promise.all([loadAdminBusinesses(), loadOverview(), refreshBusinesses()]);
  };

  // Service Modal & CRUD Handlers
  const openAddServiceModal = () => {
    const defaultBizId =
      serviceBizFilter !== 'all'
        ? serviceBizFilter
        : adminBusinesses.find((b) => b.isActive !== false)?.mongoId || adminBusinesses[0]?.mongoId || '';
    setEditingService(null);
    setServiceForm({
      businessId: defaultBizId,
      name: '',
      duration: '15',
      feeType: 'fixed',
      feeAmount: '500',
      assignedCounterName: 'Counter 1',
      desc: '',
    });
    setServiceErrors({});
    setServiceModalOpen(true);
  };

  const openEditServiceModal = (srv) => {
    setEditingService(srv);
    setServiceForm({
      businessId: srv.businessId || '',
      name: srv.name || '',
      duration: String(srv.durationMinutes || 15),
      feeType: srv.feeType || (Number(srv.feeAmount || 0) === 0 ? 'free' : 'fixed'),
      feeAmount: String(srv.feeAmount ?? 0),
      assignedCounterName: srv.assignedCounterName || 'Counter 1',
      desc: srv.description || '',
    });
    setServiceErrors({});
    setServiceModalOpen(true);
  };

  const handleSaveServiceSubmit = async (e) => {
    e.preventDefault();
    if (serviceSaving) return;

    const errs = {};
    const trimmedName = serviceForm.name.trim();
    const parsedDuration = Number(serviceForm.duration);
    const parsedFee = serviceForm.feeType === 'free' ? 0 : Number(serviceForm.feeAmount);

    if (isGlobalAdmin && !editingService && !serviceForm.businessId) {
      errs.businessId = 'Please select the business for this service.';
    }
    if (trimmedName.length < 2) {
      errs.name = 'Service name must be at least 2 characters.';
    }
    if (!Number.isFinite(parsedDuration) || parsedDuration < 1 || parsedDuration > 240) {
      errs.duration = 'Duration must be between 1 and 240 minutes.';
    }
    if (serviceForm.feeType !== 'free') {
      if (!Number.isFinite(parsedFee) || parsedFee <= 0 || parsedFee > 500000) {
        errs.feeAmount = 'Enter a paid fee greater than ₹0 (up to ₹5,00,000), or select Free.';
      }
    }

    if (Object.keys(errs).length > 0) {
      setServiceErrors(errs);
      return;
    }

    setServiceErrors({});
    setServiceSaving(true);
    try {
      const payload = {
        ...(isGlobalAdmin && !editingService ? { businessId: serviceForm.businessId } : {}),
        name: trimmedName,
        description: serviceForm.desc.trim(),
        durationMinutes: Math.round(parsedDuration),
        feeType: serviceForm.feeType,
        feeAmount: serviceForm.feeType === 'free' ? 0 : Math.round(parsedFee * 100) / 100,
        assignedCounterName: serviceForm.assignedCounterName.trim() || 'Counter 1',
      };

      if (editingService?.mongoId) {
        const res = await updateAdminServiceApi(editingService.mongoId, payload);
        if (res?.service) {
          setAdminServices((prev) =>
            prev.map((s) => (s.mongoId === res.service.mongoId ? res.service : s))
          );
        }
        addToast({
          title: 'Service Updated',
          message: `${res?.service?.name || trimmedName} updated.`,
          type: 'success',
        });
      } else {
        const res = await createAdminServiceApi(payload);
        if (res?.service) {
          setAdminServices((prev) => [res.service, ...prev]);
        }
        addToast({
          title: 'Service Created',
          message: `${res?.service?.name || trimmedName} added and linked to business.`,
          type: 'success',
        });
      }

      setServiceModalOpen(false);
      refreshBusinesses();
      if (isGlobalAdmin) {
        loadOverview();
        loadAdminBusinesses();
      }
    } catch (err) {
      setServiceErrors({
        general: err.message || 'Unable to save service configuration.',
        ...(err.field ? { [err.field]: err.message } : {}),
      });
    } finally {
      setServiceSaving(false);
    }
  };

  const handleToggleServiceStatus = async (srv) => {
    if (!srv?.mongoId || togglingServiceId) return;
    setTogglingServiceId(srv.mongoId);
    try {
      const res = await updateAdminServiceApi(srv.mongoId, { isActive: !srv.isActive });
      if (res?.service) {
        setAdminServices((prev) =>
          prev.map((s) => (s.mongoId === res.service.mongoId ? res.service : s))
        );
      }
      addToast({
        title: res?.service?.isActive ? 'Service Activated' : 'Service Deactivated',
        message: `${srv.name} is now ${res?.service?.isActive ? 'active' : 'inactive'}.`,
        type: 'info',
      });
      refreshBusinesses();
      if (isGlobalAdmin) loadOverview();
    } catch (err) {
      addToast({
        title: 'Update Failed',
        message: err.message || 'Unable to update service status.',
        type: 'error',
      });
    } finally {
      setTogglingServiceId('');
    }
  };

  const handleConfirmDeleteService = async () => {
    if (!deletingService?.mongoId || serviceDeleting) return;
    setServiceDeleting(true);
    try {
      const res = await deleteAdminServiceApi(deletingService.mongoId);
      setAdminServices((prev) => prev.filter((s) => s.mongoId !== deletingService.mongoId));
      setDeletingService(null);
      addToast({
        title: 'Service Deleted',
        message: res?.message || 'Service removed permanently.',
        type: 'success',
      });
      refreshBusinesses();
      if (isGlobalAdmin) {
        loadOverview();
        loadAdminBusinesses();
      }
    } catch (err) {
      addToast({
        title: 'Delete Blocked',
        message: err.message || 'Unable to delete service.',
        type: 'warning',
      });
    } finally {
      setServiceDeleting(false);
    }
  };

  const handleConfirmLogout = () => {
    logout();
    navigate('/login');
  };

  const renderSidebarNav = (isMobile = false) => (
    <nav className="space-y-1">
      {menuItems.map((item) => {
        const Icon = item.icon;
        const isActive = activeTab === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              handleTabSelect(item.id);
              if (isMobile) setMobileMenuOpen(false);
            }}
            className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all ${
              isActive
                ? 'bg-[#2563EB] text-white shadow-soft'
                : 'text-slate-300 hover:text-white hover:bg-white/10'
            }`}
            title={item.label}
          >
            <span className="flex items-center gap-3 min-w-0">
              <Icon className="w-4 h-4 flex-shrink-0 text-[#EAF2FF]" />
              {(!sidebarCollapsed || isMobile) && <span className="truncate">{item.label}</span>}
            </span>
            {(!sidebarCollapsed || isMobile) && item.badge ? (
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                  isActive ? 'bg-white/20 text-white' : 'bg-[#2563EB] text-white'
                }`}
              >
                {item.badge}
              </span>
            ) : null}
          </button>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen bg-[#F7F9FC] flex">
      {/* Desktop Left Sidebar (Dark Navy #14213D) */}
      <aside
        className={`hidden lg:flex ${
          sidebarCollapsed ? 'w-20' : 'w-64'
        } bg-[#14213D] text-white flex-col justify-between transition-all duration-300 p-4 sticky top-0 h-screen z-30 flex-shrink-0 shadow-xl`}
      >
        <div className="space-y-6 overflow-y-auto">
          <div
            className={`flex ${
              sidebarCollapsed
                ? 'flex-col items-center gap-2.5 px-1 pt-2'
                : 'items-center justify-between px-2 pt-2 gap-2'
            }`}
          >
            {sidebarCollapsed ? (
              <img
                src="/assets/queueless-icon.png"
                alt="QueueLess"
                className="h-9 w-9 object-contain flex-shrink-0"
              />
            ) : (
              <div className="min-w-0">
                <img
                  src="/assets/queueless-logo-white.png"
                  alt="QueueLess"
                  className="h-8 w-auto object-contain flex-shrink-0"
                />
                <span className="text-[10px] font-semibold block text-[#EAF2FF]/80 uppercase tracking-wider mt-1">
                  {isGlobalAdmin ? 'Platform Admin' : 'Business Admin'}
                </span>
              </div>
            )}
            <button
              type="button"
              onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-[#EAF2FF] transition-colors flex-shrink-0"
              title="Toggle sidebar"
              aria-label="Toggle admin sidebar"
            >
              <Menu className="w-4 h-4" />
            </button>
          </div>

          {renderSidebarNav(false)}
        </div>

        <div className="pt-4 border-t border-white/10 space-y-2">
          {!sidebarCollapsed ? (
            <div className="space-y-2">
              <div className="flex items-center gap-2.5 p-2 rounded-xl bg-white/[0.06]">
                <img
                  src={currentUser?.avatar || '/images/avatar-admin.jpg'}
                  alt={currentUser?.name || 'Admin'}
                  className="w-8 h-8 rounded-full object-cover ring-2 ring-white/20"
                />
                <div className="truncate">
                  <p className="text-xs font-bold text-white truncate">
                    {currentUser?.name || 'QueueLess Admin'}
                  </p>
                  <p className="text-[10px] text-slate-300 truncate">{currentUser?.email}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setLogoutModalOpen(true)}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-white/10 hover:bg-rose-500/20 text-rose-200 hover:text-white text-xs font-semibold transition-colors"
              >
                <LogOut className="w-4 h-4" />
                <span>Logout</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setLogoutModalOpen(true)}
              className="w-full flex justify-center p-2.5 text-rose-300 hover:bg-white/10 rounded-xl"
              title="Logout"
            >
              <LogOut className="w-4 h-4" />
            </button>
          )}
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            onClick={() => setMobileMenuOpen(false)}
            className="fixed inset-0 bg-[#14213D]/60 backdrop-blur-xs"
            aria-hidden="true"
          />
          <aside className="relative z-10 w-68 max-w-[82vw] bg-[#14213D] text-white flex flex-col justify-between p-4 min-h-screen shadow-2xl">
            <div className="space-y-5">
              <div className="flex items-center justify-between px-2 pt-1 gap-2">
                <div>
                  <img
                    src="/assets/queueless-logo-white.png"
                    alt="QueueLess"
                    className="h-8 w-auto object-contain flex-shrink-0"
                  />
                  <span className="text-[10px] font-semibold block text-[#EAF2FF]/80 uppercase tracking-wider mt-1">
                    {isGlobalAdmin ? 'Platform Admin' : 'Business Admin'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-2 rounded-xl bg-white/10 text-white"
                  aria-label="Close admin menu"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              {renderSidebarNav(true)}
            </div>

            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                setLogoutModalOpen(true);
              }}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-white/10 hover:bg-rose-500/20 text-rose-200 text-xs font-semibold"
            >
              <LogOut className="w-4 h-4" />
              <span>Logout</span>
            </button>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-3 sticky top-0 z-20 shadow-xs">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-xl bg-[#F7F9FC] border border-slate-200 text-[#14213D]"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>

            <span className="text-xs font-bold uppercase tracking-wider text-[#14213D] bg-[#F7F9FC] px-3 py-1.5 rounded-full border border-slate-200 truncate">
              {isGlobalAdmin
                ? 'QueueLess Central Admin'
                : scopedBusinessForLegacy?.name || 'Business Portal'}
            </span>

            <span
              className={`hidden sm:inline-flex items-center gap-1.5 text-[11px] font-semibold px-3 py-1 rounded-full border ${
                socketConnected
                  ? 'bg-[#EAF2FF] text-[#2563EB] border-[#2563EB]/25'
                  : 'bg-slate-100 text-slate-600 border-slate-200'
              }`}
            >
              {socketConnected ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
              <span>{socketConnected ? 'Live Sync Active' : 'Connecting...'}</span>
            </span>
          </div>

          <div className="flex items-center gap-2.5 flex-shrink-0">
            {isGlobalAdmin && (requestCounts.pending ?? 0) > 0 && (
              <button
                type="button"
                onClick={() => handleTabSelect('requests')}
                className="hidden sm:inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl bg-[#EAF2FF] hover:bg-[#2563EB] text-[#2563EB] hover:text-white text-xs font-bold transition-colors"
              >
                <ClipboardCheck className="w-3.5 h-3.5" />
                <span>{requestCounts.pending} Pending Requests</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setLogoutModalOpen(true)}
              className="h-9 px-3.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold border border-rose-200/70 transition-colors flex items-center gap-1.5"
              title="Logout"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </header>

        <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl w-full mx-auto">
          {activeTab === 'overview' && isGlobalAdmin && (
            <AdminOverviewSection
              overview={overview}
              loading={overviewLoading}
              error={overviewError}
              onRefresh={loadOverview}
              onNavigateTab={handleTabSelect}
            />
          )}

          {activeTab === 'requests' && isGlobalAdmin && (
            <AdminBusinessRequestsSection
              requests={requests}
              counts={requestCounts}
              statusFilter={requestStatusFilter}
              onChangeFilter={(nextFilter) => {
                setRequestStatusFilter(nextFilter);
                loadRequests(nextFilter);
              }}
              loading={requestsLoading}
              error={requestsError}
              onRefresh={() => loadRequests()}
              onApprove={handleApproveRequest}
              onReject={handleRejectRequest}
            />
          )}

          {activeTab === 'businesses' && isGlobalAdmin && (
            <AdminBusinessManagementSection
              businesses={adminBusinesses}
              loading={businessesLoading}
              onRefresh={loadAdminBusinesses}
              onCreateBusiness={handleCreateBusiness}
              onUpdateBusiness={handleUpdateBusiness}
              onToggleBusinessStatus={handleToggleBusinessStatus}
              onOpenBusinessServices={(bizId) => {
                setServiceBizFilter(bizId);
                loadAdminServices(bizId);
                handleTabSelect('services');
              }}
              onOpenBusinessStaff={(bizId) => {
                setStaffBizFilter(bizId);
                handleTabSelect('staff');
              }}
            />
          )}

          {activeTab === 'services' && (
            <div className="bg-white rounded-2xl p-6 sm:p-8 border border-slate-200/90 shadow-soft space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
                <div>
                  <h3 className="text-xl font-bold text-[#14213D]">Service Management</h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Add, edit, configure INR fees (Free, Fixed, or Starting From), activate/deactivate, or delete service desks.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
                  {isGlobalAdmin && (
                    <select
                      aria-label="Filter services by business"
                      value={serviceBizFilter}
                      onChange={(e) => {
                        const nextBiz = e.target.value;
                        setServiceBizFilter(nextBiz);
                        loadAdminServices(nextBiz);
                      }}
                      className="h-10 px-3 rounded-xl border border-slate-200 bg-[#F7F9FC] text-xs font-semibold text-[#14213D] outline-none focus:border-[#2563EB]"
                    >
                      <option value="all">All Businesses</option>
                      {adminBusinesses.map((b) => (
                        <option key={b.mongoId} value={b.mongoId}>
                          {b.name}
                        </option>
                      ))}
                    </select>
                  )}

                  <button
                    type="button"
                    onClick={() => loadAdminServices()}
                    disabled={loadingAdminServices}
                    className="h-10 px-3.5 rounded-xl border border-slate-200 bg-white hover:bg-[#F7F9FC] text-[#14213D] text-xs font-semibold transition-colors inline-flex items-center gap-1.5"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 text-[#2563EB] ${
                        loadingAdminServices ? 'animate-spin' : ''
                      }`}
                    />
                    <span className="hidden sm:inline">Refresh</span>
                  </button>

                  <button
                    type="button"
                    onClick={openAddServiceModal}
                    className="h-10 px-4 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold shadow-sm flex items-center gap-1.5"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Add Service</span>
                  </button>
                </div>
              </div>

              {adminServicesError && (
                <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 flex-shrink-0" />
                    <span>{adminServicesError}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => loadAdminServices()}
                    className="px-3 py-1 rounded-lg bg-white border border-rose-200 text-rose-700"
                  >
                    Retry
                  </button>
                </div>
              )}

              {loadingAdminServices ? (
                <div className="space-y-3">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="h-24 rounded-xl bg-[#F7F9FC] border border-slate-200 animate-pulse" />
                  ))}
                </div>
              ) : adminServices.length === 0 ? (
                <div className="p-10 rounded-xl bg-[#F7F9FC] border border-dashed border-slate-200 text-center space-y-2">
                  <p className="text-sm font-bold text-[#14213D]">No Services Configured</p>
                  <p className="text-xs text-slate-500">
                    Add services for any approved business to start accepting digital tokens.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4">
                  {adminServices.map((srv) => {
                    const isBusy = togglingServiceId === srv.mongoId;
                    return (
                      <div
                        key={srv.mongoId || srv.id}
                        className="p-5 rounded-xl bg-[#F7F9FC] border border-slate-200/80 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                      >
                        <div className="space-y-1.5 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h4 className="text-sm font-bold text-[#14213D]">{srv.name}</h4>
                            {srv.businessName && (
                              <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-[#14213D] text-white font-semibold">
                                {srv.businessName}
                              </span>
                            )}
                            <span
                              className={`text-[10px] px-2.5 py-0.5 rounded-full font-bold uppercase ${
                                srv.isActive
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-slate-200 text-slate-700'
                              }`}
                            >
                              {srv.isActive ? 'Active' : 'Inactive'}
                            </span>
                            <span
                              className={`text-[10px] px-2.5 py-0.5 rounded-full font-bold ${
                                srv.isPaidService
                                  ? 'bg-[#EAF2FF] text-[#2563EB]'
                                  : 'bg-white text-slate-600 border border-slate-200'
                              }`}
                            >
                              {srv.isPaidService ? 'Online Payment' : 'Free'}
                            </span>
                          </div>
                          <p className="text-xs text-slate-600">{srv.description}</p>
                          <div className="flex flex-wrap items-center gap-3 text-xs pt-0.5">
                            <span className="font-semibold text-[#14213D]">Duration: {srv.duration}</span>
                            <span className="text-slate-300">•</span>
                            <span className="font-mono font-bold text-[#2563EB]">
                              Fee: {srv.feeFormatted}
                            </span>
                            <span className="text-slate-300">•</span>
                            <span className="text-slate-500">{srv.assignedCounterName}</span>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 flex-shrink-0">
                          <button
                            type="button"
                            onClick={() => openEditServiceModal(srv)}
                            className="h-9 px-3 rounded-xl bg-white border border-slate-200 hover:border-[#2563EB]/40 text-xs font-semibold text-[#14213D] inline-flex items-center gap-1.5"
                          >
                            <Pencil className="w-3.5 h-3.5 text-[#2563EB]" />
                            <span>Edit</span>
                          </button>

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleToggleServiceStatus(srv)}
                            className={`h-9 px-3 rounded-xl text-xs font-semibold border inline-flex items-center gap-1.5 disabled:opacity-60 ${
                              srv.isActive
                                ? 'bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-200'
                                : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-200'
                            }`}
                          >
                            <Power className="w-3.5 h-3.5" />
                            <span>{isBusy ? 'Updating...' : srv.isActive ? 'Deactivate' : 'Activate'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setDeletingService(srv)}
                            className="h-9 px-3 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold inline-flex items-center gap-1.5"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Delete</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {activeTab === 'staff' && (
            <StaffManagementSection
              business={scopedBusinessForLegacy}
              allBusinesses={adminBusinesses}
              initialBusinessFilter={staffBizFilter}
              onStaffChanged={() => {
                if (isGlobalAdmin) {
                  loadAdminBusinesses();
                  loadOverview();
                }
              }}
            />
          )}

          {activeTab === 'bookings' && isGlobalAdmin && (
            <AdminBookingsSection
              bookings={adminBookings}
              businesses={adminBusinesses}
              businessFilter={bookingFilters.businessId}
              statusFilter={bookingFilters.status}
              searchQuery={bookingFilters.q}
              loading={bookingsLoading}
              onRefresh={() => loadBookings()}
              onChangeFilters={(patch) => {
                const next = { ...bookingFilters, ...patch };
                setBookingFilters(next);
                loadBookings(next);
              }}
            />
          )}

          {activeTab === 'payments' && isGlobalAdmin && (
            <AdminPaymentsSection
              payments={adminPayments}
              summary={paymentSummary}
              businesses={adminBusinesses}
              businessFilter={paymentFilters.businessId}
              statusFilter={paymentFilters.status}
              searchQuery={paymentFilters.q}
              loading={paymentsLoading}
              onRefresh={() => loadPayments()}
              onChangeFilters={(patch) => {
                const next = { ...paymentFilters, ...patch };
                setPaymentFilters(next);
                loadPayments(next);
              }}
            />
          )}

          {activeTab === 'reports' && isGlobalAdmin && (
            <AdminReportsAnalyticsSection
              overview={overview}
              loading={overviewLoading}
              onRefresh={loadOverview}
            />
          )}

          {activeTab === 'settings' && (
            <AdminSettingsSection
              currentUser={currentUser}
              overview={overview}
              soundEnabled={soundEnabled}
              toggleSound={toggleSound}
            />
          )}
        </div>
      </main>

      {/* Add / Edit Service Modal */}
      <Modal
        isOpen={serviceModalOpen}
        onClose={() => !serviceSaving && setServiceModalOpen(false)}
        title={editingService ? 'Edit Service & Fee' : 'Add Service to Business'}
        subtitle={
          editingService
            ? `Updating ${editingService.name}`
            : 'Link a new service desk and fee configuration to a business'
        }
      >
        <form onSubmit={handleSaveServiceSubmit} className="space-y-4">
          {serviceErrors.general && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{serviceErrors.general}</span>
            </div>
          )}

          {isGlobalAdmin && !editingService && (
            <div>
              <label className="ql-label">Target Business *</label>
              <select
                value={serviceForm.businessId}
                onChange={(e) => setServiceForm({ ...serviceForm, businessId: e.target.value })}
                className={`ql-input cursor-pointer ${
                  serviceErrors.businessId ? 'border-rose-400 bg-rose-50/40' : ''
                }`}
              >
                <option value="">-- Select Approved Business --</option>
                {adminBusinesses.map((b) => (
                  <option key={b.mongoId} value={b.mongoId}>
                    {b.name} ({b.businessCode})
                  </option>
                ))}
              </select>
              {serviceErrors.businessId && (
                <p className="text-xs text-rose-600 font-medium mt-1">{serviceErrors.businessId}</p>
              )}
            </div>
          )}

          <div>
            <label className="ql-label">Service Name *</label>
            <input
              type="text"
              value={serviceForm.name}
              onChange={(e) => setServiceForm({ ...serviceForm, name: e.target.value })}
              placeholder="e.g. Orthopedic Consultation"
              className={`ql-input ${serviceErrors.name ? 'border-rose-400 bg-rose-50/40' : ''}`}
            />
            {serviceErrors.name && (
              <p className="text-xs text-rose-600 font-medium mt-1">{serviceErrors.name}</p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="ql-label">Duration (Minutes) *</label>
              <input
                type="number"
                min="1"
                max="240"
                value={serviceForm.duration}
                onChange={(e) => setServiceForm({ ...serviceForm, duration: e.target.value })}
                className={`ql-input ${serviceErrors.duration ? 'border-rose-400 bg-rose-50/40' : ''}`}
              />
              {serviceErrors.duration && (
                <p className="text-xs text-rose-600 font-medium mt-1">{serviceErrors.duration}</p>
              )}
            </div>

            <div>
              <label className="ql-label">Assigned Counter Name</label>
              <input
                type="text"
                value={serviceForm.assignedCounterName}
                onChange={(e) =>
                  setServiceForm({ ...serviceForm, assignedCounterName: e.target.value })
                }
                placeholder="e.g. Counter 1"
                className="ql-input"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="ql-label">Fee Type</label>
              <select
                value={serviceForm.feeType}
                onChange={(e) => {
                  const nextType = e.target.value;
                  setServiceForm({
                    ...serviceForm,
                    feeType: nextType,
                    feeAmount:
                      nextType === 'free'
                        ? '0'
                        : serviceForm.feeAmount === '0'
                          ? '500'
                          : serviceForm.feeAmount,
                  });
                }}
                className="ql-input cursor-pointer"
              >
                <option value="free">Free (No Online Payment)</option>
                <option value="fixed">Fixed Fee (₹)</option>
                <option value="starting_from">Starting From (₹)</option>
              </select>
            </div>

            <div>
              <label className="ql-label">Service Fee (INR ₹)</label>
              <input
                type="number"
                min="0"
                max="500000"
                step="0.01"
                disabled={serviceForm.feeType === 'free'}
                value={serviceForm.feeType === 'free' ? '0' : serviceForm.feeAmount}
                onChange={(e) => setServiceForm({ ...serviceForm, feeAmount: e.target.value })}
                className={`ql-input ${
                  serviceForm.feeType === 'free' ? 'bg-slate-100 text-slate-500 cursor-not-allowed' : ''
                } ${serviceErrors.feeAmount ? 'border-rose-400 bg-rose-50/40' : ''}`}
              />
              {serviceErrors.feeAmount && (
                <p className="text-xs text-rose-600 font-medium mt-1">{serviceErrors.feeAmount}</p>
              )}
            </div>
          </div>

          <div>
            <label className="ql-label">Description</label>
            <textarea
              rows={3}
              value={serviceForm.desc}
              onChange={(e) => setServiceForm({ ...serviceForm, desc: e.target.value })}
              placeholder="Brief overview of what visitors receive..."
              className="w-full p-3.5 bg-[#F7F9FC] border border-slate-200 rounded-xl text-sm text-slate-800 focus:bg-white focus:border-[#2563EB] outline-none resize-none"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
            <button
              type="button"
              disabled={serviceSaving}
              onClick={() => setServiceModalOpen(false)}
              className="ql-btn-secondary h-10"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={serviceSaving}
              className="ql-btn-primary h-10 disabled:opacity-60"
            >
              {serviceSaving ? 'Saving...' : editingService ? 'Save Changes' : 'Save Service'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Service Confirmation Modal */}
      <Modal
        isOpen={Boolean(deletingService)}
        onClose={() => !serviceDeleting && setDeletingService(null)}
        title="Delete Service"
        subtitle={deletingService ? `${deletingService.name} (${deletingService.businessName || ''})` : ''}
      >
        <div className="space-y-4">
          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 leading-relaxed">
            Deleting removes this service permanently and unlinks it from assigned staff. If existing bookings or payments reference it, QueueLess will ask you to deactivate it instead to protect audit history.
          </div>
          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
            <button
              type="button"
              disabled={serviceDeleting}
              onClick={() => setDeletingService(null)}
              className="ql-btn-secondary h-10"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={serviceDeleting}
              onClick={handleConfirmDeleteService}
              className="h-10 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold"
            >
              {serviceDeleting ? 'Deleting...' : 'Delete Permanently'}
            </button>
          </div>
        </div>
      </Modal>

      <ConfirmLogoutModal
        isOpen={logoutModalOpen}
        onClose={() => setLogoutModalOpen(false)}
        onConfirm={handleConfirmLogout}
        roleLabel="Admin"
      />
    </div>
  );
};
