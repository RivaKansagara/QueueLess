import React from 'react';
import { X, Check, Sparkles } from 'lucide-react';

export const BenefitsSection = () => {
  const comparisons = [
    {
      old: 'Standing 45+ minutes in crowded, noisy waiting rooms',
      smart: 'Wait comfortably at a nearby cafe, office, or relax at home',
    },
    {
      old: 'Lost paper tickets and missing your turn accidentally',
      smart: 'Encrypted digital pass on your smartphone with live SMS alerts',
    },
    {
      old: 'Zero transparency into counter progression or unexpected delays',
      smart: 'Live queue position with exact estimated wait time countdown',
    },
    {
      old: 'Overloaded, stressed counter staff dealing with crowded lobbies',
      smart: 'Smooth, predictable visitor inflow with automated chime summons',
    },
    {
      old: 'Rigid paper sequence without ability to step away',
      smart: 'One-tap "Postpone 10 Mins" or schedule preferred timeslots',
    },
  ];

  return (
    <section className="py-20 bg-white relative border-b border-slate-200/70">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-14">
          <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[#EAF2FF] text-[#2563EB] text-xs font-semibold uppercase tracking-wider mb-3">
            <Sparkles className="w-3.5 h-3.5 text-[#2563EB]" />
            Customer Benefits
          </span>
          <h2 className="text-3xl sm:text-4xl font-display font-bold text-[#14213D] tracking-tight">
            The Smart Evolution of Waiting
          </h2>
          <p className="text-sm sm:text-base text-slate-600 mt-3">
            Compare the friction of traditional waiting halls with our modern, touchless digital token platform.
          </p>
        </div>

        {/* Side-by-Side Comparison Container */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-7">
          {/* Traditional Way */}
          <div className="bg-[#F7F9FC] rounded-2xl p-7 border border-slate-200/80 shadow-soft">
            <div className="flex items-center gap-3 pb-5 border-b border-slate-200/70">
              <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center font-bold border border-rose-200/70">
                <X className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-[#14213D]">Traditional Physical Queues</h3>
                <p className="text-xs text-slate-500">High friction, crowded lobbies, and lost productivity</p>
              </div>
            </div>

            <div className="mt-5 space-y-3">
              {comparisons.map((c, i) => (
                <div key={i} className="flex items-start gap-3 p-3.5 rounded-xl bg-white border border-rose-100">
                  <div className="w-5 h-5 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center flex-shrink-0 mt-0.5">
                    <X className="w-3 h-3 stroke-[2.5]" />
                  </div>
                  <p className="text-xs sm:text-sm text-slate-700 leading-relaxed font-medium">{c.old}</p>
                </div>
              ))}
            </div>
          </div>

          {/* QueueLess Smart Way */}
          <div className="bg-white rounded-2xl p-7 border-2 border-[#2563EB]/40 shadow-soft-md relative overflow-hidden">
            <div className="absolute top-0 right-0 bg-[#2563EB] text-white text-[10px] font-bold uppercase tracking-wider py-1.5 px-4 rounded-bl-xl">
              SMART QUEUELESS EXPERIENCE
            </div>

            <div className="flex items-center gap-3 pb-5 border-b border-slate-100">
              <div className="w-10 h-10 rounded-xl bg-[#EAF2FF] text-[#2563EB] flex items-center justify-center font-bold">
                <Check className="w-5 h-5 text-[#2563EB] stroke-[2.5]" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-[#14213D]">QueueLess Virtual System</h3>
                <p className="text-xs text-[#2563EB] font-semibold">Predictable, relaxed, and managed from your phone</p>
              </div>
            </div>

            <div className="mt-5 space-y-3">
              {comparisons.map((c, i) => (
                <div key={i} className="flex items-start gap-3 p-3.5 rounded-xl bg-[#F7F9FC] border border-[#2563EB]/15">
                  <div className="w-5 h-5 rounded-full bg-[#EAF2FF] text-[#2563EB] flex items-center justify-center flex-shrink-0 mt-0.5">
                    <Check className="w-3 h-3 stroke-[3] text-[#2563EB]" />
                  </div>
                  <p className="text-xs sm:text-sm font-semibold text-[#14213D] leading-relaxed">{c.smart}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
