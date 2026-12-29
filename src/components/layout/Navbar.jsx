import React, { useState, useEffect, useRef } from 'react';
import { NavLink, Link, useNavigate, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Menu,
  X,
  ChevronRight,
  ChevronDown,
  ShieldCheck,
  LogOut,
  User,
} from 'lucide-react';
import { Logo } from '../common/Logo';
import { useQueue } from '../../context/QueueContext';

export const Navbar = () => {
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [exploreDropdownOpen, setExploreDropdownOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const dropdownRef = useRef(null);
  const userMenuRef = useRef(null);

  const {
    activeToken,
    currentUser,
    categories,
    logout,
  } = useQueue();
  const navigate = useNavigate();
  const location = useLocation();
  const isServicesActive =
    location.pathname.startsWith('/services') ||
    location.pathname.startsWith('/explore') ||
    location.pathname.startsWith('/business/');

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 15);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setExploreDropdownOpen(false);
      }
      if (userMenuRef.current && !userMenuRef.current.contains(event.target)) {
        setUserMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const getDashboardPath = () => {
    switch (currentUser?.role) {
      case 'business_admin':
        return '/admin/dashboard';
      case 'staff':
        return '/staff/dashboard';
      default:
        return '/user/dashboard';
    }
  };

  const navLinks = [
    { name: 'Home', path: '/' },
    { name: 'About', path: '/about' },
    { name: 'Services', path: '/services', hasDropdown: true },
    { name: 'How It Works', path: '/how-it-works' },
    { name: 'Contact', path: '/contact' },
  ];

  return (
    <header
      className={`sticky top-0 z-40 transition-all duration-200 bg-white border-b border-slate-100 ${
        scrolled ? 'shadow-md' : 'shadow-[0_2px_12px_rgba(20,33,61,0.05)]'
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 sm:h-[70px] gap-4">
          {/* Left: Official QueueLess Logo */}
          <div className="flex-shrink-0">
            <Logo size="normal" showTagline={false} />
          </div>

          {/* Center: Clean Horizontal Navigation Links */}
          <nav className="hidden lg:flex items-center gap-1.5 xl:gap-2">
            {navLinks.map((link) => {
              if (link.hasDropdown) {
                return (
                  <div key={link.name} className="relative" ref={dropdownRef}>
                    <button
                      type="button"
                      onClick={() => {
                        setExploreDropdownOpen(false);
                        navigate(link.path);
                      }}
                      onMouseEnter={() => setExploreDropdownOpen(true)}
                      className={`px-4 py-2 rounded-lg text-[13px] font-semibold whitespace-nowrap transition-all duration-150 inline-flex items-center gap-1 ${
                        isServicesActive
                          ? 'bg-[#2563EB] text-white shadow-sm'
                          : 'text-[#14213D] hover:text-[#2563EB] hover:bg-[#EAF2FF]/60'
                      }`}
                    >
                      <span>{link.name}</span>
                      <ChevronDown
                        className={`w-3.5 h-3.5 transition-transform duration-200 ${
                          exploreDropdownOpen ? 'rotate-180' : ''
                        } ${isServicesActive ? 'text-white' : 'text-slate-400'}`}
                      />
                    </button>

                    <AnimatePresence>
                      {exploreDropdownOpen && (
                        <motion.div
                          initial={{ opacity: 0, y: 8, scale: 0.97 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, y: 6, scale: 0.97 }}
                          transition={{ duration: 0.16 }}
                          onMouseLeave={() => setExploreDropdownOpen(false)}
                          className="absolute left-0 mt-2.5 w-80 bg-white rounded-2xl shadow-xl border border-slate-200 p-3.5 space-y-2 z-50"
                        >
                          <div className="px-2.5 py-1.5 border-b border-slate-100 flex items-center justify-between">
                            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                              Service Sectors
                            </span>
                            <span className="text-[11px] font-semibold text-[#2563EB] bg-[#EAF2FF] px-2.5 py-0.5 rounded-full">
                              450+ Venues
                            </span>
                          </div>

                          <div className="grid grid-cols-1 gap-1">
                            {categories.map((cat) => (
                              <Link
                                key={cat.id}
                                to={`/explore?category=${cat.id}`}
                                onClick={() => setExploreDropdownOpen(false)}
                                className="flex items-center justify-between p-2 rounded-xl hover:bg-[#EAF2FF]/60 transition-colors group"
                              >
                                <div className="flex items-center gap-3">
                                  <img
                                    src={cat.image}
                                    alt={cat.name}
                                    className="w-10 h-10 rounded-lg object-cover ring-1 ring-slate-200 flex-shrink-0"
                                  />
                                  <div>
                                    <span className="text-xs font-semibold text-[#14213D] group-hover:text-[#2563EB] transition-colors block">
                                      {cat.name}
                                    </span>
                                    <span className="text-[11px] text-slate-500 block truncate max-w-[165px]">
                                      {cat.count}
                                    </span>
                                  </div>
                                </div>
                                <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-[#2563EB] transition-colors" />
                              </Link>
                            ))}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              }

              return (
                <NavLink
                  key={link.name}
                  to={link.path}
                  end={link.path === '/'}
                  className={({ isActive }) =>
                    `px-4 py-2 rounded-lg text-[13px] font-semibold whitespace-nowrap transition-all duration-150 ${
                      isActive
                        ? 'bg-[#2563EB] text-white shadow-sm'
                        : 'text-[#14213D] hover:text-[#2563EB] hover:bg-[#EAF2FF]/60'
                    }`
                  }
                >
                  {link.name}
                </NavLink>
              );
            })}
          </nav>

          {/* Right: Login & Sign Up (or User Profile Dropdown) */}
          <div className="hidden lg:flex items-center gap-2.5 flex-shrink-0">
            {currentUser ? (
              <div className="relative" ref={userMenuRef}>
                <button
                  onClick={() => setUserMenuOpen(!userMenuOpen)}
                  className="flex items-center gap-2.5 h-10 pl-1.5 pr-3 rounded-full bg-[#F7F9FC] border border-slate-200 hover:bg-white hover:border-[#2563EB]/30 transition-all"
                >
                  <img
                    src={currentUser.avatar}
                    alt={currentUser.name}
                    className="w-7 h-7 rounded-full object-cover ring-1 ring-slate-200"
                  />
                  <div className="text-left">
                    <span className="text-xs font-bold text-[#14213D] block leading-tight">
                      {currentUser.name.split(' ')[0]}
                    </span>
                    <span className="text-[10px] font-semibold text-[#2563EB] capitalize block leading-tight">
                      {currentUser.role.replace('_', ' ')}
                    </span>
                  </div>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                </button>

                <AnimatePresence>
                  {userMenuOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 8, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 6, scale: 0.96 }}
                      transition={{ duration: 0.15 }}
                      className="absolute right-0 mt-2 w-56 bg-white rounded-2xl shadow-xl border border-slate-200 p-2 space-y-1 z-50"
                    >
                      <div className="px-3 py-2 border-b border-slate-100">
                        <p className="text-xs font-bold text-[#14213D]">{currentUser.name}</p>
                        <p className="text-[11px] text-slate-500 truncate">{currentUser.email}</p>
                      </div>

                      <Link
                        to={getDashboardPath()}
                        onClick={() => setUserMenuOpen(false)}
                        className="flex items-center gap-2.5 px-3 py-2.5 text-xs font-semibold text-slate-700 hover:text-[#2563EB] hover:bg-[#EAF2FF]/60 rounded-xl transition-colors"
                      >
                        <ShieldCheck className="w-4 h-4 text-[#2563EB]" />
                        <span>Go to Dashboard</span>
                      </Link>

                      <button
                        onClick={() => {
                          setUserMenuOpen(false);
                          logout();
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 rounded-xl transition-colors text-left"
                      >
                        <LogOut className="w-4 h-4" />
                        <span>Sign Out</span>
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ) : (
              <div className="flex items-center gap-2.5">
                <Link
                  to="/login"
                  className="h-10 px-4 rounded-xl text-[13px] font-semibold text-[#14213D] hover:text-[#2563EB] bg-white hover:bg-[#EAF2FF]/50 border border-slate-200/90 shadow-xs transition-all inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <User className="w-3.5 h-3.5 text-[#14213D]" />
                  <span>Login</span>
                </Link>
                <Link
                  to="/login?mode=signup"
                  className="h-10 px-5 rounded-xl text-[13px] font-semibold text-white bg-[#14213D] hover:bg-[#2563EB] transition-all shadow-sm inline-flex items-center whitespace-nowrap"
                >
                  Sign Up
                </Link>
              </div>
            )}
          </div>

          {/* Mobile hamburger button */}
          <div className="flex items-center gap-2 lg:hidden">
            {activeToken && (
              <Link
                to="/track"
                className="px-2.5 py-1 text-[11px] font-mono font-bold bg-[#EAF2FF] text-[#2563EB] rounded-full border border-[#2563EB]/20"
              >
                {activeToken.id || activeToken.tokenCode}
              </Link>
            )}

            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 rounded-xl text-[#14213D] hover:bg-[#EAF2FF]"
              aria-label="Toggle menu"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="lg:hidden border-b border-slate-200 bg-white px-4 pt-2 pb-6 space-y-3"
          >
            <div className="flex flex-col gap-1">
              {navLinks.map((link) => (
                <NavLink
                  key={link.name}
                  to={link.path}
                  end={link.path === '/'}
                  onClick={() => setMobileMenuOpen(false)}
                  className={({ isActive }) =>
                    `px-4 py-2.5 rounded-xl text-sm font-semibold transition-colors flex items-center justify-between ${
                      isActive || (link.hasDropdown && isServicesActive)
                        ? 'bg-[#2563EB] text-white'
                        : 'text-[#14213D] hover:bg-[#EAF2FF]'
                    }`
                  }
                >
                  <span>{link.name}</span>
                  <ChevronRight className="w-4 h-4 opacity-50" />
                </NavLink>
              ))}

              {currentUser ? (
                <>
                  <div className="p-3 bg-[#F7F9FC] rounded-2xl border border-slate-200 flex items-center justify-between mt-2">
                    <div className="flex items-center gap-3">
                      <img
                        src={currentUser.avatar}
                        alt={currentUser.name}
                        className="w-9 h-9 rounded-full object-cover ring-2 ring-white"
                      />
                      <div>
                        <span className="text-xs font-bold text-[#14213D] block leading-none">{currentUser.name}</span>
                        <span className="text-[10px] text-[#2563EB] font-semibold uppercase">{currentUser.role.replace('_', ' ')}</span>
                      </div>
                    </div>
                    <button
                      onClick={() => {
                        setMobileMenuOpen(false);
                        logout();
                      }}
                      className="text-xs font-bold text-rose-600 hover:text-rose-700 px-3 py-1.5 rounded-lg hover:bg-rose-50 transition-colors"
                    >
                      Logout
                    </button>
                  </div>

                  <Link
                    to={getDashboardPath()}
                    onClick={() => setMobileMenuOpen(false)}
                    className="px-4 py-2.5 rounded-xl text-sm font-semibold text-[#2563EB] bg-[#EAF2FF] flex items-center justify-between"
                  >
                    <span>Go to Dashboard</span>
                    <ChevronRight className="w-4 h-4 text-[#2563EB]" />
                  </Link>
                </>
              ) : (
                <div className="grid grid-cols-2 gap-2.5 pt-3">
                  <Link
                    to="/login"
                    onClick={() => setMobileMenuOpen(false)}
                    className="h-10 rounded-xl text-center text-xs font-semibold text-[#14213D] bg-white border border-slate-200 hover:bg-[#EAF2FF] flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <User className="w-3.5 h-3.5" />
                    <span>Login</span>
                  </Link>
                  <Link
                    to="/login?mode=signup"
                    onClick={() => setMobileMenuOpen(false)}
                    className="h-10 rounded-xl text-center text-xs font-semibold text-white bg-[#14213D] hover:bg-[#2563EB] flex items-center justify-center shadow-sm transition-colors"
                  >
                    Sign Up
                  </Link>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
};
