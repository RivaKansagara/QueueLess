import React from 'react';
import { motion } from 'framer-motion';

export const FloatingShape = ({
  pastel = 'mint',
  size = 'w-64 h-64',
  top = 'top-10',
  left = 'left-10',
  delay = 0,
  duration = 7,
  className = '',
}) => {
  const colorMap = {
    mint: 'bg-[#EAF2FF]/50',
    lavender: 'bg-[#EAF2FF]/45',
    peach: 'bg-[#EAF2FF]/40',
    sky: 'bg-[#EAF2FF]/40',
    pink: 'bg-[#EAF2FF]/40',
    yellow: 'bg-[#FFF2CC]/40',
  };

  return (
    <motion.div
      animate={{
        y: [0, -18, 0],
        rotate: [0, 6, 0],
      }}
      transition={{
        duration,
        repeat: Infinity,
        ease: 'easeInOut',
        delay,
      }}
      className={`absolute ${size} ${top} ${left} rounded-full ${colorMap[pastel] || colorMap.mint} blur-3xl pointer-events-none -z-10 ${className}`}
    />
  );
};
