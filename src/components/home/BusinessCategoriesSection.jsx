import React from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Sparkles,
} from 'lucide-react';
import { useQueue } from '../../context/QueueContext';

export const BusinessCategoriesSection = () => {
  const navigate = useNavigate();
  const { categories } = useQueue();

  return (
    <section id="explore-businesses" className="py-20 bg-[#F7F9FC] relative border-b border-slate-200/70">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="text-center max-w-2xl mx-auto mb-14">
          <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[#EAF2FF] text-[#2563EB] text-xs font-semibold uppercase tracking-wider mb-3">
            <Sparkles className="w-3.5 h-3.5 text-[#2563EB]" />
            Business Sectors
          </span>
          <h2 className="text-3xl sm:text-4xl font-display font-bold text-[#14213D] tracking-tight">
            Supported Business Categories
          </h2>
          <p className="text-sm sm:text-base text-slate-600 mt-3 leading-relaxed">
            From outpatient clinics to bank counters, salons, and office reception desks, book your digital token across trusted establishments.
          </p>
        </div>

        {/* Categories Grid with Real Photographs */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
          {categories.map((cat, idx) => (
            <motion.div
              key={cat.id}
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.4, delay: idx * 0.05 }}
              className="bg-white rounded-2xl overflow-hidden border border-slate-200/80 shadow-soft hover:shadow-soft-md hover:-translate-y-1 transition-all duration-200 flex flex-col justify-between group"
            >
              <div>
                {/* Real Photograph */}
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-100">
                  <img
                    src={cat.image}
                    alt={cat.name}
                    className="w-full h-full object-cover transform group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#14213D]/60 via-transparent to-black/10" />

                  <div className="absolute top-3.5 left-3.5">
                    <span className="px-3 py-1 rounded-full text-[11px] font-semibold bg-white/95 text-[#14213D] shadow-sm">
                      {cat.count}
                    </span>
                  </div>
                </div>

                {/* Content */}
                <div className="p-6 pb-4">
                  <h3 className="text-lg font-display font-bold text-[#14213D] group-hover:text-[#2563EB] transition-colors">
                    {cat.name}
                  </h3>
                  <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
                    {cat.description}
                  </p>
                </div>
              </div>

              {/* Bottom Explore Button */}
              <div className="p-6 pt-2">
                <button
                  onClick={() => navigate(`/explore?category=${cat.id}`)}
                  className="w-full h-11 px-4 rounded-xl bg-[#F7F9FC] hover:bg-[#2563EB] text-[#14213D] hover:text-white font-semibold text-xs tracking-wide transition-colors border border-slate-200 hover:border-[#2563EB] flex items-center justify-center gap-2"
                >
                  <span>Explore Venues</span>
                  <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                </button>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
};
