import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Zap } from 'lucide-react';

const HERO_SLIDES = [
  {
    id: 'hospital',
    src: '/images/hospital-waiting.jpg',
    alt: 'Modern hospital reception desk and bright waiting area interior',
    objectPosition: 'object-right-bottom sm:object-center',
  },
  {
    id: 'bank',
    src: '/images/bank-counter.jpg',
    alt: 'Professional bank interior and streamlined customer service counter',
    objectPosition: 'object-center',
  },
  {
    id: 'salon',
    src: '/images/salon-reception.jpg',
    alt: 'Modern salon reception and natural light styling interior',
    objectPosition: 'object-center',
  },
  {
    id: 'office',
    src: '/images/office-reception.jpg',
    alt: 'Corporate office reception and modern service corridor',
    objectPosition: 'object-center',
  },
];

const SLIDE_INTERVAL_MS = 4600;

export const HeroSection = ({ onOpenBooking }) => {
  const navigate = useNavigate();
  const shouldReduceMotion = useReducedMotion();
  const [currentIndex, setCurrentIndex] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % HERO_SLIDES.length);
    }, SLIDE_INTERVAL_MS);
    return () => clearInterval(timer);
  }, []);

  const handleLearnMore = () => {
    const aboutEl = document.getElementById('about-queueless');
    if (aboutEl) {
      aboutEl.scrollIntoView({ behavior: shouldReduceMotion ? 'auto' : 'smooth' });
    } else {
      navigate('/about');
    }
  };

  return (
    <section className="relative overflow-hidden bg-gradient-to-br from-[#FFFFFF] via-[#F6FAFF] to-[#EAF2FF] border-b border-slate-200/70">
      {/* Desktop Right-Side Full-Bleed Automatic Photograph Slider */}
      <div className="hidden lg:block absolute inset-y-0 right-0 w-[62%] overflow-hidden bg-[#14213D]">
        <AnimatePresence initial={false} mode="sync">
          <motion.div
            key={HERO_SLIDES[currentIndex].id}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: shouldReduceMotion ? 0.2 : 1.0, ease: 'easeInOut' }}
            className="absolute inset-0"
          >
            <motion.img
              src={HERO_SLIDES[currentIndex].src}
              alt={HERO_SLIDES[currentIndex].alt}
              initial={shouldReduceMotion ? false : { scale: 1.0, x: '0%', y: '0%' }}
              animate={
                shouldReduceMotion
                  ? { scale: 1 }
                  : {
                      scale: [1.0, 1.07, 1.015],
                      x: ['0%', '-1%', '0.4%'],
                      y: ['0%', '-0.5%', '0%'],
                    }
              }
              transition={
                shouldReduceMotion
                  ? { duration: 0.2 }
                  : {
                      duration: SLIDE_INTERVAL_MS / 1000,
                      ease: 'easeInOut',
                      times: [0, 0.65, 1],
                    }
              }
              className={`w-full h-full object-cover ${HERO_SLIDES[currentIndex].objectPosition} will-change-transform`}
            />
          </motion.div>
        </AnimatePresence>

        {/* Subtle bottom-right slide dot controls */}
        <div className="absolute bottom-5 right-6 z-20 flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-black/25 backdrop-blur-sm">
          {HERO_SLIDES.map((slide, idx) => (
            <button
              key={slide.id}
              type="button"
              onClick={() => setCurrentIndex(idx)}
              aria-label={`View slide ${idx + 1}`}
              className={`h-1.5 rounded-full transition-all duration-300 ${
                idx === currentIndex ? 'w-5 bg-white' : 'w-1.5 bg-white/55 hover:bg-white/80'
              }`}
            />
          ))}
        </div>
      </div>

      {/* Smooth Curved White / Light-Blue Left Backdrop Sweeping Over Right Photo (Desktop) */}
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        aria-hidden="true"
        className="hidden lg:block absolute inset-0 w-full h-full pointer-events-none z-10"
      >
        <defs>
          <linearGradient id="heroCurveWhite" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="58%" stopColor="#FAFCFF" />
            <stop offset="100%" stopColor="#EEF5FF" />
          </linearGradient>
        </defs>
        {/* Subtle outer pale-blue translucent accent wave */}
        <path
          d="M 0 0 L 60.5 0 C 46.5 28, 41.5 64, 51 100 L 0 100 Z"
          fill="#EAF2FF"
          fillOpacity="0.65"
        />
        {/* Crisp main white-to-light-blue sweeping curved panel */}
        <path
          d="M 0 0 L 58 0 C 43.5 27, 39.5 63, 48.5 100 L 0 100 Z"
          fill="url(#heroCurveWhite)"
        />
      </svg>

      {/* Main Container: Left Hero Content + Responsive Stacked Mobile Image */}
      <div className="relative z-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-10 sm:pt-14 sm:pb-14 lg:py-20 xl:py-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          {/* Left Side Content */}
          <div className="lg:col-span-5 text-center lg:text-left">
            {/* Small Light-Blue Badge */}
            <motion.div
              initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35 }}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#EAF2FF] text-[#2563EB] text-xs font-semibold shadow-xs mb-5"
            >
              <Zap className="w-3.5 h-3.5 text-[#2563EB] fill-[#2563EB]" />
              <span>Smart Queue Management</span>
            </motion.div>

            {/* Large QueueLess Heading */}
            <motion.h1
              initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: 0.05 }}
              className="text-5xl sm:text-6xl lg:text-[62px] xl:text-[68px] font-display font-extrabold tracking-tight leading-[1.04]"
            >
              <span className="text-[#14213D]">Queue</span>
              <span className="text-[#2563EB]">Less</span>
            </motion.h1>

            {/* Bold Tagline */}
            <motion.p
              initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: 0.09 }}
              className="text-xl sm:text-2xl lg:text-[26px] font-display font-bold text-[#14213D] mt-3 leading-snug"
            >
              Skip the Wait, Save Time!
            </motion.p>

            {/* Clean Supporting Description */}
            <motion.p
              initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: 0.13 }}
              className="text-sm sm:text-base text-slate-600 mt-3 max-w-md mx-auto lg:mx-0 leading-relaxed"
            >
              A smart and simple queue management system for hospitals, banks, salons and more.
            </motion.p>

            {/* Buttons: Get Started & Learn More */}
            <motion.div
              initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: 0.17 }}
              className="mt-7 flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-3.5"
            >
              <button
                type="button"
                onClick={() => {
                  if (onOpenBooking) onOpenBooking();
                  else navigate('/explore');
                }}
                className="w-full sm:w-auto h-11 px-7 rounded-full bg-[#14213D] hover:bg-[#2563EB] text-white font-semibold text-sm shadow-sm hover:shadow transition-all duration-200 active:scale-[0.98] inline-flex items-center justify-center gap-2 group"
              >
                <span>Get Started</span>
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
              </button>

              <button
                type="button"
                onClick={handleLearnMore}
                className="w-full sm:w-auto h-11 px-7 rounded-full bg-white hover:bg-[#EAF2FF]/70 text-[#14213D] font-semibold text-sm border border-slate-300 hover:border-[#2563EB]/40 shadow-xs transition-all duration-200 active:scale-[0.98] inline-flex items-center justify-center"
              >
                <span>Learn More</span>
              </button>
            </motion.div>
          </div>

          {/* Mobile & Tablet Responsive Stacked Image Slider (Hidden on lg+ where right full-bleed slider sits) */}
          <div className="lg:hidden mt-2">
            <div className="relative aspect-[16/10] sm:aspect-[16/9] w-full rounded-2xl overflow-hidden shadow-soft-md border border-slate-200 bg-[#14213D]">
              <AnimatePresence initial={false} mode="sync">
                <motion.div
                  key={HERO_SLIDES[currentIndex].id}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: shouldReduceMotion ? 0.2 : 0.9, ease: 'easeInOut' }}
                  className="absolute inset-0"
                >
                  <motion.img
                    src={HERO_SLIDES[currentIndex].src}
                    alt={HERO_SLIDES[currentIndex].alt}
                    initial={shouldReduceMotion ? false : { scale: 1.0 }}
                    animate={shouldReduceMotion ? { scale: 1 } : { scale: [1.0, 1.07, 1.015] }}
                    transition={
                      shouldReduceMotion
                        ? { duration: 0.2 }
                        : { duration: SLIDE_INTERVAL_MS / 1000, ease: 'easeInOut', times: [0, 0.65, 1] }
                    }
                    className="w-full h-full object-cover"
                  />
                </motion.div>
              </AnimatePresence>

              <div className="absolute bottom-3 right-3 z-20 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/30 backdrop-blur-sm">
                {HERO_SLIDES.map((slide, idx) => (
                  <button
                    key={slide.id}
                    type="button"
                    onClick={() => setCurrentIndex(idx)}
                    aria-label={`View slide ${idx + 1}`}
                    className={`h-1.5 rounded-full transition-all duration-300 ${
                      idx === currentIndex ? 'w-4 bg-white' : 'w-1.5 bg-white/55'
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
