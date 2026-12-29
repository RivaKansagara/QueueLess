import React from 'react';
import { motion } from 'framer-motion';

export const PastelButton = ({
  children,
  onClick,
  variant = 'primary', // 'primary', 'mint', 'lavender', 'peach', 'sky', 'outline', 'ghost'
  size = 'md', // 'sm', 'md', 'lg'
  icon: Icon = null,
  iconRight: IconRight = null,
  disabled = false,
  loading = false,
  type = 'button',
  fullWidth = false,
  className = '',
}) => {
  const baseClasses =
    'inline-flex items-center justify-center font-bold tracking-wide rounded-2xl transition-all duration-200 select-none cursor-pointer focus:outline-none';

  const sizeClasses = {
    sm: 'text-xs px-3.5 py-2 gap-1.5',
    md: 'text-xs px-5 py-3 gap-2',
    lg: 'text-sm px-7 py-3.5 gap-2.5',
  };

  const variantClasses = {
    primary:
      'bg-[#14213D] hover:bg-[#1D4ED8] text-white shadow-soft hover:shadow-soft-md border border-[#14213D]',
    mint:
      'bg-[#EAF2FF] hover:bg-[#c2ead7] text-[#14213D] border border-[#2563EB]/40 shadow-sm hover:shadow-soft',
    lavender:
      'bg-[#EAF2FF] hover:bg-[#ded3f5] text-[#5B21B6] border border-[#2563EB]/25 shadow-sm hover:shadow-soft',
    peach:
      'bg-[#EAF2FF] hover:bg-[#ffd4bf] text-[#C2410C] border border-orange-200 shadow-sm hover:shadow-soft',
    sky:
      'bg-[#EAF2FF] hover:bg-[#c7e4ff] text-[#0369A1] border border-sky-200 shadow-sm hover:shadow-soft',
    outline:
      'bg-white hover:bg-gray-50 text-[#14213D] border border-gray-200 hover:border-gray-300 shadow-soft',
    ghost:
      'bg-transparent hover:bg-gray-100 text-[#263238] border border-transparent',
  };

  return (
    <motion.button
      type={type}
      onClick={onClick}
      disabled={disabled || loading}
      whileHover={disabled || loading ? {} : { scale: 1.02 }}
      whileTap={disabled || loading ? {} : { scale: 0.98 }}
      className={`${baseClasses} ${sizeClasses[size] || sizeClasses.md} ${
        variantClasses[variant] || variantClasses.primary
      } ${fullWidth ? 'w-full' : ''} ${
        disabled || loading ? 'opacity-60 cursor-not-allowed' : ''
      } ${className}`}
    >
      {loading ? (
        <span className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
      ) : (
        <>
          {Icon && <Icon className="w-4 h-4 flex-shrink-0" />}
          <span>{children}</span>
          {IconRight && <IconRight className="w-4 h-4 flex-shrink-0" />}
        </>
      )}
    </motion.button>
  );
};
