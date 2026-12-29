import React from 'react';
import { motion } from 'framer-motion';
import {
  Sparkles,
  Heart,
  Target,
  Shield,
  Users,
  Award,
  Globe2,
  Clock,
  ArrowRight,
  CheckCircle2,
} from 'lucide-react';
import { Link } from 'react-router-dom';

export const AboutPage = () => {
  const values = [
    {
      title: 'Time is Non-Renewable',
      desc: 'Every minute spent staring at a static plastic number in a waiting hall is a minute stolen from family, career, and wellbeing. We design to save every second.',
      accent: 'bg-[#EAF2FF] text-[#14213D]',
    },
    {
      title: 'Dignity & Accessibility',
      desc: 'Physical queues unfairly punish elderly citizens, parents with toddlers, and individuals with chronic conditions. Virtual tokens restore dignity and universal accessibility.',
      accent: 'bg-[#EAF2FF] text-[#2563EB]',
    },
    {
      title: 'Radical Transparency',
      desc: 'No mysterious delays or skipping lines. We show real queue positions, counter throughput, and dynamic countdowns so visitors are always in complete control.',
      accent: 'bg-[#EAF2FF] text-amber-900',
    },
    {
      title: 'Zero-App Friction',
      desc: 'A visitor should not have to download an 80MB mobile app just to see a clinic doctor or passport teller. Web-native access guarantees universal speed for everyone.',
      accent: 'bg-[#EAF2FF] text-rose-900',
    },
  ];

  const team = [
    {
      name: 'Dr. Evelyn Vance, MD',
      role: 'Co-Founder & Clinical Flow Director',
      bio: 'Former ER Medical Director passionate about removing hospital waiting room bottlenecks and patient stress.',
      img: '/images/avatar-admin.jpg',
    },
    {
      name: 'Marcus Wright',
      role: 'Head of Algorithmic Queuing Systems',
      bio: 'Ex-dispatch routing architect obsessed with multi-counter throughput and predictive queue load balancing.',
      img: '/images/avatar-marcus.jpg',
    },
    {
      name: 'Elena Rostova',
      role: 'VP of Product Design & Human Experience',
      bio: 'Pioneered accessible SaaS design systems for civic institutions, banking branches, and public wellness portals.',
      img: '/images/avatar-staff.jpg',
    },
    {
      name: 'Devon Patel',
      role: 'VP of Distributed Infrastructure',
      bio: 'Specialist in sub-10ms WebSocket real-time delivery and high-volume hardware beacon kiosk integrations.',
      img: '/images/avatar-devon.jpg',
    },
  ];

  return (
    <div className="min-h-screen bg-[#F7F9FC] py-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-20">
        {/* Hero Section */}
        <div className="flex flex-col lg:flex-row items-center gap-12 bg-white rounded-3xl p-8 sm:p-12 border border-slate-200 shadow-soft">
          <div className="lg:w-1/2 space-y-5">
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#EAF2FF] text-[#2563EB] text-xs font-bold uppercase tracking-wider border border-[#2563EB]/20">
              <Sparkles className="w-3.5 h-3.5 text-[#2563EB]" />
              Our Mission
            </span>
            <h1 className="text-3xl sm:text-5xl font-display font-black text-[#14213D] tracking-tight">
              Giving Humanity Back Its Most Precious Asset: Time.
            </h1>
            <p className="text-sm sm:text-base text-[#64748B] leading-relaxed">
              QueueLess was founded on a simple observation: modern society has put self-driving cars on streets and supercomputers in our pockets, yet millions of people still waste hours sitting in uncomfortable plastic chairs waiting for their number to be called.
            </p>
            <p className="text-sm sm:text-base text-[#64748B] leading-relaxed">
              We replace physical queues with smart virtual tokens, predictive wait times, and synthesized audio chimes so you can reclaim your day.
            </p>

            <div className="pt-2 flex flex-wrap gap-4">
              <Link
                to="/explore"
                className="px-6 py-3.5 rounded-2xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-bold uppercase tracking-wider shadow-soft transition-all"
              >
                Explore Partner Venues
              </Link>
              <Link
                to="/contact"
                className="px-6 py-3.5 rounded-2xl bg-[#F7F9FC] hover:bg-[#EAF2FF] text-[#14213D] text-xs font-bold uppercase tracking-wider border border-slate-200 transition-all"
              >
                Get in Touch
              </Link>
            </div>
          </div>

          <div className="lg:w-1/2 relative rounded-3xl overflow-hidden shadow-soft-lg w-full h-80 sm:h-96">
            <img
              src="/images/hospital-waiting.jpg"
              alt="QueueLess modern healthcare lobby"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0f192e]/80 via-transparent to-transparent"></div>
            <div className="absolute bottom-6 left-6 right-6 p-4 rounded-2xl bg-white/90 backdrop-blur-md border border-white/40">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#2563EB] block">
                    Zero Physical Waiting Rooms
                  </span>
                  <span className="text-sm font-bold text-[#14213D] block">
                    Metropolis Central Medical Campus
                  </span>
                </div>
                <span className="px-3 py-1 rounded-full bg-[#EAF2FF] text-[#14213D] text-xs font-bold">
                  98.7% Satisfaction
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Core Values */}
        <div className="space-y-8">
          <div className="text-center max-w-2xl mx-auto">
            <h2 className="text-2xl sm:text-3xl font-display font-black text-[#14213D]">
              Our Guiding Principles
            </h2>
            <p className="text-xs sm:text-sm text-[#64748B] mt-2">
              Every feature we ship in QueueLess is measured against our core philosophy.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {values.map((v) => (
              <div
                key={v.title}
                className="bg-white rounded-3xl p-8 border border-slate-200 shadow-soft space-y-3"
              >
                <span className={`inline-block px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${v.accent}`}>
                  Core Value
                </span>
                <h3 className="text-lg font-bold text-[#14213D]">
                  {v.title}
                </h3>
                <p className="text-xs sm:text-sm text-[#64748B] leading-relaxed">
                  {v.desc}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Leadership Team */}
        <div className="space-y-8">
          <div className="text-center max-w-2xl mx-auto">
            <h2 className="text-2xl sm:text-3xl font-display font-black text-[#14213D]">
              Meet the Innovators
            </h2>
            <p className="text-xs sm:text-sm text-[#64748B] mt-2">
              Senior engineers, clinicians, and product strategists redefining physical customer flow.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {team.map((member) => (
              <div
                key={member.name}
                className="bg-white rounded-3xl overflow-hidden border border-slate-200 shadow-soft group hover:shadow-soft-lg transition-all"
              >
                <div className="h-56 overflow-hidden">
                  <img
                    src={member.img}
                    alt={member.name}
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                </div>
                <div className="p-6 space-y-2">
                  <h3 className="text-base font-bold text-[#14213D]">
                    {member.name}
                  </h3>
                  <p className="text-xs font-bold text-[#2563EB]">
                    {member.role}
                  </p>
                  <p className="text-xs text-[#64748B] leading-relaxed pt-1">
                    {member.bio}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Bottom CTA */}
        <div className="bg-[#14213D] rounded-3xl p-8 sm:p-12 text-white shadow-soft-lg flex flex-col md:flex-row items-center justify-between gap-6">
          <div>
            <h3 className="text-2xl sm:text-3xl font-display font-black">
              Help your visitors skip the line.
            </h3>
            <p className="text-xs sm:text-sm text-white/80 mt-1">
              Start with a 14-day zero-risk trial for your clinic, branch, or salon.
            </p>
          </div>
          <Link
            to="/register-business"
            className="px-7 py-3.5 rounded-2xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-bold uppercase tracking-wider shadow-soft transition-all"
          >
            Register Your Venue
          </Link>
        </div>
      </div>
    </div>
  );
};
