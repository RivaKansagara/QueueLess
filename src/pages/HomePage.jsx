import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueue } from '../context/QueueContext';
import { HeroSection } from '../components/home/HeroSection';
import { AnnouncementMarquee } from '../components/home/AnnouncementMarquee';
import { AboutSection } from '../components/home/AboutSection';
import { StatisticsSection } from '../components/home/StatisticsSection';
import { BusinessCategoriesSection } from '../components/home/BusinessCategoriesSection';
import { HowItWorksSection } from '../components/home/HowItWorksSection';
import { FeaturesSection } from '../components/home/FeaturesSection';
import { WhyChooseSection } from '../components/home/WhyChooseSection';
import { TestimonialsSection } from '../components/home/TestimonialsSection';
import { FAQSection } from '../components/home/FAQSection';
import { InteractiveQueueDemo } from '../components/home/InteractiveQueueDemo';
import { BenefitsSection } from '../components/home/BenefitsSection';
import { ContactSection } from '../components/home/ContactSection';
import { BookingModal } from '../components/booking/BookingModal';
import { Ticket, ArrowRight, Building2, Sparkles } from 'lucide-react';

export const HomePage = () => {
  const navigate = useNavigate();
  const {
    currentUser,
    businesses,
    savePendingBooking,
    getPendingBooking,
    clearPendingBooking,
    addToast,
  } = useQueue();
  const [bookingModalOpen, setBookingModalOpen] = useState(false);
  const [selectedBusiness, setSelectedBusiness] = useState(null);

  // Resume pending booking on login return
  useEffect(() => {
    const pending = getPendingBooking();
    if (currentUser && pending && pending.openBooking && !bookingModalOpen) {
      const target = businesses.find((b) => b.id === pending.businessId) || businesses[0];
      setSelectedBusiness(target);
      setBookingModalOpen(true);
    }
  }, [currentUser, businesses, bookingModalOpen, getPendingBooking]);

  const handleOpenBooking = (biz = null) => {
    if (!currentUser) {
      savePendingBooking({
        businessId: biz?.id,
        returnUrl: '/',
        openBooking: true,
      });
      addToast({
        title: 'Sign In to Book',
        message: 'Please sign in or verify with mobile OTP to reserve your digital token.',
        type: 'info',
      });
      navigate('/login?redirect=booking');
      return;
    }
    setSelectedBusiness(biz);
    setBookingModalOpen(true);
  };

  return (
    <div className="min-h-screen bg-white">
      {/* 1. Hero Section */}
      <HeroSection onOpenBooking={() => handleOpenBooking(null)} />

      {/* 2. Announcement Marquee */}
      <AnnouncementMarquee />

      {/* 3. About QueueLess Section */}
      <AboutSection />

      {/* 4. Statistics Section */}
      <StatisticsSection />

      {/* 4. Business Categories */}
      <BusinessCategoriesSection />

      {/* 5. How It Works */}
      <HowItWorksSection onOpenBooking={() => handleOpenBooking(null)} />

      {/* 6. Live Queue Tracking Preview */}
      <InteractiveQueueDemo />

      {/* 7. Smart Counter Management & Features */}
      <FeaturesSection />

      {/* 8. Why Choose QueueLess? */}
      <WhyChooseSection />

      {/* 9. Customer Benefits */}
      <BenefitsSection />

      {/* 10. Testimonials */}
      <TestimonialsSection />

      {/* 12. FAQ Section */}
      <FAQSection />

      {/* 13. Contact Section */}
      <ContactSection />

      {/* 14. Call to Action Section */}
      <section className="py-20 bg-[#F7F9FC] border-t border-slate-200 relative overflow-hidden">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-6">
          <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[#EAF2FF] text-[#2563EB] text-xs font-semibold uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5 text-[#2563EB]" />
            Get Started with QueueLess
          </span>
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-display font-bold text-[#14213D] tracking-tight">
            Ready to Skip the Line and Save Your Time?
          </h2>
          <p className="text-sm sm:text-base text-slate-600 max-w-2xl mx-auto leading-relaxed">
            Take a digital token from your phone, watch your queue position in real time, and walk into your venue right when summoned.
          </p>
          <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3.5">
            <button
              onClick={() => navigate('/explore')}
              className="w-full sm:w-auto ql-btn-primary h-12 px-7"
            >
              <Ticket className="w-4 h-4 text-[#EAF2FF]" />
              <span>Explore Businesses & Desks</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              onClick={() => navigate('/register-business')}
              className="w-full sm:w-auto ql-btn-secondary h-12 px-7"
            >
              <Building2 className="w-4 h-4 text-[#2563EB]" />
              <span>Register Your Business</span>
            </button>
          </div>
        </div>
      </section>

      {/* Global Interactive Booking Modal */}
      <BookingModal
        isOpen={bookingModalOpen}
        onClose={() => setBookingModalOpen(false)}
        initialBusiness={selectedBusiness}
      />
    </div>
  );
};
