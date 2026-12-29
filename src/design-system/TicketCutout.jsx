import React from 'react';

export const TicketCutout = ({ className = '' }) => {
  return (
    <div className={`relative h-4 bg-white flex items-center justify-between overflow-hidden ${className}`}>
      {/* Left notch */}
      <div className="w-5 h-5 rounded-full bg-[#F7F9FC] -ml-2.5 border-r border-gray-200 shadow-inner" />
      {/* Dashed perforation line */}
      <div className="flex-1 border-b-2 border-dashed border-gray-200 mx-2" />
      {/* Right notch */}
      <div className="w-5 h-5 rounded-full bg-[#F7F9FC] -mr-2.5 border-l border-gray-200 shadow-inner" />
    </div>
  );
};
