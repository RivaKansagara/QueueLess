import React from 'react';
import { motion } from 'framer-motion';
import {
  Sparkles,
  Ticket,
  Clock,
  BellRing,
  CheckCircle2,
  Cpu,
  Layers,
  ShieldCheck,
  Building,
  Smartphone,
  ArrowRight,
  QrCode,
  MapPin,
  Volume2,
} from 'lucide-react';
import { Link } from 'react-router-dom';

export const HowItWorksPage = () => {
  const steps = [
    {
      step: '01',
      title: 'Discover & Select a Business',
      desc: 'Browse verified hospitals, banks, salons, government offices, and service centers in your city. Check live queue lengths and estimated wait times before leaving home.',
      image: '/images/hospital-waiting.jpg',
      badge: 'Step 1: Explore',
      accent: 'bg-[#EAF2FF] text-[#14213D]',
    },
    {
      step: '02',
      title: 'Choose Service & Book Token',
      desc: 'Pick your precise consultation or transaction department (e.g., General Medicine, Cash Deposit, Hair Styling). Provide your details and generate a cryptographically signed digital token pass.',
      image: '/images/bank-counter.jpg',
      badge: 'Step 2: Reserve',
      accent: 'bg-[#EAF2FF] text-[#2563EB]',
    },
    {
      step: '03',
      title: 'Track Live Turn from Anywhere',
      desc: 'Watch your sequence progress in real-time. Feel free to grab a coffee, run errands, or relax. Our predictive engine updates wait minutes dynamically as counters serve visitors.',
      image: '/images/salon-reception.jpg',
      badge: 'Step 3: Relax',
      accent: 'bg-[#EAF2FF] text-amber-900',
    },
    {
      step: '04',
      title: 'Audio Chime Call & Touchless Check-In',
      desc: 'Receive melodic audio chimes and SMS alerts when you are next in line. Scan your QR pass at the entrance kiosk or step straight to your designated counter desk.',
      image: '/images/office-desk.jpg',
      badge: 'Step 4: Served',
      accent: 'bg-[#EAF2FF] text-rose-900',
    },
  ];

  const architectures = [
    {
      title: 'Predictive Wait Engine',
      desc: 'Our dynamic engine computes true wait time using historical service speed, active counters, and real-time counter throughput rather than naive slot estimations.',
      icon: Cpu,
      accent: 'bg-[#EAF2FF] text-[#14213D]',
    },
    {
      title: 'Web Audio Chimes & SMS Fallback',
      desc: 'Synthesized melodic tones play when your token is called. If your phone browser loses internet or goes to sleep, high-priority cellular SMS ensures you never miss your turn.',
      icon: BellRing,
      accent: 'bg-[#EAF2FF] text-[#2563EB]',
    },
    {
      title: 'Multi-Branch Counter Routing',
      desc: 'Smart load balancing automatically routes visitors to the quickest available teller or medical desk based on service complexity and staff expertise.',
      icon: Layers,
      accent: 'bg-[#EAF2FF] text-amber-900',
    },
    {
      title: 'Touchless Security & Privacy',
      desc: 'Tokens expire immediately after service completion. No sensitive health or financial data is exposed on public hall displays.',
      icon: ShieldCheck,
      accent: 'bg-[#EAF2FF] text-rose-900',
    },
  ];

  return (
    <div className="min-h-screen bg-[#F7F9FC] py-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-20">
        {/* Header Banner */}
        <div className="text-center max-w-3xl mx-auto">
          <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#EAF2FF] text-[#2563EB] text-xs font-bold uppercase tracking-wider mb-4 border border-[#2563EB]/20">
            <Sparkles className="w-3.5 h-3.5 text-[#2563EB]" />
            End-to-End Walkthrough
          </span>
          <h1 className="text-3xl sm:text-5xl font-display font-black text-[#14213D] tracking-tight">
            How QueueLess Powers Zero-Wait Experiences
          </h1>
          <p className="text-sm sm:text-base text-[#64748B] mt-4 leading-relaxed">
            Discover the seamless journey from discovering your local clinic or bank branch to hearing your melodic chime call at the service counter.
          </p>
        </div>

        {/* 4 Illustrated Steps with Real Photographs */}
        <div className="space-y-12">
          {steps.map((step, idx) => {
            const isEven = idx % 2 === 1;
            return (
              <div
                key={step.step}
                className={`flex flex-col ${
                  isEven ? 'lg:flex-row-reverse' : 'lg:flex-row'
                } items-center gap-8 lg:gap-12 bg-white rounded-3xl p-6 sm:p-10 border border-slate-200 shadow-soft`}
              >
                <div className="lg:w-1/2 relative group overflow-hidden rounded-2xl w-full h-72 sm:h-80">
                  <img
                    src={step.image}
                    alt={step.title}
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="absolute top-4 left-4">
                    <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider shadow-sm ${step.accent}`}>
                      {step.badge}
                    </span>
                  </div>
                </div>

                <div className="lg:w-1/2 space-y-4">
                  <span className="text-4xl sm:text-5xl font-mono font-black text-[#2563EB]/30">
                    {step.step}
                  </span>
                  <h2 className="text-2xl sm:text-3xl font-display font-black text-[#14213D]">
                    {step.title}
                  </h2>
                  <p className="text-sm sm:text-base text-[#64748B] leading-relaxed">
                    {step.desc}
                  </p>
                  <div className="pt-2">
                    <Link
                      to="/explore"
                      className="inline-flex items-center gap-2 text-xs font-bold text-[#2563EB] hover:text-[#1D4ED8] uppercase tracking-wider"
                    >
                      <span>Explore businesses in this flow</span>
                      <ArrowRight className="w-4 h-4" />
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* 4 Pillars Grid */}
        <div className="space-y-8">
          <div className="text-center max-w-2xl mx-auto">
            <h2 className="text-2xl sm:text-3xl font-display font-black text-[#14213D]">
              Under the Hood: Enterprise Architecture
            </h2>
            <p className="text-xs sm:text-sm text-[#64748B] mt-2">
              Built for 99.99% uptime, distributed counter synchronization, and zero physical bottlenecks.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {architectures.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="bg-white rounded-3xl p-8 border border-slate-200 shadow-soft flex items-start gap-5"
                >
                  <div className={`p-4 rounded-2xl ${item.accent} flex-shrink-0`}>
                    <Icon className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-[#14213D]">
                      {item.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-[#64748B] mt-2 leading-relaxed">
                      {item.desc}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* CTA Bar */}
        <div className="bg-gradient-to-r from-[#14213D] via-[#14213D] to-[#2563EB] rounded-3xl p-8 sm:p-12 text-white shadow-soft-lg flex flex-col md:flex-row items-center justify-between gap-6">
          <div>
            <h3 className="text-2xl sm:text-3xl font-display font-black">
              Ready to eliminate waiting at your venue?
            </h3>
            <p className="text-xs sm:text-sm text-white/80 mt-1 max-w-xl">
              Join 450+ hospitals, financial institutions, and service centers running on QueueLess today.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              to="/explore"
              className="px-6 py-3.5 rounded-2xl bg-white text-[#14213D] text-xs font-bold uppercase tracking-wider hover:bg-gray-100 transition-all shadow-sm"
            >
              Explore Businesses
            </Link>
            <Link
              to="/register-business"
              className="px-6 py-3.5 rounded-2xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-bold uppercase tracking-wider transition-all shadow-soft"
            >
              Register Your Business
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};
