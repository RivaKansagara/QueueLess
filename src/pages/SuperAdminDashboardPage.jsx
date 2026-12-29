import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  LayoutDashboard,
  Building2,
  Users,
  Ticket,
  Clock,
  BarChart3,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Settings,
  ShieldCheck,
  Search,
  Filter,
  Check,
  X,
  LogOut,
  ExternalLink,
} from 'lucide-react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { useQueue } from '../context/QueueContext';
import { RECHARTS_HOURLY_VOLUME, RECHARTS_CATEGORY_SHARES } from '../data/mockData';

export const SuperAdminDashboardPage = () => {
  const {
    currentUser,
    businesses,
    approvalRequests,
    approveBusinessRequest,
    rejectBusinessRequest,
    tokens,
    platformMetrics,
    logout,
  } = useQueue();

  const [activeTab, setActiveTab] = useState('overview'); // 'overview', 'businesses', 'approvals', 'customers', 'analytics', 'settings'
  const [searchTerm, setSearchTerm] = useState('');

  const menuItems = [
    { id: 'overview', label: 'Platform Overview', icon: LayoutDashboard },
    { id: 'approvals', label: `Pending Approvals (${approvalRequests.length})`, icon: AlertTriangle, highlight: approvalRequests.length > 0 },
    { id: 'businesses', label: `All Businesses (${businesses.length})`, icon: Building2 },
    { id: 'analytics', label: 'Platform Analytics', icon: BarChart3 },
    { id: 'settings', label: 'Global Platform Settings', icon: Settings },
  ];

  return (
    <div className="min-h-screen bg-[#F5F9FF] flex">
      {/* Super Admin Sidebar (Deep Navy #34476A with Purple Accents) */}
      <aside className="w-64 bg-[#34476A] text-white flex flex-col justify-between p-5 min-h-screen flex-shrink-0 shadow-xl relative z-30">
        <div className="space-y-6">
          <div className="px-2 pt-2">
            <img
              src="/assets/queueless-logo-white.png"
              alt="QueueLess"
              className="h-8 w-auto object-contain flex-shrink-0"
            />
            <span className="text-[10px] font-black block text-[#FFE4D6] uppercase tracking-wider mt-1">
              Super Admin Console
            </span>
          </div>

          <nav className="space-y-1">
            {menuItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center justify-between px-3.5 py-3 rounded-2xl text-xs font-bold transition-all ${
                    isActive
                      ? 'bg-[#8065B5] text-white shadow-soft'
                      : 'text-slate-300 hover:text-white hover:bg-white/10'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Icon className="w-4 h-4 text-[#DCEEFF]" />
                    <span>{item.label}</span>
                  </div>
                  {item.highlight && (
                    <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping" />
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Profile */}
        <div className="pt-4 border-t border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <img
              src={currentUser?.avatar}
              alt="Admin"
              className="w-8 h-8 rounded-full object-cover ring-2 ring-[#8065B5]"
            />
            <div className="truncate text-xs">
              <p className="font-bold text-white truncate">{currentUser?.name}</p>
              <p className="text-[10px] text-slate-300">Root Administrator</p>
            </div>
          </div>
          <button
            onClick={logout}
            className="p-1.5 rounded-lg text-rose-300 hover:bg-white/10"
            title="Sign out"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col min-w-0 overflow-y-auto">
        <header className="h-20 bg-white border-b border-ql-border px-8 flex items-center justify-between sticky top-0 z-20 shadow-sm">
          <div className="flex items-center gap-3">
            <h2 className="text-lg font-display font-black text-[#34476A]">
              {menuItems.find((m) => m.id === activeTab)?.label}
            </h2>
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#E9E1F8] text-[#8065B5]">
              Master Multi-Tenant Controller
            </span>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-xs font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full">
              458 Tenants Operational • 99.98% Uptime
            </span>
          </div>
        </header>

        <div className="p-8 space-y-8 max-w-7xl w-full mx-auto">
          {/* TAB 1: OVERVIEW */}
          {activeTab === 'overview' && (
            <div className="space-y-8">
              {/* 6 Platform Metrics */}
              <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
                <div className="p-5 rounded-3xl bg-white border border-ql-border shadow-soft">
                  <span className="text-[10px] uppercase font-bold text-ql-muted block">Total Businesses</span>
                  <span className="text-2xl font-black text-[#34476A] block mt-1">{businesses.length}</span>
                </div>

                <div className="p-5 rounded-3xl bg-white border border-ql-border shadow-soft">
                  <span className="text-[10px] uppercase font-bold text-ql-muted block">Active Tenants</span>
                  <span className="text-2xl font-black text-emerald-700 block mt-1">{businesses.length}</span>
                </div>

                <div className="p-5 rounded-3xl bg-white border border-ql-border shadow-soft">
                  <span className="text-[10px] uppercase font-bold text-ql-muted block">Total Customers</span>
                  <span className="text-2xl font-black text-[#8065B5] block mt-1">1.2M+</span>
                </div>

                <div className="p-5 rounded-3xl bg-white border border-ql-border shadow-soft">
                  <span className="text-[10px] uppercase font-bold text-ql-muted block">Total Tokens</span>
                  <span className="text-2xl font-black text-[#668EC7] block mt-1">3.8M+</span>
                </div>

                <div className="p-5 rounded-3xl bg-white border border-ql-border shadow-soft">
                  <span className="text-[10px] uppercase font-bold text-ql-muted block">Active Queues</span>
                  <span className="text-2xl font-black text-[#34476A] block mt-1">312</span>
                </div>

                <div className="p-5 rounded-3xl bg-white border border-amber-200 shadow-soft bg-amber-50/40">
                  <span className="text-[10px] uppercase font-bold text-amber-800 block">Pending Requests</span>
                  <span className="text-2xl font-black text-amber-900 block mt-1">{approvalRequests.length}</span>
                </div>
              </div>

              {/* Chart Grid */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                <div className="lg:col-span-8 bg-white rounded-3xl p-6 sm:p-8 border border-ql-border shadow-soft space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-base font-bold text-[#34476A]">Platform Hourly Token Inflow</h3>
                      <p className="text-xs text-ql-muted">Aggregate volume across all city services</p>
                    </div>
                  </div>

                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={RECHARTS_HOURLY_VOLUME}>
                        <XAxis dataKey="hour" tick={{ fontSize: 10, fill: '#64748B' }} />
                        <YAxis tick={{ fontSize: 10, fill: '#64748B' }} />
                        <Tooltip />
                        <Area type="monotone" dataKey="tokens" stroke="#8065B5" fill="#E9E1F8" />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="lg:col-span-4 bg-white rounded-3xl p-6 sm:p-8 border border-ql-border shadow-soft flex flex-col justify-between">
                  <div>
                    <h3 className="text-base font-bold text-[#34476A]">Tenant Distribution</h3>
                    <p className="text-xs text-ql-muted mb-4">Volume by industry category</p>
                  </div>

                  <div className="h-48 w-full flex items-center justify-center">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={RECHARTS_CATEGORY_SHARES}
                          innerRadius={45}
                          outerRadius={70}
                          paddingAngle={3}
                          dataKey="value"
                        >
                          {RECHARTS_CATEGORY_SHARES.map((e, i) => (
                            <Cell key={`cell-${i}`} fill={e.fill} />
                          ))}
                        </Pie>
                        <Tooltip />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>

                  <div className="space-y-1 text-[11px] text-[#64748B] pt-2 border-t border-gray-100">
                    {RECHARTS_CATEGORY_SHARES.map((cat) => (
                      <div key={cat.name} className="flex items-center justify-between">
                        <span>{cat.name}</span>
                        <strong className="text-[#34476A]">{cat.value}%</strong>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: PENDING APPROVALS */}
          {activeTab === 'approvals' && (
            <div className="bg-white rounded-3xl p-8 border border-ql-border shadow-soft space-y-6">
              <div className="flex items-center justify-between pb-4 border-b border-gray-100">
                <div>
                  <h3 className="text-xl font-bold text-[#34476A]">Business Registration Requests</h3>
                  <p className="text-xs text-ql-muted">Verify and approve new venue applications to onboard them</p>
                </div>
                <span className="text-xs font-bold text-amber-900 bg-amber-100 px-3 py-1 rounded-full">
                  {approvalRequests.length} Pending Actions
                </span>
              </div>

              {approvalRequests.length === 0 ? (
                <div className="p-12 text-center text-xs text-ql-muted">
                  <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto mb-2" />
                  <p className="font-bold text-[#34476A]">All Requests Cleared!</p>
                  <p>There are no pending business applications awaiting review.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {approvalRequests.map((req) => (
                    <div
                      key={req.id}
                      className="p-5 rounded-2xl bg-[#F5F9FF] border border-ql-border flex flex-col md:flex-row md:items-center justify-between gap-4"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="text-base font-bold text-[#34476A]">{req.businessName}</h4>
                          <span className="text-[10px] bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full font-bold">
                            PENDING REVIEW
                          </span>
                        </div>
                        <p className="text-xs text-ql-muted mt-1">
                          Applicant: <strong>{req.ownerName}</strong> ({req.email} • {req.phone})
                        </p>
                        <p className="text-xs text-ql-muted">
                          Address: {req.address} • Requested Counters: {req.requestedCounters}
                        </p>
                        <span className="text-[10px] text-gray-400 mt-1 block">Submitted: {req.dateSubmitted}</span>
                      </div>

                      <div className="flex items-center gap-2 flex-shrink-0">
                        <button
                          onClick={() => approveBusinessRequest(req.id)}
                          className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm transition-colors flex items-center gap-1.5"
                        >
                          <Check className="w-4 h-4" />
                          <span>Approve & Onboard</span>
                        </button>

                        <button
                          onClick={() => rejectBusinessRequest(req.id)}
                          className="px-4 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold border border-rose-200 transition-colors flex items-center gap-1.5"
                        >
                          <X className="w-4 h-4" />
                          <span>Decline</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: BUSINESSES LIST */}
          {activeTab === 'businesses' && (
            <div className="bg-white rounded-3xl p-8 border border-ql-border shadow-soft space-y-6">
              <div className="flex items-center justify-between pb-4 border-b border-gray-100">
                <div>
                  <h3 className="text-xl font-bold text-[#34476A]">Registered Venues Ledger</h3>
                  <p className="text-xs text-ql-muted">Master registry of verified multi-business organizations</p>
                </div>
              </div>

              <div className="space-y-3">
                {businesses.map((biz) => (
                  <div
                    key={biz.id}
                    className="p-4 rounded-2xl bg-[#F5F9FF] border border-ql-border flex items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-3">
                      <img
                        src={biz.image}
                        alt={biz.name}
                        className="w-12 h-12 rounded-xl object-cover ring-1 ring-ql-border"
                      />
                      <div>
                        <h4 className="text-sm font-bold text-[#34476A]">{biz.name}</h4>
                        <p className="text-xs text-ql-muted">{biz.categoryLabel} • Owner: {biz.ownerName}</p>
                        <span className="text-[10px] text-[#8065B5] font-semibold">{biz.counters.length} Active Counters</span>
                      </div>
                    </div>

                    <span className="text-[10px] font-bold text-emerald-800 bg-emerald-100 px-3 py-1 rounded-full">
                      ACTIVE TENANT
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 4: ANALYTICS */}
          {activeTab === 'analytics' && (
            <div className="bg-white rounded-3xl p-8 border border-ql-border shadow-soft space-y-6">
              <h3 className="text-xl font-bold text-[#34476A]">Platform-Wide Growth & Utilization</h3>
              <p className="text-xs text-ql-muted">City-wide virtualization efficiency indicators</p>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={RECHARTS_HOURLY_VOLUME}>
                    <XAxis dataKey="hour" />
                    <YAxis />
                    <Tooltip />
                    <Area type="monotone" dataKey="tokens" stroke="#668EC7" fill="#DCEEFF" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {/* TAB 5: SETTINGS */}
          {activeTab === 'settings' && (
            <div className="bg-white rounded-3xl p-8 border border-ql-border shadow-soft space-y-6">
              <h3 className="text-xl font-bold text-[#34476A]">Global Platform Configuration</h3>
              <div className="space-y-4 text-xs">
                <div className="p-4 rounded-2xl bg-[#F5F9FF] border border-ql-border flex items-center justify-between">
                  <div>
                    <h4 className="font-bold text-[#34476A]">Automated SMS Gateway</h4>
                    <p className="text-ql-muted">Dispatch high-priority cellular notifications when users are 2nd in line</p>
                  </div>
                  <span className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[10px]">
                    ENABLED
                  </span>
                </div>

                <div className="p-4 rounded-2xl bg-[#F5F9FF] border border-ql-border flex items-center justify-between">
                  <div>
                    <h4 className="font-bold text-[#34476A]">Tenant Self-Registration</h4>
                    <p className="text-ql-muted">Allow prospective clinics and businesses to submit onboarding requests</p>
                  </div>
                  <span className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[10px]">
                    ENABLED
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
};
