import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Clock, Building2, Smile, ShieldCheck, TrendingUp, Users } from 'lucide-react';

export const LiveMetricsSection = () => {
  const [hoursSaved, setHoursSaved] = useState(1184200);

  // Live ticking counter effect
  useEffect(() => {
    const timer = setInterval(() => {
      setHoursSaved((prev) => prev + 1);
    }, 2800);
    return () => clearInterval(timer);
  }, []);

  const stats = [
    {
      label: 'Hours Reclaimed by Users',
      value: `${(hoursSaved / 1000000).toFixed(2)}M+`,
      subtext: 'Productive hours returned to citizens',
      icon: Clock,
      pastel: 'mint',
      bg: 'bg-pastel-mint/40',
      border: 'border-emerald-200',
      text: 'text-[#285D4B]',
    },
    {
      label: 'Partnered Smart Venues',
      value: '450+',
      subtext: 'Hospitals, banks & government centers',
      icon: Building2,
      pastel: 'lavender',
      bg: 'bg-pastel-lavender/40',
      border: 'border-purple-200',
      text: 'text-purple-900',
    },
    {
      label: 'Average Desk Wait Time',
      value: '11.4 min',
      subtext: 'Reduced from 48 minutes average',
      icon: TrendingUp,
      pastel: 'peach',
      bg: 'bg-pastel-peach/40',
      border: 'border-orange-200',
      text: 'text-orange-900',
    },
    {
      label: 'Visitor Satisfaction Score',
      value: '99.4%',
      subtext: 'Based on verified post-service ratings',
      icon: Smile,
      pastel: 'sky',
      bg: 'bg-pastel-sky/40',
      border: 'border-sky-200',
      text: 'text-sky-900',
    },
  ];

  return (
    <section className="py-20 bg-white border-b border-gray-100">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {stats.map((stat, idx) => {
            const Icon = stat.icon;
            return (
              <motion.div
                key={stat.label}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5, delay: idx * 0.1 }}
                className={`p-7 rounded-3xl ${stat.bg} border ${stat.border} shadow-soft flex flex-col justify-between`}
              >
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <span className="p-2.5 rounded-2xl bg-white shadow-sm">
                      <Icon className={`w-5 h-5 ${stat.text}`} />
                    </span>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#718096] bg-white/70 px-2.5 py-0.5 rounded-full">
                      Live Metric
                    </span>
                  </div>

                  <h3 className={`text-3xl sm:text-4xl font-display font-extrabold ${stat.text} tracking-tight`}>
                    {stat.value}
                  </h3>
                  <p className="text-xs font-bold text-[#263238] mt-2">
                    {stat.label}
                  </p>
                </div>

                <p className="text-[11px] text-[#718096] mt-4 pt-3 border-t border-black/5">
                  {stat.subtext}
                </p>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
