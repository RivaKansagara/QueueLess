import React from 'react';
import { PASTEL_PALETTE } from './tokens';

export const PastelBadge = ({
  children,
  variant = 'mint',
  size = 'md',
  hasDot = false,
  pulse = false,
  icon: Icon = null,
  className = '',
}) => {
  const palette = PASTEL_PALETTE[variant] || PASTEL_PALETTE.mint;

  const sizeClasses = {
    sm: 'text-[10px] px-2 py-0.5',
    md: 'text-xs px-2.5 py-1',
    lg: 'text-sm px-3.5 py-1.5 font-bold',
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 font-semibold rounded-full border transition-all duration-200 select-none ${
        palette.badge
      } ${sizeClasses[size] || sizeClasses.md} ${className}`}
    >
      {hasDot && (
        <span className="relative flex h-2 w-2">
          {pulse && (
            <span
              className="animate-ping absolute inline-flex h-full w-full rounded-full opacity-75"
              style={{ backgroundColor: palette.text }}
            />
          )}
          <span
            className="relative inline-flex rounded-full h-2 w-2"
            style={{ backgroundColor: palette.text }}
          />
        </span>
      )}
      {Icon && <Icon className="w-3.5 h-3.5 flex-shrink-0" />}
      <span>{children}</span>
    </span>
  );
};
