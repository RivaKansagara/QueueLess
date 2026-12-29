import React from 'react';
import { motion } from 'framer-motion';
import { Star, Quote, Sparkles } from 'lucide-react';
import { PLATFORM_TESTIMONIALS } from '../../data/mockData';

export const TestimonialsSection = () => {
  return (
    <section className="py-20 bg-[#F7F9FC] relative border-b border-slate-200/70 overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="text-center max-w-2xl mx-auto mb-14">
          <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[#EAF2FF] text-[#2563EB] text-xs font-semibold uppercase tracking-wider mb-3">
            <Sparkles className="w-3.5 h-3.5 text-[#2563EB]" />
            Client Stories
          </span>
          <h2 className="text-3xl sm:text-4xl font-display font-bold text-[#14213D] tracking-tight">
            Trusted by Industry Leaders
          </h2>
          <p className="text-sm sm:text-base text-slate-600 mt-3">
            Read how virtual queue scheduling elevates patient, customer, and staff satisfaction.
          </p>
        </div>

        {/* Testimonials Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-7">
          {PLATFORM_TESTIMONIALS.map((rev, idx) => (
            <motion.div
              key={rev.name}
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.4, delay: idx * 0.06 }}
              className="bg-white rounded-2xl p-7 border border-slate-200/80 shadow-soft hover:shadow-soft-md hover:-translate-y-1 transition-all duration-200 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between mb-4">
                  <div className="flex text-amber-400">
                    {[...Array(rev.rating)].map((_, i) => (
                      <Star key={i} className="w-4 h-4 fill-amber-400" />
                    ))}
                  </div>
                  <span className="text-[10px] font-semibold uppercase tracking-wider bg-[#EAF2FF] px-2.5 py-1 rounded-full text-[#2563EB]">
                    {rev.sector}
                  </span>
                </div>

                <Quote className="w-7 h-7 text-[#EAF2FF] mb-2" />
                <p className="text-xs sm:text-sm text-slate-700 leading-relaxed italic">
                  "{rev.quote}"
                </p>
              </div>

              <div className="mt-6 pt-5 border-t border-slate-100 flex items-center gap-3.5">
                <img
                  src={rev.avatar}
                  alt={rev.name}
                  className="w-12 h-12 rounded-xl object-cover ring-2 ring-[#EAF2FF]"
                />
                <div>
                  <h4 className="text-xs font-bold text-[#14213D]">{rev.name}</h4>
                  <p className="text-[11px] text-slate-500">{rev.role}</p>
                  <p className="text-[11px] font-semibold text-[#2563EB] mt-0.5">{rev.company}</p>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
};
