import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronDown, Sparkles, MessageCircle } from 'lucide-react';
import { FAQ_ITEMS } from '../../data/faqData';
import { Link } from 'react-router-dom';

export const FAQSection = () => {
  const [openIndex, setOpenIndex] = useState(0);

  const toggleAccordion = (idx) => {
    setOpenIndex(openIndex === idx ? -1 : idx);
  };

  return (
    <section className="py-20 bg-white relative border-b border-slate-200/70 overflow-hidden">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-14">
          <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[#EAF2FF] text-[#2563EB] text-xs font-semibold uppercase tracking-wider mb-3">
            <Sparkles className="w-3.5 h-3.5 text-[#2563EB]" />
            Frequently Asked Questions
          </span>
          <h2 className="text-3xl sm:text-4xl font-display font-bold text-[#14213D] tracking-tight">
            Common Questions & Answers
          </h2>
          <p className="text-sm sm:text-base text-slate-600 mt-3">
            Everything you need to know about booking tokens, managing queues, and integrating your business.
          </p>
        </div>

        {/* Accordion Container */}
        <div className="space-y-3.5">
          {FAQ_ITEMS.map((item, idx) => {
            const isOpen = openIndex === idx;

            return (
              <div
                key={idx}
                className={`rounded-2xl border transition-all duration-200 overflow-hidden ${
                  isOpen
                    ? 'border-[#2563EB]/40 shadow-soft bg-white'
                    : 'border-slate-200/80 bg-[#F7F9FC] hover:border-slate-300'
                }`}
              >
                <button
                  onClick={() => toggleAccordion(idx)}
                  className="w-full text-left p-5 sm:p-6 flex items-center justify-between gap-4 focus:outline-none"
                >
                  <span className="text-sm sm:text-base font-bold text-[#14213D]">
                    {item.question}
                  </span>
                  <div
                    className={`w-8 h-8 rounded-xl flex items-center justify-center transition-all flex-shrink-0 ${
                      isOpen
                        ? 'bg-[#EAF2FF] text-[#2563EB] rotate-180'
                        : 'bg-white text-slate-400 border border-slate-200'
                    }`}
                  >
                    <ChevronDown className="w-4 h-4" />
                  </div>
                </button>

                <AnimatePresence>
                  {isOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.2 }}
                    >
                      <div className="px-5 sm:px-6 pb-6 pt-2 text-xs sm:text-sm text-slate-600 leading-relaxed border-t border-slate-100">
                        {item.answer}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>

        {/* Still have questions banner */}
        <div className="mt-12 p-6 rounded-2xl bg-[#F7F9FC] border border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-soft">
          <div>
            <h4 className="text-sm font-bold text-[#14213D]">Still have questions or need custom deployment?</h4>
            <p className="text-xs text-slate-600">Our solution team can demo QueueLess for your venue in 15 minutes.</p>
          </div>
          <Link
            to="/contact"
            className="ql-btn-primary h-10 px-5 flex-shrink-0"
          >
            <MessageCircle className="w-3.5 h-3.5 text-[#EAF2FF]" />
            <span>Contact Support</span>
          </Link>
        </div>
      </div>
    </section>
  );
};
