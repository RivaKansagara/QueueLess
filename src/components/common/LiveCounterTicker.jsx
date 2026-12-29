import React, { useEffect, useState } from 'react';
import { Volume2, VolumeX, Sparkles, Radio } from 'lucide-react';
import { useQueue } from '../../context/QueueContext';
import { Link } from 'react-router-dom';
import { fetchLiveTickerApi } from '../../utils/apiClient';

export const LiveCounterTicker = () => {
  const { soundEnabled, toggleSound, businesses, activeToken } = useQueue();
  const [ticker, setTicker] = useState(null);

  useEffect(() => {
    fetchLiveTickerApi()
      .then((res) => {
        if (res?.ticker) setTicker(res.ticker);
      })
      .catch(() => {});
  }, [businesses]);

  const primaryBiz = businesses[0] || {
    name: ticker?.businessName || 'Apex Multi-Specialty Hospital',
    currentServing: ticker?.currentServing || 'QL-MED-100',
  };

  return (
    <div className="bg-[#14213D] text-white text-xs py-2 px-4 transition-colors relative z-40 border-b border-white/10">
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
        {/* Left: Live stream announcement */}
        <div className="flex items-center gap-2.5 overflow-hidden">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/10 text-[#EAF2FF] font-semibold text-[10px] tracking-wider border border-white/15 flex-shrink-0">
            <Radio className="w-3 h-3 text-[#EAF2FF]" />
            LIVE TICKER
          </span>
          <div className="truncate text-slate-200 text-[11px] sm:text-xs">
            <span className="font-semibold text-[#EAF2FF]">{primaryBiz.name}</span> is serving token{' '}
            <span className="bg-[#2563EB] text-white px-2 py-0.5 rounded font-mono font-bold">
              {primaryBiz.currentServing}
            </span>
            <span className="hidden md:inline text-slate-300 ml-2">
              • Live IST queue tracking across {businesses.length || ticker?.totalBusinesses || 6} verified venues
            </span>
          </div>
        </div>

        {/* Right: Sound toggle & Token Quick link */}
        <div className="flex items-center gap-3 flex-shrink-0">
          {activeToken &&
            ['Confirmed', 'Waiting', 'Near Turn', 'Serving'].includes(activeToken.status) && (
              <Link
                to={`/track?id=${activeToken.tokenCode || activeToken.id}`}
                className="hidden sm:inline-flex items-center gap-1.5 text-[11px] bg-white/10 hover:bg-white/20 px-2.5 py-1 rounded-full text-[#EAF2FF] transition-colors"
              >
                <Sparkles className="w-3 h-3 text-[#60A5FA]" />
                <span>Track My Token:</span>
                <strong className="font-mono text-white">
                  {activeToken.tokenCode || activeToken.id}
                </strong>
              </Link>
            )}

          <button
            onClick={toggleSound}
            title={soundEnabled ? 'Chime sound is enabled' : 'Chime sound is muted'}
            className="flex items-center gap-1.5 text-[11px] text-slate-200 hover:text-white transition-colors bg-white/10 hover:bg-white/15 px-2.5 py-1 rounded-full border border-white/10"
          >
            {soundEnabled ? (
              <>
                <Volume2 className="w-3.5 h-3.5 text-[#EAF2FF]" />
                <span className="hidden sm:inline">Audio On</span>
              </>
            ) : (
              <>
                <VolumeX className="w-3.5 h-3.5 text-slate-300" />
                <span className="hidden sm:inline">Audio Muted</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
