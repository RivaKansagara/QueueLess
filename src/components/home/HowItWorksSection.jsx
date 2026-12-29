import React from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Sparkles, CheckCircle2 } from 'lucide-react';

export const HowItWorksSection = ({ onOpenBooking }) => {
  const navigate = useNavigate();

  const steps = [
    {
      step: '01',
      title: 'Select a Business',
      desc: 'Browse trusted hospitals, banks, salons, and office locations with live queue counts.',
      image: '/images/hospital-waiting.jpg',
    },
    {
      step: '02',
      title: 'Choose a Service',
      desc: 'Pick the specific department, consultation, teller service, or counter you need.',
      image: '/images/bank-counter.jpg',
    },
    {
      step: '03',
      title: 'Book a Digital Token',
      desc: 'Confirm your booking to generate a verified token pass with QR check-in code.',
      image: '/images/step-book.jpg',
    },
    {
      step: '04',
      title: 'Track Your Live Queue',
      desc: 'Monitor people ahead, active serving number, and estimated wait time from anywhere.',
      image: '/images/office-reception.jpg',
    },
    {
      step: '05',
      title: 'Get Served Without Waiting in Long Lines',
      desc: 'Receive an alert as your turn approaches and walk straight to your assigned counter.',
      image: '/images/step-relax.jpg',
    },
  ];

  return (
    <section id="how-it-works" className="py-20 bg-white relative border-b border-slate-200/70 overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="text-center max-w-2xl mx-auto mb-14">
          <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[#EAF2FF] text-[#2563EB] text-xs font-semibold uppercase tracking-wider mb-3">
            <Sparkles className="w-3.5 h-3.5 text-[#2563EB]" />
            How It Works
          </span>
          <h2 className="text-3xl sm:text-4xl font-display font-bold text-[#14213D] tracking-tight">
            From Booking to Service in 5 Simple Steps
          </h2>
          <p className="text-sm sm:text-base text-slate-600 mt-3 leading-relaxed">
            Reserve your spot in seconds and eliminate unnecessary physical waiting inside crowded lobbies.
          </p>
        </div>

        {/* 5 Steps Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-5">
          {steps.map((item, idx) => (
            <motion.div
              key={item.step}
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.15 }}
              transition={{ duration: 0.4, delay: idx * 0.05 }}
              className="bg-[#F7F9FC] rounded-2xl p-4 border border-slate-200/80 shadow-soft hover:shadow-soft-md hover:-translate-y-1 transition-all duration-200 flex flex-col justify-between group"
            >
              <div>
                <div className="relative aspect-[16/10] rounded-xl overflow-hidden mb-4 bg-slate-100">
                  <img
                    src={item.image}
                    alt={item.title}
                    className="w-full h-full object-cover transform group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="absolute top-2.5 right-2.5 w-8 h-8 rounded-lg bg-[#2563EB] text-white flex items-center justify-center font-bold text-xs shadow-sm">
                    {item.step}
                  </div>
                </div>

                <h3 className="text-sm font-display font-bold text-[#14213D] group-hover:text-[#2563EB] transition-colors leading-snug">
                  {item.title}
                </h3>
                <p className="text-xs text-slate-600 mt-2 leading-relaxed">
                  {item.desc}
                </p>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-200/70 flex items-center gap-1.5 text-[11px] font-semibold text-[#14213D]">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#2563EB] flex-shrink-0" />
                <span>Step {idx + 1} of 5</span>
              </div>
            </motion.div>
          ))}
        </div>

        {/* CTA Strip */}
        <div className="mt-12 p-6 sm:p-8 rounded-2xl bg-[#F7F9FC] border border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-6 shadow-soft">
          <div>
            <h4 className="text-lg font-bold text-[#14213D]">
              Average visitor saves 52 minutes per appointment.
            </h4>
            <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
              Experience seamless, touchless virtual queues right away.
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              if (onOpenBooking) onOpenBooking();
              else navigate('/explore');
            }}
            className="ql-btn-primary h-11 px-6 flex-shrink-0"
          >
            <span>Book Your Token Now</span>
            <ArrowRight className="w-4 h-4 text-[#EAF2FF]" />
          </button>
        </div>
      </div>
    </section>
  );
};
