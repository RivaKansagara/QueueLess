import React from 'react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { Sparkles, Check } from 'lucide-react';
import {
  BookingIllustration,
  TrackingIllustration,
  QrCheckInIllustration,
  NotificationsIllustration,
  MultiBusinessIllustration,
  AnalyticsIllustration,
} from './FeatureIllustrations';

export const FeaturesSection = () => {
  const features = [
    {
      id: 'booking',
      title: 'Online Token Booking',
      desc: 'Reserve a digital token and preferred time slot from anywhere. Select your service desk and counter effortlessly.',
      badge: 'Easy Booking',
      badgeClass: 'bg-[#DBEAFE] text-[#2563EB] border border-[#2563EB]/20',
      actionText: 'Book Now',
      to: '/explore',
      Illustration: BookingIllustration,
    },
    {
      id: 'tracking',
      title: 'Live Queue Tracking',
      desc: 'Track your live queue position, people ahead, currently serving token, and estimated waiting time in real time.',
      badge: 'Real-Time',
      badgeClass: 'bg-[#F8FAFC] text-[#172554] border border-[#DBEAFE]',
      actionText: 'View Live Queue',
      to: '/track',
      Illustration: TrackingIllustration,
    },
    {
      id: 'qr',
      title: 'QR Code Check-in',
      desc: 'Quick and touchless arrival check-in using your signed digital QR ticket pass at any venue counter.',
      badge: 'Secure Access',
      badgeClass: 'bg-[#DBEAFE]/70 text-[#172554] border border-[#2563EB]/20',
      actionText: 'Scan QR',
      to: '/kiosk',
      Illustration: QrCheckInIllustration,
    },
    {
      id: 'alerts',
      title: 'Smart Notifications',
      desc: 'Receive instant in-app alerts, web push notifications, and pleasant chimes when your turn is approaching.',
      badge: 'Stay Updated',
      badgeClass: 'bg-[#DBEAFE] text-[#2563EB] border border-[#2563EB]/20',
      actionText: 'Get Notified',
      to: '/user/dashboard',
      Illustration: NotificationsIllustration,
    },
    {
      id: 'multibiz',
      title: 'Multi-Business Management',
      desc: 'A flexible queue management platform supporting hospitals, banks, salons, civic offices, and service centers.',
      badge: 'Multi-Platform',
      badgeClass: 'bg-[#F8FAFC] text-[#172554] border border-[#DBEAFE]',
      actionText: 'Manage Businesses',
      to: '/admin/dashboard',
      Illustration: MultiBusinessIllustration,
    },
    {
      id: 'analytics',
      title: 'Analytics Dashboard',
      desc: 'Track daily bookings, hourly inflow, average wait reductions, counter efficiency, and peak performance hours.',
      badge: 'Insights',
      badgeClass: 'bg-[#DBEAFE]/70 text-[#172554] border border-[#2563EB]/20',
      actionText: 'View Reports',
      to: '/admin/dashboard',
      Illustration: AnalyticsIllustration,
    },
  ];

  return (
    <section
      id="features"
      className="py-20 bg-[#F8FAFC] relative border-b border-slate-200/80"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header matching QueueLess Blue, Navy Blue & White brand identity */}
        <div className="text-center max-w-2xl mx-auto mb-14">
          <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#DBEAFE] text-[#2563EB] border border-[#2563EB]/20 text-xs font-semibold tracking-wide mb-3.5 shadow-sm">
            <Sparkles className="w-3.5 h-3.5 text-[#2563EB]" />
            <span>Powerful Features</span>
          </span>

          <h2 className="text-3xl sm:text-4xl font-display font-bold text-[#172554] tracking-tight">
            <span className="text-[#2563EB]">QueueLess</span> Key Features
          </h2>

          <p className="text-sm sm:text-base text-slate-600 mt-3 leading-relaxed">
            A smart queue management solution for a smoother, faster and better experience.
          </p>

          <div className="w-12 h-1 rounded-full bg-[#2563EB] mx-auto mt-4" />
        </div>

        {/* 6 Illustration-Based Feature Cards Grid (3 desktop, 2 tablet, 1 mobile) */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {features.map((feat, idx) => {
            const Illustration = feat.Illustration;
            return (
              <motion.div
                key={feat.id}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.15 }}
                transition={{ duration: 0.38, delay: idx * 0.05 }}
                className="h-full"
              >
                <Link
                  to={feat.to}
                  className="group h-full bg-white rounded-2xl p-5 sm:p-6 border border-[#DBEAFE] shadow-[0_4px_18px_-4px_rgba(23,37,84,0.07)] hover:shadow-[0_14px_28px_-6px_rgba(37,99,235,0.16)] hover:border-[#2563EB]/45 hover:-translate-y-1 transition-all duration-200 flex flex-col min-[420px]:flex-row items-center gap-4 sm:gap-5 text-left"
                >
                  {/* Left: Large Illustration Container */}
                  <div className="w-28 h-28 sm:w-32 sm:h-32 lg:w-[114px] lg:h-[114px] xl:w-32 xl:h-32 flex-shrink-0 flex items-center justify-center transform group-hover:scale-[1.04] transition-transform duration-300">
                    <Illustration />
                  </div>

                  {/* Right: Badge, Title, Description & Check Action Link */}
                  <div className="flex-1 min-w-0 flex flex-col justify-between h-full text-center min-[420px]:text-left">
                    <div>
                      <span
                        className={`inline-block text-[11px] font-semibold px-2.5 py-0.5 rounded-full mb-2 ${feat.badgeClass}`}
                      >
                        {feat.badge}
                      </span>

                      <h3 className="text-base sm:text-[17px] font-display font-bold text-[#172554] group-hover:text-[#2563EB] transition-colors leading-snug">
                        {feat.title}
                      </h3>

                      <p className="text-xs sm:text-[13px] text-slate-600 mt-1.5 leading-relaxed">
                        {feat.desc}
                      </p>
                    </div>

                    <div className="mt-3.5 pt-2.5 border-t border-[#DBEAFE]/80 inline-flex items-center justify-center min-[420px]:justify-start gap-2 text-xs font-semibold text-[#2563EB] group-hover:text-[#172554] transition-colors">
                      <span className="w-4 h-4 rounded-full bg-[#DBEAFE] text-[#2563EB] flex items-center justify-center flex-shrink-0 group-hover:bg-[#2563EB] group-hover:text-white transition-colors">
                        <Check className="w-2.5 h-2.5 stroke-[3]" />
                      </span>
                      <span>{feat.actionText}</span>
                    </div>
                  </div>
                </Link>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
