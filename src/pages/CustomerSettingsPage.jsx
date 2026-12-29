import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Volume2,
  VolumeX,
  BellRing,
  ShieldCheck,
  Sliders,
  ArrowLeft,
  Play,
  User,
  MapPin,
  Ticket,
  CheckCircle2,
} from 'lucide-react';
import { useQueue } from '../context/QueueContext';
import { CustomerSidebar } from '../components/layout/CustomerSidebar';
import {
  playTurnChime,
  playApproachingChime,
  playSuccessChime,
} from '../utils/audioChime';

export const CustomerSettingsPage = () => {
  const {
    currentUser,
    profileStats,
    refreshCustomerProfile,
    updateCustomerProfile,
    soundEnabled,
    toggleSound,
    addToast,
  } = useQueue();

  const [fullName, setFullName] = useState(currentUser?.name || '');
  const [phone, setPhone] = useState(currentUser?.phone || '');
  const [city, setCity] = useState(currentUser?.city || '');
  const [address, setAddress] = useState(currentUser?.address || '');

  const [volume, setVolume] = useState(currentUser?.preferences?.volume ?? 80);
  const [smsAlerts, setSmsAlerts] = useState(currentUser?.preferences?.smsAlerts ?? true);
  const [approachingAlert, setApproachingAlert] = useState(
    currentUser?.preferences?.approachingAlert ?? true
  );
  const [browserPush, setBrowserPush] = useState(
    currentUser?.preferences?.browserPush ?? true
  );
  const [largeTokens, setLargeTokens] = useState(
    currentUser?.preferences?.largeTokens ?? false
  );
  const [recentSoundPlayed, setRecentSoundPlayed] = useState(null);
  const [saving, setSaving] = useState(false);
  const [profileError, setProfileError] = useState('');

  useEffect(() => {
    refreshCustomerProfile();
  }, [refreshCustomerProfile]);

  useEffect(() => {
    if (currentUser) {
      setFullName(currentUser.name || '');
      setPhone(currentUser.phone || '');
      setCity(currentUser.city || '');
      setAddress(currentUser.address || '');
      if (currentUser.preferences) {
        setVolume(currentUser.preferences.volume ?? 80);
        setSmsAlerts(currentUser.preferences.smsAlerts ?? true);
        setApproachingAlert(currentUser.preferences.approachingAlert ?? true);
        setBrowserPush(currentUser.preferences.browserPush ?? true);
        setLargeTokens(currentUser.preferences.largeTokens ?? false);
      }
    }
  }, [currentUser]);

  const handleTestChime = (type) => {
    setRecentSoundPlayed(type);
    if (type === 'turn') {
      playTurnChime();
    } else if (type === 'approaching') {
      playApproachingChime();
    } else {
      playSuccessChime();
    }
    setTimeout(() => setRecentSoundPlayed(null), 1500);

    addToast({
      title: 'Sound Chime Tested',
      message: `Playing ${type.toUpperCase()} audio tone preview.`,
      type: 'info',
    });
  };

  const handleSavePreferences = async (e) => {
    if (e) e.preventDefault();
    setProfileError('');
    if (!fullName || fullName.trim().length < 2) {
      setProfileError('Full name must be at least 2 characters.');
      return;
    }

    setSaving(true);
    try {
      await updateCustomerProfile({
        name: fullName.trim(),
        phone: phone.trim(),
        city: city.trim(),
        address: address.trim(),
        preferences: {
          soundEnabled,
          approachingAlert,
          smsAlerts,
          browserPush,
          volume,
          largeTokens,
        },
      });

      addToast({
        title: 'Profile & Preferences Saved',
        message: 'Your customer details and notification settings were updated in MongoDB.',
        type: 'success',
      });
    } catch (err) {
      setProfileError(err.message || 'Unable to save profile updates.');
      addToast({
        title: 'Update Failed',
        message: err.message || 'Could not update profile.',
        type: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <CustomerSidebar activeKey="profile">
      <form onSubmit={handleSavePreferences} className="p-5 sm:p-8 max-w-4xl mx-auto space-y-7">
        {/* Navigation Breadcrumb */}
        <div className="flex items-center justify-between">
          <Link
            to="/user/dashboard"
            className="inline-flex items-center gap-2 text-xs font-semibold text-[#14213D] hover:text-[#2563EB] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Customer Dashboard</span>
          </Link>
          <span className="text-xs font-semibold text-[#2563EB] bg-[#EAF2FF] px-3 py-1 rounded-full uppercase tracking-wider">
            Profile & Notification Settings
          </span>
        </div>

        {/* Header Banner */}
        <div className="bg-white rounded-2xl p-6 sm:p-8 border border-slate-200/80 shadow-soft flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div>
            <h1 className="text-2xl sm:text-3xl font-display font-bold text-[#14213D]">
              Customer Profile & Preferences
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-1 max-w-xl">
              Manage your verified customer account, review booking statistics, and customize real-time audio alerts.
            </p>
          </div>
          <button
            type="button"
            onClick={toggleSound}
            className={`h-11 px-5 rounded-xl text-xs font-semibold uppercase tracking-wider flex items-center gap-2 shadow-sm transition-all flex-shrink-0 ${
              soundEnabled
                ? 'bg-[#2563EB] text-white hover:bg-[#1D4ED8]'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            {soundEnabled ? (
              <>
                <Volume2 className="w-4 h-4 text-[#EAF2FF]" />
                <span>Audio Chimes: ON</span>
              </>
            ) : (
              <>
                <VolumeX className="w-4 h-4 text-rose-500" />
                <span>Audio Chimes: MUTED</span>
              </>
            )}
          </button>
        </div>

        {/* Customer Profile Form & Live Booking Stats */}
        <div className="bg-white rounded-2xl p-6 sm:p-8 border border-slate-200/80 shadow-soft space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#EAF2FF] flex items-center justify-center text-[#2563EB]">
                <User className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-[#14213D]">Account Information</h2>
                <p className="text-xs text-slate-500">
                  Registered Email: <strong className="text-[#14213D]">{currentUser?.email}</strong>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>OTP Verified Customer</span>
            </div>
          </div>

          {/* Booking Statistics Strip */}
          {profileStats && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3.5 rounded-xl bg-[#F7F9FC] border border-slate-200/80">
                <span className="text-[11px] font-semibold text-slate-500 block">Total Bookings</span>
                <span className="text-xl font-display font-bold text-[#14213D]">
                  {profileStats.totalBookings}
                </span>
              </div>
              <div className="p-3.5 rounded-xl bg-[#EAF2FF]/60 border border-[#2563EB]/20">
                <span className="text-[11px] font-semibold text-[#2563EB] block">Active Queues</span>
                <span className="text-xl font-display font-bold text-[#14213D]">
                  {profileStats.activeCount}
                </span>
              </div>
              <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200">
                <span className="text-[11px] font-semibold text-emerald-700 block">Completed</span>
                <span className="text-xl font-display font-bold text-emerald-800">
                  {profileStats.completedCount}
                </span>
              </div>
              <div className="p-3.5 rounded-xl bg-rose-50/70 border border-rose-200">
                <span className="text-[11px] font-semibold text-rose-700 block">Cancelled</span>
                <span className="text-xl font-display font-bold text-rose-800">
                  {profileStats.cancelledCount}
                </span>
              </div>
            </div>
          )}

          {profileError && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">
              {profileError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="ql-label">Full Name *</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Your full name"
                className="ql-input"
              />
            </div>

            <div>
              <label className="ql-label">Registered Email (Locked)</label>
              <input
                type="email"
                value={currentUser?.email || ''}
                disabled
                className="ql-input bg-slate-100 text-slate-500 cursor-not-allowed"
              />
            </div>

            <div>
              <label className="ql-label">Mobile Phone</label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98765 43210"
                className="ql-input"
              />
            </div>

            <div>
              <label className="ql-label">City</label>
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="e.g. Mumbai, Bengaluru"
                className="ql-input"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="ql-label">Address (Optional)</label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Neighborhood or street address"
                className="ql-input"
              />
            </div>
          </div>
        </div>

        {/* Section 1: Audio Chime Preview & Volume */}
        <div className="bg-white rounded-2xl p-6 sm:p-8 border border-slate-200/80 shadow-soft space-y-6">
          <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
            <div className="w-10 h-10 rounded-xl bg-[#EAF2FF] flex items-center justify-center text-[#2563EB]">
              <Volume2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#14213D]">
                Synthetic Web Audio Chimes
              </h2>
              <p className="text-xs text-slate-500">
                High-fidelity melodic tones rendered directly via Web Audio API without network lag.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {/* Turn Chime */}
            <div className="p-4 rounded-xl bg-[#F7F9FC] border border-slate-200/80 flex flex-col justify-between">
              <div>
                <span className="text-[10px] font-bold text-[#2563EB] uppercase tracking-wider block">
                  Priority 1 Alert
                </span>
                <h3 className="text-sm font-bold text-[#14213D] mt-1">
                  Your Turn Called
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  Double major chime chord triggered when a counter calls your token code.
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleTestChime('turn')}
                className={`mt-4 w-full h-10 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-all ${
                  recentSoundPlayed === 'turn'
                    ? 'bg-[#2563EB] text-white'
                    : 'bg-white border border-slate-200 text-[#14213D] hover:bg-[#EAF2FF] hover:text-[#2563EB]'
                }`}
              >
                <Play className="w-3.5 h-3.5" />
                <span>Test Turn Chime</span>
              </button>
            </div>

            {/* Approaching Chime */}
            <div className="p-4 rounded-xl bg-[#F7F9FC] border border-slate-200/80 flex flex-col justify-between">
              <div>
                <span className="text-[10px] font-bold text-[#2563EB] uppercase tracking-wider block">
                  Heads-up Notification
                </span>
                <h3 className="text-sm font-bold text-[#14213D] mt-1">
                  Queue Approaching
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  Ascending 2-tone melodic chime when 2 or fewer visitors remain before you.
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleTestChime('approaching')}
                className={`mt-4 w-full h-10 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-all ${
                  recentSoundPlayed === 'approaching'
                    ? 'bg-[#2563EB] text-white'
                    : 'bg-white border border-slate-200 text-[#14213D] hover:bg-[#EAF2FF] hover:text-[#2563EB]'
                }`}
              >
                <Play className="w-3.5 h-3.5" />
                <span>Test Approaching Chime</span>
              </button>
            </div>

            {/* Success / Check-in Chime */}
            <div className="p-4 rounded-xl bg-[#F7F9FC] border border-slate-200/80 flex flex-col justify-between">
              <div>
                <span className="text-[10px] font-bold text-[#14213D] uppercase tracking-wider block">
                  Check-in Confirmation
                </span>
                <h3 className="text-sm font-bold text-[#14213D] mt-1">
                  QR Verified & Booked
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  Harmonic chime sequence confirming venue kiosk verification.
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleTestChime('success')}
                className={`mt-4 w-full h-10 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-all ${
                  recentSoundPlayed === 'success'
                    ? 'bg-[#14213D] text-white'
                    : 'bg-white border border-slate-200 text-[#14213D] hover:bg-[#EAF2FF] hover:text-[#2563EB]'
                }`}
              >
                <Play className="w-3.5 h-3.5" />
                <span>Test Confirmation</span>
              </button>
            </div>
          </div>

          {/* Volume Slider */}
          <div className="pt-2">
            <div className="flex items-center justify-between text-xs font-bold text-[#14213D] mb-2">
              <span className="flex items-center gap-2">
                <Sliders className="w-4 h-4 text-[#2563EB]" />
                Playback Volume Level
              </span>
              <span className="text-[#2563EB]">{volume}%</span>
            </div>
            <input
              type="range"
              min="10"
              max="100"
              value={volume}
              onChange={(e) => setVolume(Number(e.target.value))}
              className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-[#2563EB]"
            />
          </div>
        </div>

        {/* Section 2: Multi-Channel Alert Toggles */}
        <div className="bg-white rounded-2xl p-6 sm:p-8 border border-slate-200/80 shadow-soft space-y-5">
          <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
            <div className="w-10 h-10 rounded-xl bg-[#EAF2FF] flex items-center justify-center text-[#2563EB]">
              <BellRing className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#14213D]">
                Multi-Channel Dispatch Settings
              </h2>
              <p className="text-xs text-slate-500">
                Control how QueueLess delivers live queue updates.
              </p>
            </div>
          </div>

          <div className="divide-y divide-slate-100">
            <div className="py-4 flex items-center justify-between gap-4">
              <div>
                <h4 className="text-xs font-bold text-[#14213D]">
                  Pre-Call Approaching Alert (2 People Ahead)
                </h4>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Receive an early warning so you have time to walk toward the counter.
                </p>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={approachingAlert}
                  onChange={(e) => setApproachingAlert(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#2563EB]"></div>
              </label>
            </div>

            <div className="py-4 flex items-center justify-between gap-4">
              <div>
                <h4 className="text-xs font-bold text-[#14213D]">
                  Phone Alert Preferences ({phone || 'Not set'})
                </h4>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Keep mobile contact up to date for venue counter announcements.
                </p>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={smsAlerts}
                  onChange={(e) => setSmsAlerts(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#2563EB]"></div>
              </label>
            </div>

            <div className="py-4 flex items-center justify-between gap-4">
              <div>
                <h4 className="text-xs font-bold text-[#14213D]">
                  In-Browser Push Toasts
                </h4>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Display high-contrast visual toast popups when queue milestones change.
                </p>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={browserPush}
                  onChange={(e) => setBrowserPush(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#2563EB]"></div>
              </label>
            </div>

            <div className="py-4 flex items-center justify-between gap-4">
              <div>
                <h4 className="text-xs font-bold text-[#14213D]">
                  Extra-Large Token Accessibility View
                </h4>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Increases token number font size across tracker screens for improved readability.
                </p>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={largeTokens}
                  onChange={(e) => setLargeTokens(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#2563EB]"></div>
              </label>
            </div>
          </div>
        </div>

        {/* Save Action Card */}
        <div className="bg-white rounded-2xl p-6 sm:p-8 border border-slate-200/80 shadow-soft flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <img
              src={currentUser?.avatar || '/images/avatar-customer.jpg'}
              alt={fullName || 'Customer'}
              className="w-14 h-14 rounded-2xl object-cover ring-2 ring-[#2563EB]"
            />
            <div>
              <h3 className="text-sm font-bold text-[#14213D]">{fullName || currentUser?.name}</h3>
              <p className="text-xs text-slate-500">
                {currentUser?.email} {phone ? `• ${phone}` : ''}
              </p>
              <div className="flex items-center gap-1.5 mt-1">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#2563EB]" />
                <span className="text-[10px] text-[#2563EB] font-bold uppercase tracking-wide">
                  Verified Customer Session
                </span>
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="ql-btn-primary h-11 px-6 uppercase tracking-wider disabled:opacity-60"
          >
            {saving ? 'Saving...' : 'Save Profile & Settings'}
          </button>
        </div>
      </form>
    </CustomerSidebar>
  );
};
