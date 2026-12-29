import React from 'react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import {
  Clock,
  Smartphone,
  Radio,
  Building2,
  Smile,
  Check,
  Sparkles,
  ArrowRight,
} from 'lucide-react';

export const WhyChooseSection = () => {
  const points = [
    {
      title: 'Less Physical Waiting',
      desc: 'Free visitors from congested, noisy lobbies. Arrive precisely when called instead of sitting in chairs for hours.',
      icon: Clock,
      stat: '74% Less Wait',
    },
    {
      title: 'Easy Online Booking',
      desc: 'No account setup hurdles or app downloads required. One-tap instant queue booking from any web browser.',
      icon: Smartphone,
      stat: '60-Sec Booking',
    },
    {
      title: 'Real-Time Queue Updates',
      desc: 'Live countdowns, SMS announcements, and audible chimes notify you when you are next in line.',
      icon: Radio,
      stat: 'Live Synchronization',
    },
    {
      title: 'Better Business Management',
      desc: 'Automate queue progression, reduce staff burnout, eliminate chaotic desk rushes, and analyze hourly throughput.',
      icon: Building2,
      stat: '42% Higher Efficiency',
    },
    {
      title: 'Improved Customer Experience',
      desc: 'Deliver a calm, modern, and transparent appointment journey that visitors and patients genuinely appreciate.',
      icon: Smile,
      stat: '99.4% CSAT Rating',
    },
  ];

  return (
    <section className="py-20 bg-[#F7F9FC] relative border-b border-slate-200/70 overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-14">
          <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[#EAF2FF] text-[#2563EB] text-xs font-semibold uppercase tracking-wider mb-3">
            <Sparkles className="w-3.5 h-3.5 text-[#2563EB]" />
            Clear Advantages
          </span>
          <h2 className="text-3xl sm:text-4xl font-display font-bold text-[#14213D] tracking-tight">
            Why Modern Businesses Choose QueueLess
          </h2>
          <p className="text-sm sm:text-base text-slate-600 mt-3">
            Replace outdated paper ticket dispensers and crowded waiting halls with an intelligent digital queue operating system.
          </p>
        </div>

        {/* Benefits Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
          {points.map((pt, idx) => {
            const Icon = pt.icon;
            return (
              <motion.div
                key={pt.title}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.4, delay: idx * 0.05 }}
                className="bg-white rounded-2xl p-7 border border-slate-200/80 shadow-soft hover:shadow-soft-md hover:-translate-y-1 transition-all duration-200 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-5">
                    <div className="w-11 h-11 rounded-xl bg-[#EAF2FF] text-[#2563EB] flex items-center justify-center">
                      <Icon className="w-5 h-5" />
                    </div>
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-[#14213D] bg-[#F7F9FC] px-2.5 py-1 rounded-full border border-slate-200">
                      {pt.stat}
                    </span>
                  </div>

                  <h3 className="text-lg font-display font-bold text-[#14213D] mb-2">
                    {pt.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                    {pt.desc}
                  </p>
                </div>

                <div className="mt-6 pt-4 border-t border-slate-100 flex items-center gap-1.5 text-xs font-semibold text-[#2563EB]">
                  <Check className="w-4 h-4 stroke-[2.5]" />
                  <span>Guaranteed outcome</span>
                </div>
              </motion.div>
            );
          })}

          {/* Quick CTA Card in Grid */}
          <div className="bg-[#14213D] rounded-2xl p-7 text-white flex flex-col justify-between shadow-soft-md">
            <div>
              <span className="px-3 py-1 rounded-full bg-white/10 text-[#EAF2FF] text-xs font-semibold uppercase tracking-wider">
                Instant Onboarding
              </span>
              <h3 className="text-2xl font-display font-bold text-white mt-4 leading-tight">
                Ready to transform your venue?
              </h3>
              <p className="text-xs sm:text-sm text-slate-300 mt-2 leading-relaxed">
                Join 450+ hospitals, banks, and civic agencies using QueueLess today. Zero hardware setup required.
              </p>
            </div>

            <div className="pt-6">
              <Link
                to="/register-business"
                className="w-full h-11 px-5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-semibold text-xs tracking-wider uppercase transition-colors flex items-center justify-center gap-2 shadow-sm"
              >
                <span>Register Business Free</span>
                <ArrowRight className="w-4 h-4 text-[#EAF2FF]" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
