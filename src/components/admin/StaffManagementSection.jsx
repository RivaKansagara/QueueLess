import React, { useState, useEffect, useCallback } from 'react';
import {
  Users,
  Plus,
  Search,
  Mail,
  Phone,
  Pencil,
  Power,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Layers,
  Check,
} from 'lucide-react';
import { useQueue } from '../../context/QueueContext';
import { Modal } from '../common/Modal';
import {
  fetchAdminStaffApi,
  createAdminStaffApi,
  updateAdminStaffApi,
  updateAdminStaffStatusApi,
  fetchAdminServicesApi,
  fetchBusinessByIdApi,
} from '../../utils/apiClient';

export const StaffManagementSection = ({
  business,
  allBusinesses = [],
  initialBusinessFilter = 'all',
  onStaffChanged,
}) => {
  const { currentUser, addToast } = useQueue();
  const isGlobalAdmin = currentUser?.role === 'admin';

  const [staffList, setStaffList] = useState([]);
  const [loadingStaff, setLoadingStaff] = useState(true);
  const [staffError, setStaffError] = useState('');
  const [businessFilter, setBusinessFilter] = useState(initialBusinessFilter || 'all');

  const [availableServices, setAvailableServices] = useState([]);
  const [loadingServices, setLoadingServices] = useState(false);
  const [servicesError, setServicesError] = useState('');

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'active' | 'inactive'
  const [togglingStaffId, setTogglingStaffId] = useState('');

  // Modal state (Add or Edit)
  const [modalOpen, setModalOpen] = useState(false);
  const [editingStaff, setEditingStaff] = useState(null);
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [formData, setFormData] = useState({
    businessId: '',
    name: '',
    email: '',
    phone: '',
    password: '',
    assignedServiceIds: [],
  });

  const adminBusinessId = currentUser?.businessId || null;

  const loadStaff = useCallback(async () => {
    setLoadingStaff(true);
    setStaffError('');
    try {
      const res = await fetchAdminStaffApi(isGlobalAdmin ? businessFilter : '');
      setStaffList(Array.isArray(res?.staff) ? res.staff : []);
    } catch (err) {
      setStaffError(err.message || 'Unable to load staff members.');
    } finally {
      setLoadingStaff(false);
    }
  }, [isGlobalAdmin, businessFilter]);

  const loadBusinessServices = useCallback(
    async (targetBizIdOverride = '') => {
      const targetBizId = isGlobalAdmin ? targetBizIdOverride : adminBusinessId;
      if (!targetBizId || targetBizId === 'all') {
        setAvailableServices([]);
        setLoadingServices(false);
        return [];
      }

      setLoadingServices(true);
      setServicesError('');
      try {
        const res = isGlobalAdmin
          ? await fetchAdminServicesApi(targetBizId)
          : await fetchBusinessByIdApi(targetBizId);
        const services = isGlobalAdmin
          ? Array.isArray(res?.services)
            ? res.services.filter((s) => s.isActive !== false)
            : []
          : Array.isArray(res?.business?.services)
            ? res.business.services
            : [];
        setAvailableServices(services);
        return services;
      } catch (err) {
        if (
          !isGlobalAdmin &&
          business &&
          (business.mongoId === targetBizId || business.id === targetBizId) &&
          Array.isArray(business.services)
        ) {
          setAvailableServices(business.services);
          return business.services;
        }
        setServicesError(err.message || 'Unable to load services for selected business.');
        setAvailableServices([]);
        return [];
      } finally {
        setLoadingServices(false);
      }
    },
    [isGlobalAdmin, adminBusinessId, business]
  );

  useEffect(() => {
    if (currentUser?.role === 'admin' || currentUser?.role === 'business_admin') {
      loadStaff();
      if (!isGlobalAdmin) {
        loadBusinessServices();
      }
    }
  }, [currentUser?.role, isGlobalAdmin, loadStaff, loadBusinessServices]);

  const openAddModal = async () => {
    const defaultBizId = isGlobalAdmin
      ? businessFilter !== 'all'
        ? businessFilter
        : allBusinesses.find((b) => b.isActive !== false)?.mongoId || allBusinesses[0]?.mongoId || ''
      : adminBusinessId || '';

    setEditingStaff(null);
    setFormData({
      businessId: defaultBizId,
      name: '',
      email: '',
      phone: '',
      password: '',
      assignedServiceIds: [],
    });
    setShowPassword(false);
    setFieldErrors({});
    setFormError('');
    setModalOpen(true);

    if (defaultBizId) {
      await loadBusinessServices(defaultBizId);
    } else {
      setAvailableServices([]);
    }
  };

  const openEditModal = async (staffMember) => {
    const targetBizId = staffMember.businessId || adminBusinessId || '';
    const loadedServices = await loadBusinessServices(targetBizId);
    const validIdsSet = new Set(loadedServices.map((s) => s.mongoId).filter(Boolean));
    const preselectedIds = (staffMember.assignedServiceIds || []).filter((id) =>
      validIdsSet.size > 0 ? validIdsSet.has(id) : true
    );

    setEditingStaff(staffMember);
    setFormData({
      businessId: targetBizId,
      name: staffMember.name || '',
      email: staffMember.email || '',
      phone: staffMember.phone || '',
      password: '',
      assignedServiceIds: preselectedIds,
    });
    setShowPassword(false);
    setFieldErrors({});
    setFormError('');
    setModalOpen(true);
  };

  const closeModal = () => {
    if (submitting) return;
    setModalOpen(false);
  };

  const toggleServiceSelection = (serviceMongoId) => {
    setFormData((prev) => {
      const exists = prev.assignedServiceIds.includes(serviceMongoId);
      return {
        ...prev,
        assignedServiceIds: exists
          ? prev.assignedServiceIds.filter((id) => id !== serviceMongoId)
          : [...prev.assignedServiceIds, serviceMongoId],
      };
    });
  };

  const selectAllServices = () => {
    setFormData((prev) => ({
      ...prev,
      assignedServiceIds: availableServices.map((s) => s.mongoId).filter(Boolean),
    }));
  };

  const clearSelectedServices = () => {
    setFormData((prev) => ({
      ...prev,
      assignedServiceIds: [],
    }));
  };

  const validateForm = () => {
    const errs = {};
    const trimmedName = formData.name.trim();
    const trimmedEmail = formData.email.trim().toLowerCase();
    const trimmedPhone = formData.phone.trim();

    if (trimmedName.length < 2 || trimmedName.length > 100) {
      errs.name = 'Full name must be between 2 and 100 characters.';
    }

    if (isGlobalAdmin && !editingStaff && !formData.businessId) {
      errs.businessId = 'Please choose an approved business for this staff member.';
    }

    if (!editingStaff) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
      if (!trimmedEmail || !emailRegex.test(trimmedEmail)) {
        errs.email = 'Please enter a valid staff email address.';
      }

      if (!formData.password || formData.password.trim().length < 6) {
        errs.password = 'Password must be at least 6 characters.';
      }
    } else if (isGlobalAdmin && formData.password && formData.password.trim().length < 6) {
      errs.password = 'New temporary password must be at least 6 characters.';
    }

    if (trimmedPhone) {
      const digits = trimmedPhone.replace(/\D/g, '');
      if (digits.length < 7 || digits.length > 15) {
        errs.phone = 'Please enter a valid mobile number (7 to 15 digits).';
      }
    }

    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setFormError('');

    if (!validateForm()) return;

    const validBusinessServiceIds = new Set(
      availableServices.map((s) => s.mongoId).filter(Boolean)
    );
    const scopedServiceIds = formData.assignedServiceIds.filter((id) =>
      validBusinessServiceIds.has(id)
    );

    setSubmitting(true);
    try {
      if (editingStaff) {
        const res = await updateAdminStaffApi(editingStaff.id, {
          name: formData.name.trim(),
          phone: formData.phone.trim(),
          assignedServiceIds: scopedServiceIds,
          ...(isGlobalAdmin && formData.password.trim()
            ? { password: formData.password }
            : {}),
        });
        if (res?.staff) {
          setStaffList((prev) =>
            prev.map((item) => (item.id === res.staff.id ? res.staff : item))
          );
        }
        if (onStaffChanged) onStaffChanged();
        setModalOpen(false);
        addToast({
          title: 'Staff Updated',
          message: `${res?.staff?.name || formData.name.trim()} updated successfully.`,
          type: 'success',
        });
      } else {
        const res = await createAdminStaffApi({
          ...(isGlobalAdmin ? { businessId: formData.businessId } : {}),
          name: formData.name.trim(),
          email: formData.email.trim().toLowerCase(),
          phone: formData.phone.trim(),
          password: formData.password,
          assignedServiceIds: scopedServiceIds,
        });
        if (res?.staff) {
          setStaffList((prev) => [res.staff, ...prev]);
        }
        if (onStaffChanged) onStaffChanged();
        setModalOpen(false);
        addToast({
          title: 'Staff Created',
          message: `${res?.staff?.name || formData.name.trim()} can now sign in to the Staff Portal.`,
          type: 'success',
        });
      }
    } catch (err) {
      setFormError(err.message || 'Failed to save staff member.');
      if (err.field) {
        setFieldErrors((prev) => ({ ...prev, [err.field]: err.message }));
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (staffMember) => {
    if (togglingStaffId) return;
    const nextIsActive = !staffMember.isActive;
    setTogglingStaffId(staffMember.id);
    try {
      const res = await updateAdminStaffStatusApi(staffMember.id, nextIsActive);
      if (res?.staff) {
        setStaffList((prev) =>
          prev.map((item) => (item.id === res.staff.id ? res.staff : item))
        );
      }
      addToast({
        title: nextIsActive ? 'Staff Activated' : 'Staff Deactivated',
        message: `${staffMember.name} is now ${nextIsActive ? 'active' : 'inactive'}.`,
        type: nextIsActive ? 'success' : 'info',
      });
    } catch (err) {
      addToast({
        title: 'Status Update Failed',
        message: err.message || 'Unable to update staff status.',
        type: 'error',
      });
    } finally {
      setTogglingStaffId('');
    }
  };

  const filteredStaff = staffList.filter((st) => {
    const matchesStatus =
      statusFilter === 'all' ||
      (statusFilter === 'active' && st.isActive) ||
      (statusFilter === 'inactive' && !st.isActive);

    const q = searchQuery.trim().toLowerCase();
    if (!q) return matchesStatus;

    const serviceNames = (st.assignedServices || []).map((s) => s.name.toLowerCase()).join(' ');
    const matchesSearch =
      (st.name || '').toLowerCase().includes(q) ||
      (st.email || '').toLowerCase().includes(q) ||
      (st.phone || '').toLowerCase().includes(q) ||
      serviceNames.includes(q);

    return matchesStatus && matchesSearch;
  });

  const activeCount = staffList.filter((s) => s.isActive).length;
  const inactiveCount = staffList.length - activeCount;

  return (
    <div className="space-y-6">
      {/* Header & Primary Action */}
      <div className="bg-white rounded-2xl p-6 sm:p-8 border border-slate-200/90 shadow-soft space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-100">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-xl font-display font-bold text-[#14213D]">
                Staff Management
              </h3>
              <span className="px-2.5 py-0.5 rounded-full bg-[#EAF2FF] text-[#2563EB] text-[11px] font-bold">
                {staffList.length} Total
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Create counter staff accounts and assign one or more services for{' '}
              <span className="font-semibold text-[#14213D]">
                {isGlobalAdmin ? 'any approved business' : business?.name || 'your business'}
              </span>
              .
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
            {isGlobalAdmin && allBusinesses.length > 0 && (
              <select
                aria-label="Filter staff by business"
                value={businessFilter}
                onChange={(e) => setBusinessFilter(e.target.value)}
                className="h-10 px-3 rounded-xl border border-slate-200 bg-[#F7F9FC] text-xs font-semibold text-[#14213D] outline-none focus:border-[#2563EB]"
              >
                <option value="all">All Businesses</option>
                {allBusinesses.map((b) => (
                  <option key={b.mongoId} value={b.mongoId}>
                    {b.name}
                  </option>
                ))}
              </select>
            )}
            <button
              type="button"
              onClick={() => {
                loadStaff();
                if (!isGlobalAdmin) loadBusinessServices();
              }}
              disabled={loadingStaff}
              className="h-10 px-3.5 rounded-xl border border-slate-200 bg-white hover:bg-[#F7F9FC] text-[#14213D] text-xs font-semibold transition-colors flex items-center gap-1.5 disabled:opacity-60"
              title="Refresh staff list"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingStaff ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>

            <button
              type="button"
              onClick={openAddModal}
              className="h-10 px-4 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold shadow-sm transition-colors flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>Add Staff Member</span>
            </button>
          </div>
        </div>

        {/* Summary Counters */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="p-4 rounded-xl bg-[#F7F9FC] border border-slate-200/80 flex items-center justify-between">
            <div>
              <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
                Total Staff
              </span>
              <span className="text-2xl font-display font-bold text-[#14213D] mt-0.5 block">
                {staffList.length}
              </span>
            </div>
            <div className="w-10 h-10 rounded-xl bg-[#EAF2FF] text-[#2563EB] flex items-center justify-center">
              <Users className="w-5 h-5" />
            </div>
          </div>

          <div className="p-4 rounded-xl bg-[#F7F9FC] border border-slate-200/80 flex items-center justify-between">
            <div>
              <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
                Active Accounts
              </span>
              <span className="text-2xl font-display font-bold text-[#2563EB] mt-0.5 block">
                {activeCount}
              </span>
            </div>
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
              <CheckCircle2 className="w-5 h-5" />
            </div>
          </div>

          <div className="p-4 rounded-xl bg-[#F7F9FC] border border-slate-200/80 flex items-center justify-between">
            <div>
              <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
                Inactive Accounts
              </span>
              <span className="text-2xl font-display font-bold text-slate-600 mt-0.5 block">
                {inactiveCount}
              </span>
            </div>
            <div className="w-10 h-10 rounded-xl bg-slate-200/70 text-slate-600 flex items-center justify-center">
              <Power className="w-5 h-5" />
            </div>
          </div>
        </div>

        {/* Search & Status Filters */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="relative flex-1 sm:max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search staff by name, email, phone, or service..."
              className="w-full h-11 pl-10 pr-4 bg-[#F7F9FC] border border-slate-200 rounded-xl text-xs font-medium text-[#14213D] outline-none focus:bg-white focus:border-[#2563EB] transition-colors"
            />
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            {[
              { id: 'all', label: 'All' },
              { id: 'active', label: 'Active' },
              { id: 'inactive', label: 'Inactive' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`h-9 px-3.5 rounded-xl text-xs font-semibold transition-colors ${
                  statusFilter === tab.id
                    ? 'bg-[#14213D] text-white'
                    : 'bg-[#F7F9FC] text-slate-600 hover:text-[#14213D] border border-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Loading State */}
        {loadingStaff && (
          <div className="py-12 flex flex-col items-center justify-center text-center gap-3 bg-[#F7F9FC] rounded-2xl border border-slate-200/80">
            <span className="w-7 h-7 border-2 border-[#2563EB] border-t-transparent rounded-full animate-spin" />
            <p className="text-xs font-semibold text-[#14213D]">Loading staff members...</p>
          </div>
        )}

        {/* Error State */}
        {!loadingStaff && staffError && (
          <div className="p-5 rounded-2xl bg-rose-50 border border-rose-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-rose-600 flex-shrink-0 mt-0.5" />
              <div>
                <h4 className="text-sm font-bold text-rose-900">Unable to load staff</h4>
                <p className="text-xs text-rose-700 mt-0.5">{staffError}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={loadStaff}
              className="h-9 px-4 rounded-xl bg-white border border-rose-200 text-xs font-semibold text-rose-700 hover:bg-rose-100 self-start sm:self-auto"
            >
              Retry
            </button>
          </div>
        )}

        {/* Empty State */}
        {!loadingStaff && !staffError && staffList.length === 0 && (
          <div className="py-12 px-6 rounded-2xl bg-[#F7F9FC] border border-dashed border-slate-300 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-[#EAF2FF] text-[#2563EB] flex items-center justify-center mx-auto">
              <Users className="w-6 h-6" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-[#14213D]">No staff members yet</h4>
              <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                Add your first staff account and assign services so your team can log in and manage
                live customer queues.
              </p>
            </div>
            <button
              type="button"
              onClick={openAddModal}
              className="h-10 px-4 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-sm"
            >
              <Plus className="w-4 h-4" />
              <span>Add Staff Member</span>
            </button>
          </div>
        )}

        {/* Filtered Empty State */}
        {!loadingStaff && !staffError && staffList.length > 0 && filteredStaff.length === 0 && (
          <div className="py-10 px-6 rounded-2xl bg-[#F7F9FC] border border-slate-200 text-center space-y-2">
            <p className="text-sm font-bold text-[#14213D]">No matching staff found</p>
            <p className="text-xs text-slate-500">
              Try adjusting your search query or status filter.
            </p>
          </div>
        )}

        {/* Staff List */}
        {!loadingStaff && !staffError && filteredStaff.length > 0 && (
          <div className="space-y-3">
            {filteredStaff.map((st) => {
              const initials = (st.name || 'S')
                .split(' ')
                .filter(Boolean)
                .slice(0, 2)
                .map((n) => n[0]?.toUpperCase())
                .join('');
              const isToggling = togglingStaffId === st.id;

              return (
                <div
                  key={st.id}
                  className="p-5 rounded-2xl bg-[#F7F9FC] border border-slate-200/90 hover:border-[#2563EB]/35 transition-colors flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div className="w-11 h-11 rounded-xl bg-[#EAF2FF] text-[#14213D] border border-[#2563EB]/15 flex items-center justify-center font-bold text-xs flex-shrink-0">
                      {initials || 'ST'}
                    </div>

                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="text-sm font-bold text-[#14213D] truncate">{st.name}</h4>
                        {st.staffCode && (
                          <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200 font-mono text-[10px] font-bold text-[#14213D]">
                            {st.staffCode}
                          </span>
                        )}
                        {isGlobalAdmin && st.businessName && (
                          <span className="px-2.5 py-0.5 rounded-full bg-[#EAF2FF] text-[#2563EB] text-[10px] font-bold">
                            {st.businessName}
                          </span>
                        )}
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                            st.isActive
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-slate-200 text-slate-700'
                          }`}
                        >
                          {st.isActive ? 'Active' : 'Inactive'}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                        <span className="inline-flex items-center gap-1.5 min-w-0">
                          <Mail className="w-3.5 h-3.5 text-[#2563EB] flex-shrink-0" />
                          <span className="truncate">{st.email}</span>
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <Phone className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                          <span>{st.phone || 'No phone provided'}</span>
                        </span>
                      </div>

                      {/* Assigned Services Pills */}
                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        <span className="text-[11px] font-semibold text-slate-500 mr-1 inline-flex items-center gap-1">
                          <Layers className="w-3 h-3 text-[#2563EB]" />
                          Services:
                        </span>
                        {Array.isArray(st.assignedServices) && st.assignedServices.length > 0 ? (
                          st.assignedServices.map((srv) => (
                            <span
                              key={srv.id}
                              className="px-2.5 py-0.5 rounded-lg bg-[#EAF2FF] text-[#2563EB] border border-[#2563EB]/20 text-[11px] font-semibold"
                            >
                              {srv.name}
                            </span>
                          ))
                        ) : (
                          <span className="text-[11px] text-slate-400 italic">
                            No services assigned
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Row Actions */}
                  <div className="flex items-center gap-2.5 flex-shrink-0 self-start lg:self-center">
                    <button
                      type="button"
                      onClick={() => openEditModal(st)}
                      className="h-9 px-3.5 rounded-xl bg-white border border-slate-200 hover:border-[#2563EB]/40 hover:bg-[#EAF2FF]/40 text-xs font-semibold text-[#14213D] transition-colors inline-flex items-center gap-1.5"
                    >
                      <Pencil className="w-3.5 h-3.5 text-[#2563EB]" />
                      <span>Edit</span>
                    </button>

                    <button
                      type="button"
                      disabled={isToggling}
                      onClick={() => handleToggleStatus(st)}
                      className={`h-9 px-3.5 rounded-xl text-xs font-semibold border transition-colors inline-flex items-center gap-1.5 disabled:opacity-60 ${
                        st.isActive
                          ? 'bg-rose-50 hover:bg-rose-100 text-rose-700 border-rose-200'
                          : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-200'
                      }`}
                    >
                      <Power className="w-3.5 h-3.5" />
                      <span>
                        {isToggling ? 'Updating...' : st.isActive ? 'Deactivate' : 'Activate'}
                      </span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Add / Edit Staff Center Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={closeModal}
        title={editingStaff ? 'Edit Staff Member' : 'Add Staff Member'}
        subtitle={
          editingStaff
            ? `Update details and service assignments for ${editingStaff.name}${
                editingStaff.businessName ? ` (${editingStaff.businessName})` : ''
              }`
            : `Create a staff login${isGlobalAdmin ? ' for any approved business' : ` for ${business?.name || 'your business'}`}`
        }
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          {isGlobalAdmin && (
            <div>
              <label className="ql-label">Assigned Business {!editingStaff && '*'}</label>
              {editingStaff ? (
                <input
                  type="text"
                  disabled
                  value={editingStaff.businessName || 'Linked Business'}
                  className="ql-input bg-slate-100 text-slate-600 cursor-not-allowed"
                />
              ) : (
                <select
                  value={formData.businessId}
                  onChange={async (e) => {
                    const nextBiz = e.target.value;
                    setFormData((prev) => ({ ...prev, businessId: nextBiz, assignedServiceIds: [] }));
                    await loadBusinessServices(nextBiz);
                  }}
                  className={`ql-input cursor-pointer ${fieldErrors.businessId ? 'border-rose-400 bg-rose-50/40' : ''}`}
                >
                  <option value="">-- Select Approved Business --</option>
                  {allBusinesses.map((b) => (
                    <option key={b.mongoId} value={b.mongoId}>
                      {b.name} ({b.businessCode})
                    </option>
                  ))}
                </select>
              )}
              {fieldErrors.businessId && (
                <p className="text-xs text-rose-600 font-medium mt-1 flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5" /> {fieldErrors.businessId}
                </p>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="ql-label">Full Name *</label>
              <input
                type="text"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="e.g. Priya Sharma"
                className={`ql-input ${fieldErrors.name ? 'border-rose-400 bg-rose-50/40' : ''}`}
              />
              {fieldErrors.name && (
                <p className="text-xs text-rose-600 font-medium mt-1 flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5" /> {fieldErrors.name}
                </p>
              )}
            </div>

            <div>
              <label className="ql-label">Phone Number</label>
              <input
                type="tel"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                placeholder="+91 98765 43210"
                className={`ql-input ${fieldErrors.phone ? 'border-rose-400 bg-rose-50/40' : ''}`}
              />
              {fieldErrors.phone && (
                <p className="text-xs text-rose-600 font-medium mt-1 flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5" /> {fieldErrors.phone}
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="ql-label">
                Staff Email {!editingStaff && '*'}
              </label>
              <div className="relative">
                <input
                  type="email"
                  value={formData.email}
                  disabled={Boolean(editingStaff)}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  placeholder="staff@yourbusiness.com"
                  className={`ql-input ${
                    editingStaff ? 'bg-slate-100 text-slate-500 cursor-not-allowed' : ''
                  } ${fieldErrors.email ? 'border-rose-400 bg-rose-50/40' : ''}`}
                />
              </div>
              {editingStaff && (
                <p className="text-[11px] text-slate-400 mt-1">
                  Login email cannot be changed after creation.
                </p>
              )}
              {fieldErrors.email && (
                <p className="text-xs text-rose-600 font-medium mt-1 flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5" /> {fieldErrors.email}
                </p>
              )}
            </div>

            {(!editingStaff || isGlobalAdmin) && (
              <div>
                <label className="ql-label">
                  {editingStaff ? 'Reset Temporary Password (Optional)' : 'Temporary Password *'}
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={formData.password}
                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                    placeholder={editingStaff ? 'Leave blank to keep current password' : 'Min. 6 characters'}
                    className={`ql-input pl-10 pr-10 ${
                      fieldErrors.password ? 'border-rose-400 bg-rose-50/40' : ''
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-3 text-slate-400 hover:text-slate-600"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {fieldErrors.password && (
                  <p className="text-xs text-rose-600 font-medium mt-1 flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5" /> {fieldErrors.password}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Multi-Service Assignment Checkboxes */}
          <div className="space-y-2 pt-1">
            <div className="flex items-center justify-between gap-2">
              <label className="ql-label mb-0">
                Assign Services ({formData.assignedServiceIds.length} selected)
              </label>
              {availableServices.length > 0 && (
                <div className="flex items-center gap-2 text-[11px] font-semibold">
                  <button
                    type="button"
                    onClick={selectAllServices}
                    className="text-[#2563EB] hover:underline"
                  >
                    Select All
                  </button>
                  <span className="text-slate-300">|</span>
                  <button
                    type="button"
                    onClick={clearSelectedServices}
                    className="text-slate-500 hover:text-[#14213D]"
                  >
                    Clear
                  </button>
                </div>
              )}
            </div>

            {loadingServices ? (
              <div className="p-4 rounded-xl bg-[#F7F9FC] border border-slate-200 text-xs text-slate-500 flex items-center gap-2">
                <span className="w-4 h-4 border-2 border-[#2563EB] border-t-transparent rounded-full animate-spin" />
                <span>Loading business services...</span>
              </div>
            ) : servicesError ? (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">
                {servicesError}
              </div>
            ) : availableServices.length === 0 ? (
              <div className="p-4 rounded-xl bg-[#F7F9FC] border border-slate-200 text-xs text-slate-500">
                No active services found for your business.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-56 overflow-y-auto pr-1">
                {availableServices.map((srv) => {
                  const srvMongoId = srv.mongoId;
                  if (!srvMongoId) return null;
                  const checked = formData.assignedServiceIds.includes(srvMongoId);

                  return (
                    <label
                      key={srvMongoId}
                      className={`p-3 rounded-xl border cursor-pointer transition-all flex items-start gap-2.5 select-none ${
                        checked
                          ? 'bg-[#EAF2FF]/70 border-[#2563EB] ring-1 ring-[#2563EB]/30'
                          : 'bg-[#F7F9FC] border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleServiceSelection(srvMongoId)}
                        className="sr-only"
                      />
                      <span
                        className={`w-4 h-4 rounded-md mt-0.5 flex items-center justify-center border flex-shrink-0 transition-colors ${
                          checked
                            ? 'bg-[#2563EB] border-[#2563EB] text-white'
                            : 'bg-white border-slate-300'
                        }`}
                      >
                        {checked && <Check className="w-3 h-3 stroke-[3]" />}
                      </span>
                      <div className="min-w-0">
                        <span className="text-xs font-bold text-[#14213D] block leading-snug">
                          {srv.name}
                        </span>
                        <span className="text-[11px] text-slate-500 block mt-0.5">
                          {srv.duration || `${srv.durationMinutes} min`} •{' '}
                          {srv.assignedCounterName || 'Counter'}
                        </span>
                      </div>
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
            <button
              type="button"
              disabled={submitting}
              onClick={closeModal}
              className="ql-btn-secondary h-10"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="ql-btn-primary h-10 disabled:opacity-60 flex items-center gap-2"
            >
              {submitting && (
                <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
              )}
              <span>
                {submitting
                  ? editingStaff
                    ? 'Saving...'
                    : 'Creating...'
                  : editingStaff
                    ? 'Save Changes'
                    : 'Create Staff Account'}
              </span>
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
