import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Building2, Users, Ticket, TrendingDown } from 'lucide-react';

export const StatisticsSection = () => {
  const [tokenCounter, setTokenCounter] = useState(3892100);

  useEffect(() => {
    const timer = setInterval(() => {
      setTokenCounter((prev) => prev + 1);
    }, 2400);
    return () => clearInterval(timer);
  }, []);

  const stats = [
    {
      id: 'businesses',
      label: 'Registered Businesses',
      value: '450+',
      subtext: 'Hospitals, banks, salons & civic centers',
      icon: Building2,
    },
    {
      id: 'customers',
      label: 'Customers Served',
      value: '1.2M+',
      subtext: 'Happy citizens who avoided physical queues',
      icon: Users,
    },
    {
      id: 'tokens',
      label: 'Tokens Booked Online',
      value: `${(tokenCounter / 1000000).toFixed(2)}M+`,
      subtext: 'Real-time live queue sequence entries',
      icon: Ticket,
    },
    {
      id: 'saved',
      label: 'Average Wait Time Saved',
      value: '74%',
      subtext: 'Reduced from 52 mins to 13.5 mins average',
      icon: TrendingDown,
    },
  ];

  return (
    <section className="py-16 bg-white border-b border-slate-200/70 relative">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {stats.map((item, idx) => {
            const Icon = item.icon;
            return (
              <motion.div
                key={item.id}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.4, delay: idx * 0.06 }}
                className="p-6 rounded-2xl bg-[#F7F9FC] border border-slate-200/80 shadow-soft hover:shadow-soft-md hover:-translate-y-1 transition-all duration-200 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <span className="w-11 h-11 rounded-xl bg-[#EAF2FF] flex items-center justify-center text-[#2563EB]">
                      <Icon className="w-5 h-5" />
                    </span>
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-[#14213D] bg-white px-2.5 py-1 rounded-full border border-slate-200">
                      Verified
                    </span>
                  </div>

                  <h3 className="text-3xl sm:text-4xl font-display font-bold text-[#14213D] tracking-tight">
                    {item.value}
                  </h3>
                  <p className="text-xs font-semibold text-[#14213D] mt-1.5">
                    {item.label}
                  </p>
                </div>

                <p className="text-[11px] text-slate-500 mt-4 pt-3 border-t border-slate-200/70">
                  {item.subtext}
                </p>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
