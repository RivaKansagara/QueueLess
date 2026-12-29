import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Link, useNavigate } from 'react-router-dom';
import {
  Home,
  Building2,
  Ticket,
  Radio,
  History,
  CalendarDays,
  Receipt,
  User,
  LogOut,
  Menu,
  X,
  Search,
  Bell,
  ChevronDown,
  Volume2,
  VolumeX,
  Settings,
  Clock,
} from 'lucide-react';
import { useQueue } from '../../context/QueueContext';
import { ConfirmLogoutModal } from '../common/ConfirmLogoutModal';

export const CustomerSidebar = ({
  activeKey = 'tokens',
  onSelectView,
  activeTokenCount = 0,
  searchQuery,
  onSearchChange,
  children,
}) => {
  const navigate = useNavigate();
  const {
    currentUser,
    logout,
    soundEnabled,
    toggleSound,
    notifications = [],
    unreadNotificationsCount = 0,
    markNotificationRead,
    markAllNotificationsRead,
  } = useQueue();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [localSearch, setLocalSearch] = useState('');

  const notifRef = useRef(null);
  const profileRef = useRef(null);

  useEffect(() => {
    const handleEsc = (e) => {
      if (e.key === 'Escape') {
        setMobileOpen(false);
        setNotifOpen(false);
        setProfileMenuOpen(false);
      }
    };
    const handleClickOutside = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setProfileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleEsc);
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      window.removeEventListener('keydown', handleEsc);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const handleConfirmLogout = () => {
    logout();
    navigate('/login');
  };

  const currentSearchValue = searchQuery !== undefined ? searchQuery : localSearch;
  const handleSearchInput = (e) => {
    const val = e.target.value;
    if (onSearchChange) onSearchChange(val);
    else setLocalSearch(val);
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (!onSearchChange && currentSearchValue.trim()) {
      navigate('/explore');
    }
  };

  const navItems = [
    {
      key: 'home',
      label: 'Home',
      icon: Home,
      action: () => navigate('/'),
    },
    {
      key: 'businesses',
      label: 'Businesses',
      icon: Building2,
      action: () => navigate('/explore'),
    },
    {
      key: 'tokens',
      label: 'My Tokens',
      icon: Ticket,
      badge: activeTokenCount > 0 ? activeTokenCount : null,
      action: () => {
        if (onSelectView) onSelectView('tokens');
        else navigate('/user/dashboard');
      },
    },
    {
      key: 'planner',
      label: 'My Visit Planner',
      icon: CalendarDays,
      action: () => {
        if (onSelectView) onSelectView('planner');
        else navigate('/user/dashboard?tab=planner');
      },
    },
    {
      key: 'status',
      label: 'Queue Status',
      icon: Radio,
      action: () => {
        if (onSelectView) onSelectView('status');
        else navigate('/user/dashboard?tab=status');
      },
    },
    {
      key: 'history',
      label: 'History',
      icon: History,
      action: () => {
        if (onSelectView) onSelectView('history');
        else navigate('/user/dashboard?tab=history');
      },
    },
    {
      key: 'payments',
      label: 'Payments',
      icon: Receipt,
      action: () => {
        if (onSelectView) onSelectView('payments');
        else navigate('/user/dashboard?tab=payments');
      },
    },
    {
      key: 'profile',
      label: 'Profile',
      icon: User,
      action: () => navigate('/user/settings'),
    },
  ];

  const renderSidebarContent = (isMobile = false) => {
    const isCollapsed = !isMobile && collapsed;

    return (
      <div className="flex flex-col h-full justify-between bg-[#14213D] text-white select-none">
        <div>
          {/* 1. QueueLess Logo Header */}
          <div
            className={`h-16 flex items-center ${
              isCollapsed ? 'justify-center px-2' : 'justify-between px-5'
            } border-b border-white/10`}
          >
            <Link
              to="/"
              onClick={() => isMobile && setMobileOpen(false)}
              className="flex items-center min-w-0 group"
              title="QueueLess Home"
            >
              {isCollapsed ? (
                <img
                  src="/assets/queueless-icon.png"
                  alt="QueueLess"
                  className="h-9 w-9 object-contain flex-shrink-0 transition-transform duration-200 group-hover:scale-105"
                />
              ) : (
                <img
                  src="/assets/queueless-logo-white.png"
                  alt="QueueLess"
                  className="h-8 w-auto max-w-[162px] object-contain flex-shrink-0 transition-transform duration-200 group-hover:scale-[1.02]"
                />
              )}
            </Link>

            {isMobile && (
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close sidebar"
                className="p-2 rounded-xl text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            )}
          </div>

          {/* 2. Navigation Menu Items */}
          <nav className="px-3 py-5 space-y-1.5" aria-label="Customer Sidebar Navigation">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeKey === item.key;

              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => {
                    item.action();
                    if (isMobile) setMobileOpen(false);
                  }}
                  title={isCollapsed ? item.label : undefined}
                  className={`w-full flex items-center ${
                    isCollapsed ? 'justify-center px-0' : 'justify-between px-3.5'
                  } h-11 rounded-xl text-[13px] font-medium transition-all duration-150 group ${
                    isActive
                      ? 'bg-[#2563EB] text-white shadow-md shadow-[#2563EB]/25'
                      : 'text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <span className={`flex items-center ${isCollapsed ? '' : 'gap-3'}`}>
                    <Icon
                      className={`w-[18px] h-[18px] flex-shrink-0 transition-transform duration-150 group-hover:scale-105 ${
                        isActive ? 'text-white' : 'text-slate-300 group-hover:text-white'
                      }`}
                    />
                    {!isCollapsed && <span>{item.label}</span>}
                  </span>

                  {!isCollapsed && item.badge && (
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                        isActive
                          ? 'bg-white/20 text-white'
                          : 'bg-[#2563EB] text-white'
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

        {/* Bottom Highlight Card + Logout */}
        <div className="px-3 pb-4 space-y-3">
          {!isCollapsed && (
            <div className="rounded-2xl p-4 bg-gradient-to-br from-[#1D4ED8] via-[#2563EB] to-[#3B82F6] shadow-lg border border-white/15 relative overflow-hidden">
              <div className="flex items-center justify-between mb-2.5">
                <div className="w-10 h-10 rounded-xl bg-white/20 backdrop-blur-sm flex items-center justify-center">
                  <Clock className="w-5 h-5 text-white" />
                </div>
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-white/20 text-white">
                  Live Sync
                </span>
              </div>
              <p className="text-sm font-display font-bold text-white leading-snug">
                Save Time,
                <br />
                Live Better!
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
              } h-11 rounded-xl text-[13px] font-medium text-slate-300 hover:text-white hover:bg-rose-500/20 transition-colors`}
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
      {/* Desktop Left-Side Vertical Sidebar (Dark Navy #14213D) */}
      <aside
        className={`hidden lg:block flex-shrink-0 bg-[#14213D] transition-all duration-300 ease-out sticky top-0 h-screen z-30 shadow-xl ${
          collapsed ? 'w-20' : 'w-60'
        }`}
      >
        {renderSidebarContent(false)}
      </aside>

      {/* Mobile Slide-Over Vertical Sidebar Drawer (Dark Navy #14213D) */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={() => setMobileOpen(false)}
              className="fixed inset-0 bg-[#14213D]/55 backdrop-blur-sm"
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', damping: 28, stiffness: 280 }}
              className="relative z-10 w-68 max-w-[82vw] h-full bg-[#14213D] shadow-2xl"
            >
              {renderSidebarContent(true)}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Main Column: Top Header + Dashboard Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Clean White Top Header Bar matching reference */}
        <header className="sticky top-0 z-20 h-16 bg-white border-b border-slate-200/80 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 shadow-[0_1px_6px_rgba(20,33,61,0.04)]">
          {/* Left: Hamburger Sidebar Toggle + Pill Search Bar */}
          <div className="flex items-center gap-3 sm:gap-4 flex-1 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open customer navigation menu"
              className="lg:hidden p-2 rounded-xl hover:bg-[#EAF2FF] text-[#14213D] transition-colors flex-shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() => setCollapsed((prev) => !prev)}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="hidden lg:inline-flex p-2 rounded-xl hover:bg-[#EAF2FF] text-[#14213D] hover:text-[#2563EB] transition-colors flex-shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>

            <Link to="/" className="sm:hidden flex items-center flex-shrink-0">
              <img
                src="/assets/queueless-logo.png"
                alt="QueueLess"
                className="h-7 w-auto object-contain"
              />
            </Link>

            <form onSubmit={handleSearchSubmit} className="hidden sm:block flex-1 max-w-md">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={currentSearchValue}
                  onChange={handleSearchInput}
                  placeholder="Search for services, tokens, or businesses..."
                  aria-label="Search for services"
                  className="w-full h-10 pl-10 pr-4 rounded-full bg-[#F1F5F9]/90 border border-slate-200/60 text-xs sm:text-[13px] font-medium text-[#14213D] placeholder:text-slate-400 focus:bg-white focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15 outline-none transition-all"
                />
              </div>
            </form>
          </div>

          {/* Right: Sound Toggle, Notification Bell Badge, Profile Pill */}
          <div className="flex items-center gap-2 sm:gap-3 flex-shrink-0">
            <button
              type="button"
              onClick={toggleSound}
              title={soundEnabled ? 'Notification chime active' : 'Chime muted'}
              className="w-9 h-9 rounded-full bg-[#F7F9FC] hover:bg-[#EAF2FF] border border-slate-200/80 flex items-center justify-center text-[#14213D] hover:text-[#2563EB] transition-colors"
            >
              {soundEnabled ? (
                <Volume2 className="w-4 h-4 text-[#2563EB]" />
              ) : (
                <VolumeX className="w-4 h-4 text-slate-400" />
              )}
            </button>

            {/* Notifications Bell Popover */}
            <div className="relative" ref={notifRef}>
              <button
                type="button"
                onClick={() => setNotifOpen((prev) => !prev)}
                aria-label="View notifications"
                className="relative w-9 h-9 rounded-full bg-[#F7F9FC] hover:bg-[#EAF2FF] border border-slate-200/80 flex items-center justify-center text-[#14213D] hover:text-[#2563EB] transition-colors"
              >
                <Bell className="w-4 h-4" />
                {unreadNotificationsCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center ring-2 ring-white">
                    {unreadNotificationsCount > 99 ? '99+' : unreadNotificationsCount}
                  </span>
                )}
              </button>

              <AnimatePresence>
                {notifOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 8, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 6, scale: 0.96 }}
                    transition={{ duration: 0.15 }}
                    className="absolute right-0 mt-2 w-72 sm:w-80 bg-white rounded-2xl shadow-xl border border-slate-200 p-3 space-y-2 z-50"
                  >
                    <div className="px-2 py-1.5 border-b border-slate-100 flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#14213D]">
                        Notifications ({unreadNotificationsCount} unread)
                      </span>
                      {unreadNotificationsCount > 0 && (
                        <button
                          type="button"
                          onClick={() => markAllNotificationsRead()}
                          className="text-[10px] font-semibold text-[#2563EB] hover:underline"
                        >
                          Mark all read
                        </button>
                      )}
                    </div>
                    <div className="space-y-2 text-xs max-h-72 overflow-y-auto pr-0.5">
                      {notifications.length === 0 ? (
                        <div className="p-3 rounded-xl bg-[#F7F9FC] text-center text-[11px] text-slate-500">
                          No notifications yet. Live queue alerts will appear here.
                        </div>
                      ) : (
                        notifications.slice(0, 6).map((n) => (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => {
                              if (!n.isRead) markNotificationRead(n.id);
                            }}
                            className={`w-full text-left p-2.5 rounded-xl border transition-colors ${
                              n.isRead
                                ? 'bg-[#F7F9FC] border-slate-200/70'
                                : 'bg-[#EAF2FF]/70 border-[#2563EB]/25'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <p className="font-semibold text-[#14213D] truncate">{n.title}</p>
                              {!n.isRead && (
                                <span className="w-2 h-2 rounded-full bg-[#2563EB] flex-shrink-0" />
                              )}
                            </div>
                            <p className="text-[11px] text-slate-600 mt-0.5 line-clamp-2">
                              {n.message}
                            </p>
                            {n.createdAtIST && (
                              <span className="text-[10px] text-slate-400 mt-1 block">
                                {n.createdAtIST}
                              </span>
                            )}
                          </button>
                        ))
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Customer Profile Dropdown */}
            <div className="relative" ref={profileRef}>
              <button
                type="button"
                onClick={() => setProfileMenuOpen((prev) => !prev)}
                className="flex items-center gap-2.5 py-1 pl-1 pr-2 rounded-full hover:bg-[#F7F9FC] transition-colors"
              >
                <img
                  src={currentUser?.avatar || '/images/avatar-customer.jpg'}
                  alt={currentUser?.name || 'Customer'}
                  className="w-9 h-9 rounded-full object-cover ring-2 ring-[#EAF2FF]"
                />
                <div className="hidden sm:block text-left leading-tight">
                  <span className="text-xs font-bold text-[#14213D] block max-w-[130px] truncate">
                    {currentUser?.name || 'Customer'}
                  </span>
                  <span className="text-[11px] text-slate-500 block">Customer</span>
                </div>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400 hidden sm:block" />
              </button>

              <AnimatePresence>
                {profileMenuOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 8, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 6, scale: 0.96 }}
                    transition={{ duration: 0.15 }}
                    className="absolute right-0 mt-2 w-52 bg-white rounded-2xl shadow-xl border border-slate-200 p-2 space-y-1 z-50"
                  >
                    <div className="px-3 py-2 border-b border-slate-100">
                      <p className="text-xs font-bold text-[#14213D] truncate">
                        {currentUser?.name || 'Customer'}
                      </p>
                      <p className="text-[11px] text-slate-500 truncate">
                        {currentUser?.email || ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        navigate('/user/settings');
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold text-[#14213D] hover:text-[#2563EB] hover:bg-[#EAF2FF]/70 rounded-xl transition-colors text-left"
                    >
                      <Settings className="w-4 h-4 text-[#2563EB]" />
                      <span>Profile & Settings</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        setLogoutModalOpen(true);
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 rounded-xl transition-colors text-left"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>Logout</span>
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </header>

        {/* Main Dashboard Workspace */}
        <main className="flex-1 min-w-0">
          {children}
        </main>
      </div>

      <ConfirmLogoutModal
        isOpen={logoutModalOpen}
        onClose={() => setLogoutModalOpen(false)}
        onConfirm={handleConfirmLogout}
        roleLabel="Customer"
      />
    </div>
  );
};
