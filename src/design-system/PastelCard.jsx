import React from 'react';
import { motion } from 'framer-motion';

export const PastelCard = ({
  children,
  header = null,
  pastel = 'mint', // 'mint', 'lavender', 'peach', 'sky', 'pink', 'yellow'
  hoverEffect = true,
  className = '',
}) => {
  const pastelHeaderBg = {
    mint: 'bg-gradient-to-r from-[#EAF2FF]/60 to-white border-b border-emerald-100',
    lavender: 'bg-gradient-to-r from-[#EAF2FF]/60 to-white border-b border-[#2563EB]/15',
    peach: 'bg-gradient-to-r from-[#EAF2FF]/60 to-white border-b border-orange-100',
    sky: 'bg-gradient-to-r from-[#EAF2FF]/60 to-white border-b border-sky-100',
    pink: 'bg-gradient-to-r from-[#EAF2FF]/60 to-white border-b border-pink-100',
    yellow: 'bg-gradient-to-r from-[#FFF2CC]/60 to-white border-b border-amber-100',
  };

  return (
    <motion.div
      whileHover={hoverEffect ? { y: -4, transition: { duration: 0.2 } } : {}}
      className={`bg-white rounded-3xl border border-gray-200/90 shadow-soft hover:shadow-soft-md transition-shadow overflow-hidden ${className}`}
    >
      {header && (
        <div className={`p-6 pb-4 ${pastelHeaderBg[pastel] || pastelHeaderBg.mint}`}>
          {header}
        </div>
      )}
      <div className="p-6">{children}</div>
    </motion.div>
  );
};
