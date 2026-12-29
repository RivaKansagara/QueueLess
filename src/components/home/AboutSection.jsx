import React from 'react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { CheckCircle2, ArrowRight, Clock, ShieldCheck } from 'lucide-react';

export const AboutSection = () => {
  const highlights = [
    {
      title: 'Zero Crowded Waiting Lobbies',
      desc: 'Visitors reserve their spot online and arrive only moments before being summoned.',
    },
    {
      title: 'Multi-Counter Smart Routing',
      desc: 'Automatically balance outpatient desks, bank tellers, salon chairs, and office counters.',
    },
    {
      title: 'Real-Time Live Notifications',
      desc: 'Transparent queue positions, live countdowns, and subtle audio chime alerts keep everyone informed.',
    },
  ];

  return (
    <section id="about-queueless" className="py-20 bg-white border-b border-slate-200/70">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Left Real Photographic Visual */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.45 }}
            className="lg:col-span-6 relative"
          >
            <div className="relative rounded-3xl overflow-hidden aspect-[16/11] shadow-soft-md border border-slate-200/80 group bg-slate-100">
              <img
                src="/images/hospital-reception.jpg"
                alt="Calm modern hospital reception desk powered by virtual queues"
                className="w-full h-full object-cover transform group-hover:scale-105 transition-transform duration-700"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#14213D]/80 via-[#14213D]/20 to-transparent" />

              <div className="absolute bottom-5 left-5 right-5 flex flex-wrap items-center justify-between gap-3">
                <div className="bg-white/95 backdrop-blur-md rounded-2xl px-4 py-3 shadow-sm border border-white/60 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#EAF2FF] text-[#2563EB] flex items-center justify-center flex-shrink-0">
                    <Clock className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-[#14213D]">52 Mins Reclaimed</p>
                    <p className="text-[11px] text-slate-500">Average time saved per visit</p>
                  </div>
                </div>

                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#14213D]/85 backdrop-blur-sm text-white text-xs font-semibold border border-white/15">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#60A5FA]" />
                  <span>99.98% Uptime</span>
                </span>
              </div>
            </div>
          </motion.div>

          {/* Right Copy */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.45, delay: 0.08 }}
            className="lg:col-span-6 space-y-5"
          >
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[#EAF2FF] text-[#2563EB] text-xs font-semibold uppercase tracking-wider">
              About QueueLess
            </span>

            <h2 className="text-3xl sm:text-4xl font-display font-bold text-[#14213D] tracking-tight leading-tight">
              Transforming Physical Waiting Lines into{' '}
              <span className="text-[#2563EB]">Calm Digital Queues</span>
            </h2>

            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              QueueLess is a modern virtual queue booking platform built for service businesses and visitors alike. Instead of crowding inside lobbies holding paper slips, visitors issue digital tokens from any device and track their turn in real time.
            </p>

            <div className="space-y-3.5 pt-2">
              {highlights.map((item) => (
                <div
                  key={item.title}
                  className="flex items-start gap-3 p-3.5 rounded-2xl bg-[#F7F9FC] border border-slate-200/80"
                >
                  <CheckCircle2 className="w-5 h-5 text-[#2563EB] flex-shrink-0 mt-0.5" />
                  <div>
                    <h3 className="text-sm font-bold text-[#14213D]">{item.title}</h3>
                    <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">{item.desc}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="pt-2">
              <Link
                to="/about"
                className="ql-btn-secondary h-11 px-6 inline-flex items-center gap-2 group"
              >
                <span>Read Our Full Story</span>
                <ArrowRight className="w-4 h-4 text-[#2563EB] transition-transform group-hover:translate-x-1" />
              </Link>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
};
