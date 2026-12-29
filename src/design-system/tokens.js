/**
 * QueueLess Design System Tokens
 * Comprehensive design tokens for consistent, colorful, and professional UI.
 */

export const PASTEL_PALETTE = {
  // Primary Pastel Family
  mint: {
    hex: '#D9F2E6',
    border: 'rgba(99, 185, 149, 0.35)',
    text: '#285D4B',
    hover: '#C2EAD7',
    badge: 'bg-[#D9F2E6] text-[#285D4B] border-[#63B995]/30',
    gradient: 'from-[#D9F2E6] to-white',
    label: 'Soft Mint Green',
    usage: 'Healthcare, verified tokens, primary actions, positive statuses',
  },
  lavender: {
    hex: '#E9E1F8',
    border: 'rgba(139, 92, 246, 0.30)',
    text: '#5B21B6',
    hover: '#DED3F5',
    badge: 'bg-[#E9E1F8] text-[#5B21B6] border-purple-200',
    gradient: 'from-[#E9E1F8] to-white',
    label: 'Pastel Lavender',
    usage: 'Banking & financial services, staff badges, VIP priority',
  },
  peach: {
    hex: '#FFE4D6',
    border: 'rgba(249, 115, 22, 0.30)',
    text: '#C2410C',
    hover: '#FFD4BF',
    badge: 'bg-[#FFE4D6] text-[#C2410C] border-orange-200',
    gradient: 'from-[#FFE4D6] to-white',
    label: 'Soft Peach',
    usage: 'Civic & government registries, alerts, queue warnings',
  },
  sky: {
    hex: '#DCEEFF',
    border: 'rgba(2, 132, 199, 0.30)',
    text: '#0369A1',
    hover: '#C7E4FF',
    badge: 'bg-[#DCEEFF] text-[#0369A1] border-sky-200',
    gradient: 'from-[#DCEEFF] to-white',
    label: 'Sky Blue',
    usage: 'Electronics, device support, diagnostics, digital pass actions',
  },
  pink: {
    hex: '#F9E0EB',
    border: 'rgba(219, 39, 119, 0.30)',
    text: '#BE185D',
    hover: '#F5CEDB',
    badge: 'bg-[#F9E0EB] text-[#BE185D] border-pink-200',
    gradient: 'from-[#F9E0EB] to-white',
    label: 'Pastel Pink',
    usage: 'Salons & wellness, personal grooming, celebratory states',
  },
  yellow: {
    hex: '#FFF2CC',
    border: 'rgba(217, 119, 6, 0.30)',
    text: '#B45309',
    hover: '#FFE8A3',
    badge: 'bg-[#FFF2CC] text-[#B45309] border-amber-200',
    gradient: 'from-[#FFF2CC] to-white',
    label: 'Soft Yellow',
    usage: 'Pathology labs, attention notices, fast track items',
  },
};

export const SUPPORTING_PALETTE = {
  primaryGreen: '#63B995',
  darkGreen: '#285D4B',
  darkerGreen: '#1b3f33',
  background: '#FAFBFC',
  white: '#FFFFFF',
  mainText: '#263238',
  secondaryText: '#718096',
  borderMuted: '#E2E8F0',
};

export const ANIMATION_VARIANTS = {
  fadeUp: {
    hidden: { opacity: 0, y: 24 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1] } },
  },
  scaleIn: {
    hidden: { opacity: 0, scale: 0.94 },
    visible: { opacity: 1, scale: 1, transition: { duration: 0.4, ease: [0.22, 1, 0.36, 1] } },
  },
  staggerContainer: {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.08,
      },
    },
  },
  floatingOrb: (duration = 6, delay = 0) => ({
    animate: {
      y: [0, -14, 0],
      rotate: [0, 4, 0],
      transition: {
        duration,
        repeat: Infinity,
        ease: 'easeInOut',
        delay,
      },
    },
  }),
};
