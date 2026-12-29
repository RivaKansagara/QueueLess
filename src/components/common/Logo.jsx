import React from 'react';
import { Link } from 'react-router-dom';

export const Logo = ({
  size = 'normal',
  showTagline = false,
  iconOnly = false,
  variant = 'light',
  className = '',
}) => {
  const isLarge = size === 'large';
  const isSmall = size === 'small';

  const imgSrc = iconOnly
    ? '/assets/queueless-icon.png'
    : variant === 'dark'
    ? '/assets/queueless-logo-white.png'
    : '/assets/queueless-logo.png';

  const sizeClass = iconOnly
    ? isLarge
      ? 'h-11 w-11'
      : isSmall
      ? 'h-8 w-8'
      : 'h-9 w-9'
    : isLarge
    ? 'h-10 sm:h-11 w-auto'
    : isSmall
    ? 'h-7 sm:h-8 w-auto'
    : 'h-8 sm:h-9 w-auto';

  const isCentered = className.includes('justify-center') || className.includes('items-center');

  return (
    <Link
      to="/"
      className={`inline-flex flex-col justify-center ${
        isCentered ? 'items-center' : 'items-start'
      } group select-none ${className}`}
    >
      <img
        src={imgSrc}
        alt="QueueLess"
        className={`${sizeClass} max-w-full object-contain flex-shrink-0 transition-transform duration-200 group-hover:scale-[1.02]`}
      />
      {showTagline && (
        <span
          className={`text-[11px] font-medium mt-1.5 tracking-wide ${
            variant === 'dark' ? 'text-slate-300' : 'text-slate-500'
          }`}
        >
          Your Turn, Without the Wait.
        </span>
      )}
    </Link>
  );
};
