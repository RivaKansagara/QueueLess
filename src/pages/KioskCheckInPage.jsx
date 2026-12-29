import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  QrCode,
  CheckCircle2,
  ArrowRight,
  RotateCcw,
  ArrowLeft,
  AlertCircle,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useQueue } from '../context/QueueContext';
import { playSuccessChime } from '../utils/audioChime';

const ACTIVE_STATUS_SET = new Set(['Confirmed', 'Waiting', 'Near Turn', 'Serving']);

export const KioskCheckInPage = () => {
  const { tokens, checkInToken, currentUser, addToast } = useQueue();
  const [inputVal, setInputVal] = useState('');
  const [checkedInToken, setCheckedInToken] = useState(null);
  const [isScanning, setIsScanning] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const eligibleTokens = tokens.filter(
    (t) => ACTIVE_STATUS_SET.has(t.status) && !t.checkedIn
  );

  const performRealQrValidation = async ({ qrToken, bookingId }) => {
    setErrorMsg('');
    setIsScanning(true);
    try {
      const verified = await checkInToken({ qrToken, bookingId });
      setCheckedInToken(verified);
      playSuccessChime();
    } catch (err) {
      setErrorMsg(err.message || 'QR verification failed.');
      addToast({
        title: 'Check-In Rejected',
        message: err.message || 'QR verification failed.',
        type: 'error',
      });
    } finally {
      setIsScanning(false);
    }
  };

  const handleSimulateScan = async () => {
    if (!currentUser) {
      setErrorMsg('Please sign in with your verified customer account to validate your QR pass.');
      return;
    }
    const target = eligibleTokens[0] || tokens.find((t) => ACTIVE_STATUS_SET.has(t.status));
    if (!target) {
      setErrorMsg('No active booking found in your account to scan.');
      return;
    }
    await performRealQrValidation({
      qrToken: target.qrCodeData,
      bookingId: target.id,
    });
  };

  const handleManualCheckIn = async (e) => {
    e.preventDefault();
    if (!currentUser) {
      setErrorMsg('Please sign in first to validate a booking QR code.');
      return;
    }
    const raw = inputVal.trim();
    if (!raw) {
      setErrorMsg('Please enter your Token Code or paste the signed QR token payload.');
      return;
    }

    const foundByCode = tokens.find(
      (t) => t.tokenCode?.toUpperCase() === raw.toUpperCase()
    );
    if (foundByCode) {
      await performRealQrValidation({
        qrToken: foundByCode.qrCodeData,
        bookingId: foundByCode.id,
      });
    } else {
      await performRealQrValidation({ qrToken: raw });
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F9FC] py-12 px-4 flex flex-col justify-between items-center relative">
      {/* Top Header */}
      <div className="w-full max-w-4xl flex items-center justify-between">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-xs font-bold text-[#14213D] hover:text-[#2563EB] transition-colors bg-white px-4 py-2 rounded-2xl border border-slate-200 shadow-soft"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Exit Kiosk Mode</span>
        </Link>

        <div className="flex items-center gap-2 bg-white px-4 py-2 rounded-2xl border border-slate-200 shadow-soft">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
          <span className="text-xs font-bold text-[#14213D]">
            Touchless QR Check-In Validator
          </span>
        </div>
      </div>

      {/* Main Kiosk Content */}
      <div className="w-full max-w-2xl my-auto">
        <AnimatePresence mode="wait">
          {!checkedInToken ? (
            <motion.div
              key="scan-view"
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="bg-white rounded-3xl p-8 sm:p-12 border border-slate-200 shadow-soft-lg text-center space-y-8"
            >
              <div>
                <span className="text-xs font-bold text-[#2563EB] bg-[#EAF2FF] px-3.5 py-1.5 rounded-full uppercase tracking-wider">
                  Self-Service Touchless Arrival
                </span>
                <h1 className="text-3xl sm:text-4xl font-display font-black text-[#14213D] mt-3">
                  QR Arrival Check-In
                </h1>
                <p className="text-xs sm:text-sm text-[#64748B] mt-2 max-w-md mx-auto">
                  Scan your signed QueueLess QR pass or enter your active token number to verify arrival one-time.
                </p>
              </div>

              {errorMsg && (
                <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700 flex items-center justify-center gap-2">
                  <AlertCircle className="w-4 h-4 flex-shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {/* QR Scanner Box */}
              <div className="relative max-w-xs mx-auto aspect-square bg-[#F7F9FC] rounded-3xl border-2 border-dashed border-[#2563EB]/40 flex flex-col items-center justify-center p-6 overflow-hidden">
                {isScanning && (
                  <motion.div
                    className="absolute inset-x-0 h-1 bg-gradient-to-r from-transparent via-[#2563EB] to-transparent shadow-glow-purple z-10"
                    animate={{ top: ['5%', '95%', '5%'] }}
                    transition={{ duration: 1.5, repeat: Infinity, ease: 'easeInOut' }}
                  />
                )}
                <QrCode
                  className={`w-24 h-24 transition-colors ${
                    isScanning ? 'text-[#2563EB]' : 'text-[#64748B]'
                  }`}
                />
                <span className="text-xs font-bold text-[#14213D] mt-3">
                  {isScanning ? 'Validating HMAC QR Pass...' : 'Align Signed QR Pass'}
                </span>
                <button
                  type="button"
                  onClick={handleSimulateScan}
                  disabled={isScanning}
                  className="mt-3 px-4 py-2 rounded-xl bg-white border border-slate-200 hover:bg-[#EAF2FF] text-[11px] font-bold text-[#2563EB] shadow-sm transition-all"
                >
                  {eligibleTokens[0]
                    ? `Verify Active Token (${eligibleTokens[0].tokenCode})`
                    : 'Scan My Active QR Pass'}
                </button>
              </div>

              {/* Manual Entry Divider */}
              <div className="flex items-center gap-3">
                <div className="flex-1 h-px bg-gray-200"></div>
                <span className="text-[11px] font-bold text-[#64748B] uppercase tracking-wider">
                  Or enter Token ID / Signed QR String
                </span>
                <div className="flex-1 h-px bg-gray-200"></div>
              </div>

              {/* Manual Form */}
              <form onSubmit={handleManualCheckIn} className="flex gap-2 max-w-md mx-auto">
                <input
                  type="text"
                  value={inputVal}
                  onChange={(e) => setInputVal(e.target.value)}
                  placeholder="Token code (e.g. QL-MED-101) or QLQR1..."
                  className="flex-1 px-4 py-3.5 bg-[#F7F9FC] border border-slate-200 rounded-2xl text-xs font-mono font-bold text-[#14213D] tracking-wider focus:border-[#2563EB] outline-none"
                />
                <button
                  type="submit"
                  disabled={isScanning}
                  className="px-6 py-3.5 rounded-2xl bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-60 text-white text-xs font-bold uppercase tracking-wider transition-all shadow-soft flex items-center gap-1.5"
                >
                  <span>Verify</span>
                  <ArrowRight className="w-4 h-4 text-[#EAF2FF]" />
                </button>
              </form>
            </motion.div>
          ) : (
            <motion.div
              key="success-view"
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="bg-white rounded-3xl p-8 sm:p-12 border border-slate-200 shadow-soft-lg text-center space-y-6"
            >
              <div className="w-20 h-20 rounded-3xl bg-[#EAF2FF] text-[#2563EB] flex items-center justify-center mx-auto ring-4 ring-[#2563EB]/20">
                <CheckCircle2 className="w-10 h-10" />
              </div>

              <div>
                <span className="text-xs font-bold text-emerald-700 bg-emerald-100 px-3 py-1 rounded-full uppercase tracking-wider">
                  One-Time Check-In Verified
                </span>
                <h2 className="text-2xl sm:text-3xl font-display font-black text-[#14213D] mt-2">
                  Welcome, {checkedInToken.customerName}!
                </h2>
                <p className="text-xs sm:text-sm text-[#64748B] mt-1">
                  You are checked in at {checkedInToken.businessName} ({checkedInToken.checkedInAtIST}).
                </p>
              </div>

              {/* Assigned Counter Card */}
              <div className="p-6 rounded-3xl bg-[#F7F9FC] border border-slate-200 max-w-sm mx-auto space-y-2">
                <span className="text-[10px] font-bold text-[#64748B] uppercase tracking-wider block">
                  Your Assigned Counter
                </span>
                <span className="text-3xl font-mono font-black text-[#2563EB] block">
                  {checkedInToken.counterNumber}
                </span>
                <span className="text-xs text-[#14213D] font-bold block">
                  Token: {checkedInToken.tokenCode}
                </span>
              </div>

              <button
                type="button"
                onClick={() => {
                  setCheckedInToken(null);
                  setInputVal('');
                  setErrorMsg('');
                }}
                className="px-6 py-3 rounded-2xl bg-[#14213D] hover:bg-[#0f192e] text-white text-xs font-bold uppercase tracking-wider transition-all flex items-center gap-2 mx-auto"
              >
                <RotateCcw className="w-4 h-4 text-[#EAF2FF]" />
                <span>Next Check-In</span>
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="text-center text-[11px] text-[#64748B]">
        Powered by <strong className="text-[#14213D]">QueueLess Verified QR Engine</strong>
      </div>
    </div>
  );
};
