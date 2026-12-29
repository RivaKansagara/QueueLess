import React from 'react';
import { motion } from 'framer-motion';
import {
  Share2,
  Printer,
  Sparkles,
  ArrowRight,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useNavigate } from 'react-router-dom';
import { useQueue } from '../../context/QueueContext';

export const DigitalTicketPass = ({ token, onClose }) => {
  const navigate = useNavigate();
  const { setActiveTokenId, addToast } = useQueue();

  if (!token) return null;

  const displayCode = token.tokenCode || token.id;

  const handlePrint = () => {
    window.print();
  };

  const handleShare = () => {
    const shareUrl = window.location.origin + `/track?id=${displayCode}`;
    if (navigator.share) {
      navigator
        .share({
          title: `QueueLess Token: ${displayCode}`,
          text: `My virtual queue token for ${token.serviceName}. Estimated wait: ${token.estimatedWaitMin} mins.`,
          url: shareUrl,
        })
        .catch(() => {});
    } else {
      navigator.clipboard.writeText(shareUrl);
      addToast({
        title: 'Link Copied',
        message: 'Shareable token link copied to clipboard.',
        type: 'info',
      });
    }
  };

  const handleTrackDirect = () => {
    setActiveTokenId(displayCode);
    if (onClose) onClose();
    navigate(`/track?id=${displayCode}`);
  };

  return (
    <div className="w-full max-w-md mx-auto">
      {/* The Printable Digital Pass Card */}
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="bg-white rounded-3xl shadow-ticket border border-slate-200 overflow-hidden"
      >
        {/* Pass Top Banner */}
        <div className="bg-gradient-to-r from-[#EAF2FF] via-[#F7F9FC] to-[#EAF2FF] p-6 pb-5 relative border-b border-slate-100">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white text-[#14213D] text-[11px] font-bold shadow-sm border border-slate-200/70">
              <Sparkles className="w-3 h-3 text-[#2563EB]" />
              {token.bookingType === 'scheduled' ? 'SCHEDULED TOKEN' : 'WALK-IN TOKEN'}
            </span>
            <span className="text-xs font-mono font-bold text-[#2563EB] bg-white px-2.5 py-0.5 rounded-lg border border-[#2563EB]/25">
              {token.checkedIn ? 'QR CHECKED-IN' : (token.status || 'CONFIRMED').toUpperCase()}
            </span>
          </div>

          <div className="mt-4 flex items-baseline justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Token Identifier
              </p>
              <h2 className="text-4xl font-mono font-black text-[#14213D] tracking-tight">
                {displayCode}
              </h2>
            </div>
            <div className="text-right">
              <span className="text-[10px] font-bold text-slate-500 uppercase block">
                Assigned Counter
              </span>
              <span className="text-base font-extrabold text-[#14213D] bg-white px-3 py-1 rounded-xl shadow-sm border border-slate-200 inline-block mt-0.5">
                {token.counterNumber || 'Counter 1'}
              </span>
            </div>
          </div>
        </div>

        {/* Notches */}
        <div className="relative h-4 bg-white flex items-center justify-between">
          <div className="w-6 h-6 rounded-full bg-[#F7F9FC] -ml-3 border-r border-slate-200"></div>
          <div className="flex-1 border-b-2 border-dashed border-slate-200 mx-3"></div>
          <div className="w-6 h-6 rounded-full bg-[#F7F9FC] -mr-3 border-l border-slate-200"></div>
        </div>

        {/* Pass Details */}
        <div className="p-6 pt-3 space-y-4">
          {/* Service & Venue */}
          <div className="p-3.5 rounded-2xl bg-[#F7F9FC] border border-slate-200/70 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <h4 className="text-sm font-bold text-[#14213D] leading-tight truncate">
                {token.businessName}
              </h4>
              <p className="text-xs text-slate-500 mt-0.5 truncate">
                Service: <span className="font-semibold text-slate-800">{token.serviceName}</span>
              </p>
            </div>
            {token.feeFormatted && (
              <span className="text-xs font-mono font-bold text-[#2563EB] bg-white px-2.5 py-1 rounded-lg border border-slate-200 flex-shrink-0">
                {token.feeFormatted}
              </span>
            )}
          </div>

          {/* Visitor & Wait metrics */}
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="p-3 rounded-xl bg-[#F7F9FC] border border-slate-200/70">
              <span className="text-[10px] text-slate-500 uppercase font-bold block">
                Visitor Name
              </span>
              <span className="font-bold text-slate-800 block mt-0.5 truncate">
                {token.customerName}
              </span>
            </div>

            <div className="p-3 rounded-xl bg-[#F7F9FC] border border-slate-200/70">
              <span className="text-[10px] text-slate-500 uppercase font-bold block">
                Estimated Wait
              </span>
              <span className="font-extrabold text-[#2563EB] block mt-0.5">
                ~{token.estimatedWaitMin || 0} minutes
              </span>
            </div>

            <div className="p-3 rounded-xl bg-[#F7F9FC] border border-slate-200/70">
              <span className="text-[10px] text-slate-500 uppercase font-bold block">
                Booking / Slot (IST)
              </span>
              <span className="font-semibold text-slate-800 block mt-0.5">
                {token.bookingDate ? `${token.bookingDate} • ` : ''}
                {token.slotTime || 'Walk-in Queue (Live)'}
              </span>
            </div>

            <div className="p-3 rounded-xl bg-[#F7F9FC] border border-slate-200/70">
              <span className="text-[10px] text-slate-500 uppercase font-bold block">
                Queue Position
              </span>
              <span className="font-extrabold text-[#14213D] block mt-0.5">
                #{token.positionInQueue || 1} ({token.peopleAhead || 0} ahead)
              </span>
            </div>
          </div>

          {/* Touchless QR Code */}
          <div className="p-4 rounded-2xl bg-[#F7F9FC] border border-slate-200 flex flex-col items-center justify-center">
            <div className="p-2.5 bg-white rounded-2xl shadow-sm border border-slate-200">
              <QRCodeSVG
                value={token.qrCodeData || displayCode}
                size={120}
                level="H"
                fgColor="#14213D"
              />
            </div>
            <p className="text-[11px] font-bold text-[#14213D] mt-2 tracking-wide">
              {token.checkedIn ? `Checked in (${token.checkedInAtIST || 'Verified'})` : 'Scan at Entrance Kiosk'}
            </p>
            <p className="text-[10px] text-slate-500">
              Signed one-time verification pass (zero personal data embedded)
            </p>
          </div>

          {/* Action Row */}
          <div className="flex items-center gap-2 pt-1">
            <button
              onClick={handleTrackDirect}
              className="flex-1 h-11 px-4 rounded-xl bg-[#14213D] hover:bg-[#0f192e] text-white font-semibold text-xs shadow-sm transition-all flex items-center justify-center gap-2"
            >
              <span>Track Live Queue</span>
              <ArrowRight className="w-3.5 h-3.5 text-[#EAF2FF]" />
            </button>

            <button
              onClick={handleShare}
              title="Share Pass"
              className="h-11 w-11 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 transition-colors flex items-center justify-center"
            >
              <Share2 className="w-4 h-4" />
            </button>

            <button
              onClick={handlePrint}
              title="Print Pass"
              className="h-11 w-11 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 transition-colors flex items-center justify-center"
            >
              <Printer className="w-4 h-4" />
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
};
