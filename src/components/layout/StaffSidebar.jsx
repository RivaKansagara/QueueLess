import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  BriefcaseMedical,
  Users,
  BarChart3,
  Settings,
  LogOut,
  Menu,
  X,
  Bell,
  Wifi,
  WifiOff,
  Building2,
  Volume2,
  VolumeX,
  Activity,
  MonitorCheck,
} from 'lucide-react';
import { useQueue } from '../../context/QueueContext';
import { ConfirmLogoutModal } from '../common/ConfirmLogoutModal';

/**
 * Collapsible Dark Navy vertical sidebar + top header shell for the Staff Portal.
 * Preserves existing QueueLess brand identity, logout flow, sound toggle, and Socket.IO sync state.
 */
export const StaffSidebar = ({
  activeView = 'dashboard',
  onSelectView,
  businessInfo = null,
  selectedService = null,
  assignedServicesCount = 0,
  waitingTotal = 0,
  notifications = [],
  unreadCount = 0,
  onMarkNotificationRead,
  children,
}) => {
  const navigate = useNavigate();
  const {
    currentUser,
    logout,
    socketConnected,
    soundEnabled,
    toggleSound,
  } = useQueue();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const notifRef = useRef(null);

  useEffect(() => {
    const handleEsc = (e) => {
      if (e.key === 'Escape') {
        setMobileOpen(false);
        setNotifOpen(false);
      }
    };
    const handleOutside = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
    };
    window.addEventListener('keydown', handleEsc);
    document.addEventListener('mousedown', handleOutside);
    return () => {
      window.removeEventListener('keydown', handleEsc);
      document.removeEventListener('mousedown', handleOutside);
    };
  }, []);

  const handleConfirmLogout = () => {
    logout();
    navigate('/login');
  };

  const navItems = [
    {
      key: 'dashboard',
      label: 'Dashboard',
      icon: LayoutDashboard,
    },
    {
      key: 'services',
      label: 'Service Overview',
      icon: BriefcaseMedical,
      badge: assignedServicesCount > 0 ? assignedServicesCount : null,
    },
    {
      key: 'queue',
      label: 'Queue Management',
      icon: Users,
      badge: waitingTotal > 0 ? waitingTotal : null,
    },
    {
      key: 'reports',
      label: 'Reports',
      icon: BarChart3,
    },
    {
      key: 'profile',
      label: 'Profile Settings',
      icon: Settings,
    },
  ];

  const handleNavClick = (key) => {
    if (onSelectView) onSelectView(key);
    setMobileOpen(false);
  };

  const staffName = currentUser?.name || 'Staff Member';
  const staffRoleLabel = businessInfo?.categoryLabel
    ? `${businessInfo.categoryLabel} Staff`
    : 'Staff Member';

  const renderSidebarContent = (isMobile = false) => {
    const isCollapsed = !isMobile && collapsed;

    return (
      <div className="flex flex-col h-full justify-between select-none">
        <div>
          {/* Top Brand Header: QueueLess White Logo + Tagline */}
          <div
            className={`px-4 pt-5 pb-4 border-b border-white/10 flex items-center ${
              isCollapsed ? 'justify-center' : 'justify-between'
            }`}
          >
            <Link
              to="/staff/dashboard"
              onClick={() => handleNavClick('dashboard')}
              className="flex items-center gap-2.5 min-w-0"
              title="QueueLess Staff Portal"
            >
              <img
                src={isCollapsed ? '/assets/queueless-icon.png' : '/assets/queueless-logo-white.png'}
                alt="QueueLess"
                className={
                  isCollapsed
                    ? 'h-9 w-9 object-contain flex-shrink-0'
                    : 'h-8 w-auto max-w-[165px] object-contain flex-shrink-0'
                }
              />
            </Link>

            {isMobile && (
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close staff navigation menu"
                className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            )}
          </div>

          {!isCollapsed && (
            <div className="px-4 pt-2 pb-1">
              <p className="text-[11px] font-medium text-blue-200/80 tracking-wide">
                Skip the Wait, Save Time
              </p>
            </div>
          )}

          {/* Staff Profile Card */}
          <div className={`px-3 py-4 border-b border-white/10 ${isCollapsed ? 'flex justify-center' : ''}`}>
            {isCollapsed ? (
              <button
                type="button"
                onClick={() => handleNavClick('profile')}
                title={`${staffName} (${staffRoleLabel})`}
                className="relative"
              >
                <img
                  src={currentUser?.avatar || '/images/avatar-staff.jpg'}
                  alt={staffName}
                  className="w-10 h-10 rounded-full object-cover ring-2 ring-[#2563EB]/60"
                />
                <span
                  className={`absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full ring-2 ring-[#14213D] ${
                    socketConnected ? 'bg-[#3B82F6]' : 'bg-slate-400'
                  }`}
                />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => handleNavClick('profile')}
                className="w-full flex items-center gap-3 p-2.5 rounded-2xl bg-white/[0.06] hover:bg-white/10 border border-white/10 text-left transition-colors"
              >
                <div className="relative flex-shrink-0">
                  <img
                    src={currentUser?.avatar || '/images/avatar-staff.jpg'}
                    alt={staffName}
                    className="w-11 h-11 rounded-full object-cover ring-2 ring-[#2563EB]/70"
                  />
                  <span
                    className={`absolute bottom-0 right-0 w-3 h-3 rounded-full ring-2 ring-[#14213D] ${
                      socketConnected ? 'bg-[#3B82F6]' : 'bg-slate-400'
                    }`}
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-white truncate">{staffName}</p>
                  <p className="text-[11px] font-medium text-blue-200/80 truncate">
                    {staffRoleLabel}
                  </p>
                </div>
              </button>
            )}
          </div>

          {/* Primary Staff Navigation Menu */}
          <nav aria-label="Staff navigation" className="px-3 py-4 space-y-1.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeView === item.key;

              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => handleNavClick(item.key)}
                  title={isCollapsed ? item.label : undefined}
                  className={`w-full flex items-center ${
                    isCollapsed ? 'justify-center px-0' : 'justify-between px-3.5'
                  } h-11 rounded-xl text-[13px] font-semibold transition-colors ${
                    isActive
                      ? 'bg-[#2563EB] text-white shadow-md shadow-[#2563EB]/25'
                      : 'text-slate-300 hover:text-white hover:bg-white/10'
                  }`}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Icon
                      className={`w-[18px] h-[18px] flex-shrink-0 ${
                        isActive ? 'text-white' : 'text-slate-300'
                      }`}
                    />
                    {!isCollapsed && <span className="truncate">{item.label}</span>}
                  </span>

                  {!isCollapsed && item.badge !== null && item.badge !== undefined && (
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                        isActive ? 'bg-white/20 text-white' : 'bg-[#2563EB]/90 text-white'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Brand Tagline Card + Logout */}
        <div className="px-3 pb-4 space-y-3">
          {!isCollapsed && (
            <div className="rounded-2xl p-4 bg-gradient-to-br from-[#1D4ED8]/40 via-[#2563EB]/25 to-transparent border border-white/10">
              <div className="flex items-center justify-between mb-2">
                <Activity className="w-5 h-5 text-blue-300" />
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-white/10 text-blue-100">
                  Desk Station
                </span>
              </div>
              <p className="text-sm font-display font-bold text-white leading-snug">
                Better Care.
                <br />
                Smarter Queue.
              </p>
            </div>
          )}

          <div className="pt-2 border-t border-white/10">
            <button
              type="button"
              onClick={() => {
                if (isMobile) setMobileOpen(false);
                setLogoutModalOpen(true);
              }}
              title={isCollapsed ? 'Logout' : undefined}
              className={`w-full flex items-center ${
                isCollapsed ? 'justify-center px-0' : 'gap-3 px-3.5'
              } h-11 rounded-xl text-[13px] font-semibold text-slate-300 hover:text-white hover:bg-rose-500/20 transition-colors`}
            >
              <LogOut className="w-[18px] h-[18px] flex-shrink-0" />
              {!isCollapsed && <span>Logout</span>}
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-[#F7F9FC] flex flex-col lg:flex-row">
      {/* Desktop Vertical Dark Navy Sidebar */}
      <aside
        className={`hidden lg:block flex-shrink-0 bg-[#14213D] transition-all duration-200 sticky top-0 h-screen z-30 shadow-xl ${
          collapsed ? 'w-20' : 'w-64'
        }`}
      >
        {renderSidebarContent(false)}
      </aside>

      {/* Mobile Responsive Slide-Over Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            onClick={() => setMobileOpen(false)}
            className="fixed inset-0 bg-[#14213D]/60 backdrop-blur-xs"
            aria-hidden="true"
          />
          <aside className="relative z-10 w-68 max-w-[82vw] h-full bg-[#14213D] shadow-2xl">
            {renderSidebarContent(true)}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top White Header */}
        <header className="sticky top-0 z-20 min-h-16 bg-white border-b border-slate-200/80 px-4 sm:px-6 lg:px-8 py-2.5 flex items-center justify-between gap-3 shadow-[0_1px_6px_rgba(20,33,61,0.04)]">
          <div className="flex items-center gap-3 min-w-0">
            {/* Mobile Hamburger Toggle */}
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open staff navigation menu"
              className="lg:hidden p-2 rounded-xl hover:bg-[#EAF2FF] text-[#14213D] transition-colors flex-shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>

            {/* Desktop Collapse Toggle */}
            <button
              type="button"
              onClick={() => setCollapsed((prev) => !prev)}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="hidden lg:inline-flex p-2 rounded-xl hover:bg-[#EAF2FF] text-[#14213D] hover:text-[#2563EB] transition-colors flex-shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>

            {/* Mobile Logo */}
            <Link to="/staff/dashboard" className="sm:hidden flex items-center flex-shrink-0">
              <img
                src="/assets/queueless-logo.png"
                alt="QueueLess"
                className="h-7 w-auto object-contain"
              />
            </Link>

            {/* Live Sync Indicator */}
            <span
              className={`hidden sm:inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full border ${
                socketConnected
                  ? 'bg-[#EAF2FF] text-[#2563EB] border-[#2563EB]/25'
                  : 'bg-slate-100 text-slate-600 border-slate-200'
              }`}
            >
              {socketConnected ? (
                <Wifi className="w-3.5 h-3.5" />
              ) : (
                <WifiOff className="w-3.5 h-3.5" />
              )}
              <span>{socketConnected ? 'Live Sync Active' : 'Sync Reconnecting'}</span>
            </span>

            {/* Business / Hospital Name */}
            {businessInfo?.name && (
              <span className="hidden md:inline-flex items-center gap-1.5 text-xs font-bold text-[#14213D] truncate max-w-[260px] lg:max-w-xs">
                <Building2 className="w-4 h-4 text-[#2563EB] flex-shrink-0" />
                <span className="truncate">{businessInfo.name}</span>
              </span>
            )}
          </div>

          {/* Right Header Controls: Assigned Counter, Sound Toggle, Notifications */}
          <div className="flex items-center gap-2 sm:gap-2.5 flex-shrink-0">
            <div className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F7F9FC] border border-slate-200 text-xs font-semibold text-[#14213D]">
              <MonitorCheck className="w-3.5 h-3.5 text-[#2563EB]" />
              <span className="truncate max-w-[150px]">
                {selectedService?.assignedCounterName || 'Select Service Counter'}
              </span>
            </div>

            <button
              type="button"
              onClick={toggleSound}
              aria-label={soundEnabled ? 'Mute sound chimes' : 'Enable sound chimes'}
              title={soundEnabled ? 'Sound chimes active' : 'Sound chimes muted'}
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl bg-white border border-slate-200 hover:bg-[#EAF2FF]/60 hover:border-[#2563EB]/30 text-xs font-semibold text-[#14213D] transition-colors"
            >
              {soundEnabled ? (
                <Volume2 className="w-4 h-4 text-[#2563EB]" />
              ) : (
                <VolumeX className="w-4 h-4 text-slate-400" />
              )}
              <span className="hidden xl:inline">{soundEnabled ? 'Sound On' : 'Muted'}</span>
            </button>

            {/* Notifications Bell */}
            <div className="relative" ref={notifRef}>
              <button
                type="button"
                onClick={() => setNotifOpen((prev) => !prev)}
                aria-label="Staff notifications"
                className="relative w-9 h-9 rounded-xl bg-white border border-slate-200 hover:bg-[#EAF2FF]/60 hover:border-[#2563EB]/30 flex items-center justify-center text-[#14213D] transition-colors"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#2563EB] text-white text-[10px] font-bold flex items-center justify-center">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 max-w-[90vw] bg-white rounded-2xl border border-slate-200 shadow-xl z-40 overflow-hidden">
                  <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                    <span className="text-xs font-bold text-[#14213D]">Notifications</span>
                    <span className="text-[10px] font-semibold text-[#2563EB] bg-[#EAF2FF] px-2 py-0.5 rounded-full">
                      {unreadCount} Unread
                    </span>
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                    {notifications.length === 0 ? (
                      <p className="p-4 text-xs text-slate-500 text-center">
                        No unread notifications for your staff account.
                      </p>
                    ) : (
                      notifications.slice(0, 6).map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            if (!item.isRead && onMarkNotificationRead) {
                              onMarkNotificationRead(item.id);
                            }
                          }}
                          className={`w-full text-left p-3.5 transition-colors ${
                            item.isRead ? 'bg-white hover:bg-slate-50' : 'bg-[#EAF2FF]/50 hover:bg-[#EAF2FF]'
                          }`}
                        >
                          <p className="text-xs font-bold text-[#14213D]">{item.title}</p>
                          <p className="text-[11px] text-slate-600 mt-0.5">{item.message}</p>
                          <span className="text-[10px] text-slate-400 mt-1 block">
                            {item.createdAtIST || ''}
                          </span>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Scrollable Workspace Content */}
        <main className="flex-1 min-w-0">{children}</main>
      </div>

      {/* Existing Logout Confirmation Modal */}
      <ConfirmLogoutModal
        isOpen={logoutModalOpen}
        onClose={() => setLogoutModalOpen(false)}
        onConfirm={handleConfirmLogout}
        roleLabel="Staff"
      />
    </div>
  );
};
