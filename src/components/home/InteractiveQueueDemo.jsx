import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Sparkles,
  Volume2,
  Play,
} from 'lucide-react';
import { useQueue } from '../../context/QueueContext';
import { chimePlayer } from '../../utils/audioChime';

export const InteractiveQueueDemo = () => {
  const { soundEnabled, toggleSound } = useQueue();
  const [demoStep, setDemoStep] = useState(0); // 0: 2 ahead, 1: 1 ahead, 2: next, 3: serving

  const token = {
    id: 'QL-MED-104',
    peopleAhead: demoStep === 0 ? 2 : demoStep === 1 ? 1 : 0,
    positionInQueue: demoStep === 0 ? 3 : demoStep === 1 ? 2 : 1,
    estimatedWaitMin: demoStep === 0 ? 15 : demoStep === 1 ? 8 : demoStep === 2 ? 2 : 0,
    status: demoStep === 3 ? 'serving' : 'waiting',
    counterNumber: 'Counter 3',
  };

  const handleAdvanceShowcase = () => {
    const next = (demoStep + 1) % 4;
    setDemoStep(next);
    if (soundEnabled) {
      if (next === 2) chimePlayer.playApproachingChime();
      else if (next === 3) chimePlayer.playTurnChime();
    }
  };

  return (
    <section className="py-20 bg-[#F7F9FC] relative overflow-hidden border-b border-slate-200/70">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[#EAF2FF] text-[#2563EB] text-xs font-semibold uppercase tracking-wider mb-3">
            <Sparkles className="w-3.5 h-3.5 text-[#2563EB]" />
            Live Queue Simulation
          </span>
          <h2 className="text-3xl sm:text-4xl font-display font-bold text-[#14213D] tracking-tight">
            See How the Virtual Queue Moves
          </h2>
          <p className="text-sm sm:text-base text-slate-600 mt-3">
            Click the simulator controls below to test live notifications, chime announcements, and queue position shifts in real time.
          </p>
        </div>

        {/* Simulator Box */}
        <div className="bg-white rounded-2xl p-6 sm:p-10 border border-slate-200/80 shadow-soft-md">
          {/* Top Controls Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-100">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#EAF2FF] flex items-center justify-center text-[#2563EB] font-bold text-sm">
                QL
              </div>
              <div>
                <h4 className="text-base font-bold text-[#14213D]">
                  Simulation Chamber: Counter 3 (Apex Clinic)
                </h4>
                <p className="text-xs text-slate-500">
                  Active token: <span className="font-mono font-bold text-[#2563EB]">{token.id || token.tokenCode}</span>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={toggleSound}
                className="h-9 px-3.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-[#14213D] hover:text-[#2563EB] hover:bg-[#EAF2FF]/60 flex items-center gap-1.5 transition-colors"
              >
                <Volume2 className={`w-3.5 h-3.5 ${soundEnabled ? 'text-[#2563EB]' : 'text-slate-400'}`} />
                <span>{soundEnabled ? 'Chime Active' : 'Chime Muted'}</span>
              </button>
            </div>
          </div>

          {/* Visual Queue Walkway */}
          <div className="py-8">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-4 text-center">
              Real-time Queue State & Progression
            </div>

            <div className="relative flex flex-col md:flex-row items-center justify-between gap-4 p-6 bg-[#F7F9FC] rounded-2xl border border-slate-200/80">
              {/* Counter Booth */}
              <div className="flex flex-col items-center p-4 rounded-xl bg-white border border-slate-200 min-w-[130px] shadow-sm">
                <div className="w-12 h-12 rounded-xl bg-[#14213D] text-white flex items-center justify-center font-bold text-sm mb-2">
                  C-3
                </div>
                <span className="text-xs font-bold text-[#14213D]">Doctor Counter 3</span>
                <span className="text-[10px] text-[#2563EB] font-semibold bg-[#EAF2FF] px-2.5 py-0.5 rounded-full mt-1">
                  Open Desk
                </span>
              </div>

              {/* Animated Queue Line */}
              <div className="flex-1 w-full flex flex-col items-center justify-center px-4">
                <div className="w-full flex items-center justify-around py-4">
                  {/* Spot 1: Serving */}
                  <div className="flex flex-col items-center">
                    <motion.div
                      animate={{ scale: [1, 1.06, 1] }}
                      transition={{ duration: 2, repeat: Infinity }}
                      className={`w-10 h-10 rounded-full flex items-center justify-center text-xs font-bold shadow-sm ${
                        token.status === 'serving'
                          ? 'bg-[#2563EB] text-white ring-4 ring-[#EAF2FF]'
                          : 'bg-[#EAF2FF] text-[#14213D]'
                      }`}
                    >
                      {token.status === 'serving' ? 'YOU' : 'P1'}
                    </motion.div>
                    <span className="text-[10px] font-semibold text-slate-500 mt-1.5">Now Serving</span>
                  </div>

                  <div className="w-8 h-0.5 border-t border-dashed border-slate-300"></div>

                  {/* Spot 2: Next */}
                  <div className="flex flex-col items-center">
                    <div
                      className={`w-10 h-10 rounded-full flex items-center justify-center text-xs font-bold shadow-sm ${
                        token.peopleAhead === 0 && token.status !== 'serving'
                          ? 'bg-[#2563EB] text-white ring-4 ring-[#EAF2FF]'
                          : token.peopleAhead === 1
                          ? 'bg-[#EAF2FF] text-[#2563EB] border border-[#2563EB]/30'
                          : 'bg-white border border-slate-200 text-slate-600'
                      }`}
                    >
                      {token.peopleAhead === 0 && token.status !== 'serving' ? 'YOU' : 'P2'}
                    </div>
                    <span className="text-[10px] font-semibold text-slate-500 mt-1.5">Next in Line</span>
                  </div>

                  <div className="w-8 h-0.5 border-t border-dashed border-slate-300"></div>

                  {/* Spot 3 */}
                  <div className="flex flex-col items-center">
                    <div
                      className={`w-10 h-10 rounded-full flex items-center justify-center text-xs font-bold shadow-sm ${
                        token.peopleAhead === 2
                          ? 'bg-[#14213D] text-white ring-4 ring-[#EAF2FF]'
                          : 'bg-white border border-slate-200 text-slate-600'
                      }`}
                    >
                      {token.peopleAhead === 2 ? 'YOU' : 'P3'}
                    </div>
                    <span className="text-[10px] font-semibold text-slate-500 mt-1.5">Waiting</span>
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="w-full max-w-md bg-slate-200/80 h-2.5 rounded-full overflow-hidden mt-2">
                  <motion.div
                    className="bg-[#2563EB] h-full rounded-full"
                    animate={{
                      width:
                        token.status === 'serving'
                          ? '100%'
                          : token.peopleAhead === 0
                          ? '75%'
                          : token.peopleAhead === 1
                          ? '50%'
                          : '25%',
                    }}
                    transition={{ duration: 0.45 }}
                  />
                </div>
              </div>

              {/* Status readout */}
              <div className="p-4 rounded-xl bg-white border border-slate-200 min-w-[160px] text-center shadow-sm">
                <span className="text-[10px] uppercase font-semibold text-slate-500 block">
                  Current Status
                </span>
                <span className={`text-sm font-bold block mt-0.5 ${
                  token.status === 'serving' ? 'text-[#2563EB]' : 'text-[#14213D]'
                }`}>
                  {token.status === 'serving'
                    ? 'Proceed to Counter!'
                    : token.peopleAhead === 0
                    ? 'Get Ready (Next)'
                    : `${token.peopleAhead} Ahead (~${token.estimatedWaitMin}m)`}
                </span>
                <span className="text-[10px] text-slate-500 block mt-1">
                  Position #{token.positionInQueue || 1}
                </span>
              </div>
            </div>
          </div>

          {/* Action Trigger Row */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-6 border-t border-slate-100">
            <div className="text-xs text-slate-600 text-center sm:text-left">
              Click below to call the next token, play the turn chime, and watch the sequence advance.
            </div>

            <button
              onClick={handleAdvanceShowcase}
              className="ql-btn-primary h-11 px-6 flex-shrink-0"
            >
              <Play className="w-4 h-4 fill-current text-[#EAF2FF]" />
              <span>Simulate Next Turn in Queue</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
