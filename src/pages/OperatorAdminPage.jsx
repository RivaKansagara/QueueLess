import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  ShieldCheck,
  PhoneCall,
  CheckCircle2,
  AlertOctagon,
  Users,
  Clock,
  TrendingUp,
  RotateCw,
  Search,
  Filter,
  BarChart3,
  Volume2,
  Sparkles,
  ArrowRight,
  UserCheck,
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
  Legend,
} from 'recharts';
import { useQueue } from '../context/QueueContext';
import {
  RECHARTS_VOLUME_DATA,
  RECHARTS_CATEGORY_DISTRIBUTION,
} from '../data/demoQueuesData';

export const OperatorAdminPage = () => {
  const {
    operatorQueue,
    counterCurrentServing,
    operatorCallNext,
    operatorMarkCompleted,
    operatorMarkNoShow,
    currentUser,
    switchUserRole,
    soundEnabled,
    toggleSound,
    addToast,
  } = useQueue();

  const [counterStatus, setCounterStatus] = useState('active'); // 'active', 'break', 'closed'
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedFilter, setSelectedFilter] = useState('all');

  const filteredQueue = operatorQueue.filter((item) => {
    const matchSearch =
      item.tokenId.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.customerName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.service.toLowerCase().includes(searchTerm.toLowerCase());
    const matchFilter =
      selectedFilter === 'all' || item.status === selectedFilter;
    return matchSearch && matchFilter;
  });

  return (
    <div className="min-h-screen bg-[#F7F9FC] py-10 md:py-14">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        {/* Top Header & Role Switcher */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-gray-200">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-pastel-lavender text-[#14213D] text-xs font-bold uppercase tracking-wider border border-[#2563EB]/25">
                <ShieldCheck className="w-3.5 h-3.5 text-[#2563EB]" />
                Staff & Operator Console
              </span>
              <span className="text-xs text-[#718096]">
                Apex Multi-Specialty Clinic • Counter 1
              </span>
            </div>
            <h1 className="text-3xl font-display font-extrabold text-[#14213D] tracking-tight">
              Queue Command Center
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={toggleSound}
              className="px-3.5 py-2 rounded-xl bg-white border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-50 flex items-center gap-1.5 shadow-sm"
            >
              <Volume2 className={`w-3.5 h-3.5 ${soundEnabled ? 'text-emerald-600' : 'text-gray-400'}`} />
              <span>{soundEnabled ? 'Chime Active' : 'Chime Off'}</span>
            </button>

            {/* Role switch toggle */}
            <div className="flex items-center gap-1 bg-white p-1 rounded-xl border border-gray-200 shadow-sm text-xs">
              <span className="px-2 text-gray-400 font-semibold text-[11px]">View as:</span>
              <button
                onClick={() => switchUserRole('operator')}
                className={`px-3 py-1.5 rounded-lg font-bold transition-all ${
                  currentUser.role === 'operator'
                    ? 'bg-[#14213D] text-white shadow-sm'
                    : 'text-gray-600 hover:text-black'
                }`}
              >
                Desk Staff
              </button>
              <button
                onClick={() => switchUserRole('admin')}
                className={`px-3 py-1.5 rounded-lg font-bold transition-all ${
                  currentUser.role === 'admin'
                    ? 'bg-[#14213D] text-white shadow-sm'
                    : 'text-gray-600 hover:text-black'
                }`}
              >
                Lead Admin
              </button>
            </div>
          </div>
        </div>

        {/* Counter Action Hero Card */}
        <div className="bg-gradient-to-r from-pastel-mint/60 via-white to-pastel-lavender/60 rounded-3xl p-6 sm:p-8 border border-emerald-200/80 shadow-soft-md">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            {/* Left: Current desk status */}
            <div className="lg:col-span-7 space-y-4">
              <div className="flex items-center gap-3">
                <span className="w-3 h-3 rounded-full bg-emerald-500 animate-ping"></span>
                <span className="text-xs font-bold uppercase tracking-wider text-[#14213D]">
                  Counter 1 Live Station
                </span>
                <div className="flex gap-1.5 ml-auto">
                  <button
                    onClick={() => setCounterStatus('active')}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold ${
                      counterStatus === 'active'
                        ? 'bg-emerald-600 text-white'
                        : 'bg-white text-gray-600 border'
                    }`}
                  >
                    Open
                  </button>
                  <button
                    onClick={() => setCounterStatus('break')}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold ${
                      counterStatus === 'break'
                        ? 'bg-amber-600 text-white'
                        : 'bg-white text-gray-600 border'
                    }`}
                  >
                    Break
                  </button>
                </div>
              </div>

              <div className="flex items-baseline gap-4">
                <div>
                  <span className="text-[11px] font-bold text-[#718096] uppercase block">
                    Now Calling / Serving
                  </span>
                  <span className="font-mono text-4xl sm:text-5xl font-black text-[#14213D]">
                    {counterCurrentServing}
                  </span>
                </div>
                <div className="p-2.5 bg-white rounded-2xl border border-emerald-100 shadow-sm text-xs">
                  <span className="text-[10px] text-[#718096] uppercase font-bold block">
                    Service Desk
                  </span>
                  <span className="font-bold text-[#14213D]">General Physician OPD</span>
                </div>
              </div>

              <p className="text-xs text-[#718096] leading-relaxed">
                Clicking <strong>Call Next Token</strong> will broadcast the audible chime, send instant push/SMS to the visitor, and increment the queue counter across venue monitors.
              </p>
            </div>

            {/* Right: Big Call Next CTA */}
            <div className="lg:col-span-5 flex flex-col gap-3">
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={operatorCallNext}
                disabled={counterStatus !== 'active'}
                className="w-full py-5 px-6 rounded-2xl bg-[#14213D] hover:bg-[#1D4ED8] text-white font-extrabold text-base tracking-wide shadow-soft-lg transition-all flex items-center justify-center gap-3 disabled:opacity-50"
              >
                <PhoneCall className="w-5 h-5 text-[#2563EB]" />
                <span>Call Next Token</span>
              </motion.button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => operatorMarkCompleted(counterCurrentServing)}
                  className="py-2.5 px-3 rounded-xl bg-white hover:bg-emerald-50 text-emerald-800 text-xs font-bold border border-emerald-200 transition-colors flex items-center justify-center gap-1.5 shadow-sm"
                >
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>Mark Done</span>
                </button>

                <button
                  onClick={() => operatorMarkNoShow(counterCurrentServing)}
                  className="py-2.5 px-3 rounded-xl bg-white hover:bg-amber-50 text-amber-800 text-xs font-bold border border-amber-200 transition-colors flex items-center justify-center gap-1.5 shadow-sm"
                >
                  <AlertOctagon className="w-4 h-4 text-amber-600" />
                  <span>Mark No-Show</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Analytics Charts Section (Recharts) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Hourly Volume Area Chart */}
          <div className="lg:col-span-8 bg-white rounded-3xl p-6 sm:p-7 shadow-soft border border-gray-200/80">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h3 className="text-base font-bold text-[#14213D] flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-[#2563EB]" />
                  <span>Hourly Token Throughput & Wait Time</span>
                </h3>
                <p className="text-xs text-[#718096]">
                  Real-time incoming token volume vs average wait duration
                </p>
              </div>
              <span className="text-xs font-bold text-emerald-800 bg-pastel-mint px-2.5 py-1 rounded-full">
                Peak: 11:00 AM (84 tokens)
              </span>
            </div>

            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={RECHARTS_VOLUME_DATA}
                  margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="tokenGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#2563EB" stopOpacity={0.4} />
                      <stop offset="95%" stopColor="#2563EB" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="hour" tick={{ fontSize: 10, fill: '#718096' }} />
                  <YAxis tick={{ fontSize: 10, fill: '#718096' }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      borderRadius: '12px',
                      border: '1px solid #E2E8F0',
                      boxShadow: '0 4px 20px rgba(0,0,0,0.06)',
                      fontSize: '11px',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="tokens"
                    stroke="#14213D"
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill="url(#tokenGradient)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Category Distribution Donut Chart */}
          <div className="lg:col-span-4 bg-white rounded-3xl p-6 sm:p-7 shadow-soft border border-gray-200/80 flex flex-col justify-between">
            <div>
              <h3 className="text-base font-bold text-[#14213D] mb-1">
                Volume by Sector
              </h3>
              <p className="text-xs text-[#718096] mb-4">
                Share of tokens served across city
              </p>
            </div>

            <div className="h-52 w-full flex items-center justify-center">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={RECHARTS_CATEGORY_DISTRIBUTION}
                    innerRadius={50}
                    outerRadius={75}
                    paddingAngle={4}
                    dataKey="value"
                  >
                    {RECHARTS_CATEGORY_DISTRIBUTION.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.fill} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      borderRadius: '12px',
                      fontSize: '11px',
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>

            <div className="grid grid-cols-2 gap-2 text-[10px] text-[#718096] pt-2 border-t border-gray-100">
              {RECHARTS_CATEGORY_DISTRIBUTION.map((cat) => (
                <div key={cat.name} className="flex items-center gap-1.5 truncate">
                  <span
                    className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                    style={{ backgroundColor: cat.fill }}
                  />
                  <span className="truncate">{cat.name}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Live Queue Table */}
        <div className="bg-white rounded-3xl shadow-soft border border-gray-200/80 overflow-hidden">
          <div className="p-6 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-bold text-[#14213D]">
                Active Waiting Queue ({filteredQueue.length})
              </h3>
              <p className="text-xs text-[#718096]">
                Manage visitors, call numbers, and tag priority cases
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Filter by token or name..."
                  className="pl-9 pr-3 py-1.5 bg-gray-50 text-xs rounded-xl border border-gray-200 focus:bg-white outline-none"
                />
              </div>

              <select
                value={selectedFilter}
                onChange={(e) => setSelectedFilter(e.target.value)}
                className="px-3 py-1.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold text-gray-700 outline-none"
              >
                <option value="all">All Statuses</option>
                <option value="serving">Serving</option>
                <option value="waiting">Waiting</option>
                <option value="completed">Completed</option>
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-gray-50/70 border-b border-gray-200 text-[#718096] uppercase text-[10px] tracking-wider font-bold">
                  <th className="py-3 px-6">Token ID</th>
                  <th className="py-3 px-6">Visitor</th>
                  <th className="py-3 px-6">Service</th>
                  <th className="py-3 px-6">Type</th>
                  <th className="py-3 px-6">Booked</th>
                  <th className="py-3 px-6">Status</th>
                  <th className="py-3 px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredQueue.map((item) => (
                  <tr key={item.tokenId} className="hover:bg-gray-50/60 transition-colors">
                    <td className="py-3.5 px-6 font-mono font-bold text-[#14213D]">
                      {item.tokenId}
                    </td>
                    <td className="py-3.5 px-6 font-semibold text-gray-800">
                      {item.customerName}
                    </td>
                    <td className="py-3.5 px-6 text-gray-600">{item.service}</td>
                    <td className="py-3.5 px-6">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          item.type.includes('Priority')
                            ? 'bg-[#EAF2FF] text-[#2563EB]'
                            : 'bg-gray-100 text-gray-700'
                        }`}
                      >
                        {item.type}
                      </span>
                    </td>
                    <td className="py-3.5 px-6 text-gray-500">{item.timeBooked}</td>
                    <td className="py-3.5 px-6">
                      <span
                        className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                          item.status === 'serving'
                            ? 'bg-emerald-100 text-emerald-800 animate-pulse'
                            : item.status === 'next'
                            ? 'bg-amber-100 text-amber-800'
                            : item.status === 'completed'
                            ? 'bg-gray-100 text-gray-600'
                            : item.status === 'no-show'
                            ? 'bg-rose-100 text-rose-800'
                            : 'bg-pastel-mint text-[#14213D]'
                        }`}
                      >
                        {item.status.toUpperCase()}
                      </span>
                    </td>
                    <td className="py-3.5 px-6 text-right">
                      {item.status !== 'completed' && item.status !== 'no-show' && (
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => operatorMarkCompleted(item.tokenId)}
                            className="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-[11px] font-bold transition-colors"
                          >
                            Done
                          </button>
                          <button
                            onClick={() => operatorMarkNoShow(item.tokenId)}
                            className="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-bold transition-colors"
                          >
                            No-Show
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
