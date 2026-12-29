import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Sparkles, ArrowRight, Clock, Users, Building } from 'lucide-react';
import { useQueue } from '../../context/QueueContext';

export const QuickTrackerWidget = () => {
  const [tokenInput, setTokenInput] = useState('');
  const navigate = useNavigate();
  const { setActiveTokenId, addToast, businesses } = useQueue();

  const handleTrackSubmit = (e) => {
    e.preventDefault();
    const cleanId = tokenInput.trim().toUpperCase();
    if (!cleanId) {
      addToast({
        title: 'Enter Token Number',
        message: 'Please provide a valid token ID like QL-MED-101.',
        type: 'warning',
      });
      return;
    }

    setActiveTokenId(cleanId);
    navigate(`/track?id=${cleanId}`);
  };

  const quickTokens = (businesses || []).slice(0, 3).map((b) => ({
    code: b.currentServing,
    label: `${b.name} (${b.currentQueueCount} in queue)`,
    wait: `${b.avgWaitMin} min`,
  }));

  return (
    <div className="max-w-5xl mx-auto px-4 -mt-10 sm:-mt-14 relative z-20">
      <div className="bg-white rounded-3xl shadow-soft-lg border border-gray-200/80 p-5 sm:p-7 backdrop-blur-md">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-gray-100">
          <div>
            <h3 className="text-base sm:text-lg font-bold text-[#285D4B] flex items-center gap-2">
              <Search className="w-4 h-4 text-[#63B995]" />
              <span>Track Your Live Queue or Check Venue Wait Times</span>
            </h3>
            <p className="text-xs text-[#718096] mt-0.5">
              Enter your token ID or select a service venue below to inspect live wait times in real time.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[11px] font-semibold text-emerald-800 bg-pastel-mint px-2.5 py-1 rounded-full border border-emerald-200">
              Live AI Wait Predictor Active
            </span>
          </div>
        </div>

        {/* Input Bar */}
        <form onSubmit={handleTrackSubmit} className="mt-4 flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-gray-400">
              <span className="font-mono text-xs font-bold text-[#63B995]">TOKEN #</span>
            </div>
            <input
              type="text"
              value={tokenInput}
              onChange={(e) => setTokenInput(e.target.value)}
              placeholder="e.g. QL-MED-112 or QL-BNK-214"
              className="w-full pl-24 pr-4 py-3.5 bg-gray-50/70 hover:bg-gray-50 focus:bg-white text-sm font-semibold text-[#263238] placeholder-gray-400 rounded-2xl border border-gray-200 focus:border-[#63B995] focus:ring-2 focus:ring-[#D9F2E6] outline-none transition-all uppercase tracking-wider font-mono"
            />
          </div>

          <button
            type="submit"
            className="bg-[#285D4B] hover:bg-[#1b3f33] text-white px-7 py-3.5 rounded-2xl text-xs font-bold tracking-wide shadow-sm hover:shadow-soft transition-all flex items-center justify-center gap-2"
          >
            <span>Track Live Token</span>
            <ArrowRight className="w-4 h-4 text-[#63B995]" />
          </button>
        </form>

        {/* Quick Live Venue Token Chips */}
        <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
          <span className="text-[11px] font-semibold text-[#718096]">Active venue tokens:</span>
          {quickTokens.map((item) => (
            <button
              key={item.code}
              type="button"
              onClick={() => {
                setActiveTokenId(item.code);
                navigate(`/track?id=${item.code}`);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-gray-50 hover:bg-pastel-mint/40 border border-gray-200 hover:border-emerald-200 text-[#285D4B] transition-all text-xs font-medium"
            >
              <span className="font-mono font-bold text-xs">{item.code}</span>
              <span className="text-[10px] text-gray-400">•</span>
              <span className="text-[11px] text-[#718096]">{item.label}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
