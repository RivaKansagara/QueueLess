import React from 'react';

export const AnnouncementMarquee = () => {
  const items = [
    'SMART QUEUE MANAGEMENT',
    'BOOK YOUR TOKEN ONLINE',
    'SAVE TIME',
    'SKIP THE WAIT',
    'LIVE QUEUE TRACKING',
    'REAL-TIME SMS & CHIME ALERTS',
    'SMART COUNTER MANAGEMENT',
    'TOUCHLESS QR CHECK-IN',
  ];

  return (
    <div className="bg-[#14213D] text-white py-3 overflow-hidden relative select-none border-y border-white/10">
      <div className="marquee-track flex items-center gap-8 whitespace-nowrap text-xs font-semibold tracking-widest uppercase">
        {[...items, ...items].map((text, idx) => (
          <div key={idx} className="flex items-center gap-4">
            <span className="text-white/95 hover:text-[#EAF2FF] transition-colors">{text}</span>
            <span className="w-1.5 h-1.5 rounded-full bg-[#2563EB]" />
          </div>
        ))}
      </div>
    </div>
  );
};
