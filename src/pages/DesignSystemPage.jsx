import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Sparkles,
  Ticket,
  Clock,
  CheckCircle2,
  AlertCircle,
  Copy,
  Check,
  HeartPulse,
  Landmark,
  Building2,
  Laptop,
  ArrowRight,
  Shield,
  Layers,
} from 'lucide-react';
import { PASTEL_PALETTE, SUPPORTING_PALETTE } from '../design-system/tokens';
import { PastelBadge } from '../design-system/PastelBadge';
import { PastelButton } from '../design-system/PastelButton';
import { PastelCard } from '../design-system/PastelCard';
import { TicketCutout } from '../design-system/TicketCutout';
import { useQueue } from '../context/QueueContext';

export const DesignSystemPage = () => {
  const { addToast } = useQueue();
  const [copiedHex, setCopiedHex] = useState(null);

  const copyToClipboard = (hex) => {
    navigator.clipboard.writeText(hex);
    setCopiedHex(hex);
    addToast({
      title: 'Color Hex Copied',
      message: `${hex} copied to clipboard!`,
      type: 'info',
    });
    setTimeout(() => setCopiedHex(null), 2000);
  };

  return (
    <div className="min-h-screen bg-[#F7F9FC] py-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
        {/* Header */}
        <div className="text-center max-w-3xl mx-auto">
          <PastelBadge variant="mint" hasDot pulse className="mb-3">
            QueueLess Design Identity v2.0
          </PastelBadge>
          <h1 className="text-4xl sm:text-5xl font-display font-extrabold text-[#14213D] tracking-tight">
            Pastel Design System & Tokens
          </h1>
          <p className="text-sm sm:text-base text-[#718096] mt-4 leading-relaxed">
            A cohesive, accessible, and colorful palette crafted to bring calm, trust, and clarity to high-stress queuing environments.
          </p>
        </div>

        {/* 1. Color Palette Tokens */}
        <div className="bg-white rounded-3xl p-8 sm:p-10 border border-gray-200/80 shadow-soft space-y-8">
          <div>
            <h2 className="text-2xl font-bold text-[#14213D] flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-[#2563EB]" />
              <span>Primary Pastel Palette</span>
            </h2>
            <p className="text-xs text-[#718096] mt-1">
              Click any color card to copy its hexadecimal code.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {Object.entries(PASTEL_PALETTE).map(([key, item]) => (
              <motion.div
                key={key}
                whileHover={{ y: -4 }}
                onClick={() => copyToClipboard(item.hex)}
                className="p-5 rounded-2xl border border-gray-200 cursor-pointer shadow-sm hover:shadow-soft transition-all"
              >
                <div
                  className="h-24 rounded-xl mb-4 flex items-end p-3 justify-between shadow-inner"
                  style={{ backgroundColor: item.hex }}
                >
                  <span
                    className="text-xs font-mono font-bold px-2 py-0.5 rounded-md bg-white/80"
                    style={{ color: item.text }}
                  >
                    {item.hex}
                  </span>
                  <button className="p-1.5 rounded-lg bg-white/80 text-gray-700 hover:bg-white shadow-sm">
                    {copiedHex === item.hex ? (
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-bold text-gray-800">{item.label}</h4>
                    <span className="text-[10px] font-mono text-gray-400 capitalize">{key}</span>
                  </div>
                  <p className="text-xs text-[#718096] leading-relaxed">{item.usage}</p>
                </div>
              </motion.div>
            ))}
          </div>

          {/* Supporting Shades */}
          <div className="pt-6 border-t border-gray-100">
            <h3 className="text-sm font-bold text-[#14213D] uppercase tracking-wider mb-4">
              Supporting Foundation Colors
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
              {Object.entries(SUPPORTING_PALETTE).map(([name, hex]) => (
                <div
                  key={name}
                  onClick={() => copyToClipboard(hex)}
                  className="p-3 bg-gray-50 rounded-xl border border-gray-200/80 cursor-pointer hover:bg-gray-100 transition-colors"
                >
                  <div
                    className="w-full h-8 rounded-lg mb-2 border border-black/5"
                    style={{ backgroundColor: hex }}
                  />
                  <span className="text-[10px] font-bold text-gray-700 block truncate capitalize">
                    {name}
                  </span>
                  <span className="text-[10px] font-mono text-gray-400">{hex}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* 2. Badge & Status System */}
        <div className="bg-white rounded-3xl p-8 sm:p-10 border border-gray-200/80 shadow-soft space-y-6">
          <div>
            <h2 className="text-2xl font-bold text-[#14213D]">Pastel Badges & Status Indicators</h2>
            <p className="text-xs text-[#718096] mt-1">
              Harmonious category chips, verification indicators, and live animated queue states.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <PastelBadge variant="mint" hasDot pulse>
              Healthcare • Now Serving
            </PastelBadge>
            <PastelBadge variant="lavender" hasDot>
              Premier Banking • Priority
            </PastelBadge>
            <PastelBadge variant="peach" hasDot>
              Civic Desk • 10m Wait
            </PastelBadge>
            <PastelBadge variant="sky" hasDot>
              Tech Lounge • 3 Ahead
            </PastelBadge>
            <PastelBadge variant="pink" hasDot>
              Wellness Spa • Reserved
            </PastelBadge>
            <PastelBadge variant="yellow" hasDot>
              Diagnostic Lab • Fast Track
            </PastelBadge>
          </div>

          <div className="flex flex-wrap gap-2 pt-2">
            <PastelBadge variant="mint" size="sm">Small Tag</PastelBadge>
            <PastelBadge variant="lavender" size="md">Medium Tag</PastelBadge>
            <PastelBadge variant="peach" size="lg">Large Heading Tag</PastelBadge>
          </div>
        </div>

        {/* 3. Interactive Buttons */}
        <div className="bg-white rounded-3xl p-8 sm:p-10 border border-gray-200/80 shadow-soft space-y-6">
          <div>
            <h2 className="text-2xl font-bold text-[#14213D]">Button Variants & Micro-Interactions</h2>
            <p className="text-xs text-[#718096] mt-1">
              Elevated hover states with subtle scale easing and touch feedback.
            </p>
          </div>

          <div className="flex flex-wrap gap-4">
            <PastelButton variant="primary" iconRight={ArrowRight}>
              Primary Button
            </PastelButton>
            <PastelButton variant="mint" icon={Ticket}>
              Mint Accent
            </PastelButton>
            <PastelButton variant="lavender">
              Lavender Action
            </PastelButton>
            <PastelButton variant="peach">
              Peach Action
            </PastelButton>
            <PastelButton variant="sky">
              Sky Blue Action
            </PastelButton>
            <PastelButton variant="outline">
              White Outline
            </PastelButton>
            <PastelButton variant="primary" loading>
              Loading State
            </PastelButton>
          </div>
        </div>

        {/* 4. Ticket Cutout Component */}
        <div className="bg-white rounded-3xl p-8 sm:p-10 border border-gray-200/80 shadow-soft space-y-6">
          <div>
            <h2 className="text-2xl font-bold text-[#14213D]">Ticket Cutout & Perforation</h2>
            <p className="text-xs text-[#718096] mt-1">
              Authentic punched digital pass edges with perforated center divider.
            </p>
          </div>

          <div className="max-w-md mx-auto bg-gray-50 rounded-3xl border border-gray-200 overflow-hidden shadow-ticket">
            <div className="p-6 bg-gradient-to-r from-pastel-mint to-white">
              <span className="text-[11px] font-mono font-bold text-[#14213D] uppercase">SAMPLE PASS</span>
              <h3 className="font-mono text-3xl font-black text-[#14213D] mt-1">QL-MED-112</h3>
            </div>
            <TicketCutout />
            <div className="p-6 bg-white space-y-2">
              <p className="text-xs text-[#718096]">Apex Multi-Specialty Hospital • Counter 3</p>
              <PastelBadge variant="mint" hasDot pulse size="sm">Live Verified</PastelBadge>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
