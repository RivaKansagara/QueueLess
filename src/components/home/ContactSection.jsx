import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Mail, Phone, MapPin, Send, Clock, CheckCircle2 } from 'lucide-react';
import { useQueue } from '../../context/QueueContext';

export const ContactSection = () => {
  const { addToast } = useQueue();
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    orgType: 'hospital',
    message: '',
  });
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!formData.name.trim() || !formData.email.trim() || !formData.message.trim()) {
      addToast({
        title: 'Missing Details',
        message: 'Please fill in your name, email address, and message.',
        type: 'warning',
      });
      return;
    }

    setSubmitted(true);
    addToast({
      title: 'Message Sent',
      message: 'Thank you for reaching out! Our team will respond shortly.',
      type: 'success',
    });
  };

  return (
    <section id="contact-queueless" className="py-20 bg-white border-t border-slate-200/70">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-14">
          <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[#EAF2FF] text-[#2563EB] text-xs font-semibold uppercase tracking-wider mb-3">
            Contact Us
          </span>
          <h2 className="text-3xl sm:text-4xl font-display font-bold text-[#14213D] tracking-tight">
            Questions About QueueLess? Let&apos;s Talk
          </h2>
          <p className="text-sm sm:text-base text-slate-600 mt-3 leading-relaxed">
            Reach our support desk for booking assistance or venue onboarding across hospitals, banks, salons, and offices.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Existing Contact Information */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{ duration: 0.4 }}
            className="lg:col-span-5 bg-[#F7F9FC] rounded-2xl p-6 sm:p-8 border border-slate-200/90 shadow-soft space-y-6"
          >
            <div>
              <h3 className="text-lg font-display font-bold text-[#14213D]">
                Headquarters & Support Channels
              </h3>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                Dedicated care specialists available 24/7 for visitors and partner organizations.
              </p>
            </div>

            <div className="space-y-4">
              <div className="flex items-start gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-[#EAF2FF] text-[#2563EB] flex items-center justify-center flex-shrink-0">
                  <MapPin className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-[11px] font-bold uppercase text-slate-500 block">
                    Headquarters
                  </span>
                  <span className="text-sm font-semibold text-[#14213D] block">
                    450 Innovation Parkway, Suite 800
                  </span>
                  <span className="text-xs text-slate-500 block">Silicon Valley, CA 94025</span>
                </div>
              </div>

              <div className="flex items-start gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-[#EAF2FF] text-[#2563EB] flex items-center justify-center flex-shrink-0">
                  <Mail className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-[11px] font-bold uppercase text-slate-500 block">
                    Direct Email
                  </span>
                  <span className="text-sm font-semibold text-[#14213D] block">
                    support@queueless.io
                  </span>
                  <span className="text-xs text-slate-500 block">Typical response under 15 mins</span>
                </div>
              </div>

              <div className="flex items-start gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-[#EAF2FF] text-[#2563EB] flex items-center justify-center flex-shrink-0">
                  <Phone className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-[11px] font-bold uppercase text-slate-500 block">
                    Toll-Free Helpline
                  </span>
                  <span className="text-sm font-semibold text-[#14213D] block">
                    +1 (800) 555-QUEUE (7838)
                  </span>
                </div>
              </div>

              <div className="flex items-start gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-[#EAF2FF] text-[#2563EB] flex items-center justify-center flex-shrink-0">
                  <Clock className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-[11px] font-bold uppercase text-slate-500 block">
                    Operating Hours
                  </span>
                  <span className="text-sm font-semibold text-[#14213D] block">
                    Mon – Sun • 24/7 Digital Queue Support
                  </span>
                </div>
              </div>
            </div>
          </motion.div>

          {/* Contact Inquiry Form */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{ duration: 0.4, delay: 0.08 }}
            className="lg:col-span-7 bg-white rounded-2xl p-6 sm:p-8 border border-slate-200/90 shadow-soft"
          >
            {submitted ? (
              <div className="py-12 text-center space-y-4">
                <div className="w-14 h-14 rounded-2xl bg-[#EAF2FF] text-[#2563EB] flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-7 h-7" />
                </div>
                <h3 className="text-xl font-display font-bold text-[#14213D]">
                  Inquiry Dispatched Successfully
                </h3>
                <p className="text-sm text-slate-600 max-w-md mx-auto">
                  Thank you, {formData.name}. Our team has received your inquiry and will reply to {formData.email} shortly.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSubmitted(false);
                    setFormData({ name: '', email: '', orgType: 'hospital', message: '' });
                  }}
                  className="ql-btn-secondary h-10 px-5 text-xs"
                >
                  Send Another Inquiry
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="home-contact-name" className="ql-label">
                      Your Name *
                    </label>
                    <input
                      id="home-contact-name"
                      type="text"
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      placeholder="Alex Morgan"
                      className="ql-input"
                    />
                  </div>
                  <div>
                    <label htmlFor="home-contact-email" className="ql-label">
                      Email Address *
                    </label>
                    <input
                      id="home-contact-email"
                      type="email"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      placeholder="alex@example.com"
                      className="ql-input"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="home-contact-sector" className="ql-label">
                    Venue / Inquiry Type
                  </label>
                  <select
                    id="home-contact-sector"
                    value={formData.orgType}
                    onChange={(e) => setFormData({ ...formData, orgType: e.target.value })}
                    className="ql-input"
                  >
                    <option value="hospital">Hospitals & Clinics</option>
                    <option value="bank">Banks & Financial</option>
                    <option value="salon">Salons & Wellness</option>
                    <option value="office">Corporate / Civic Office</option>
                    <option value="visitor">Visitor Token Support</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="home-contact-message" className="ql-label">
                    Message *
                  </label>
                  <textarea
                    id="home-contact-message"
                    rows={4}
                    value={formData.message}
                    onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                    placeholder="Tell us how QueueLess can help streamline your waiting experience..."
                    className="w-full p-4 bg-[#F7F9FC] border border-slate-200 rounded-xl text-sm font-medium text-[#14213D] placeholder:text-slate-400 focus:bg-white focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15 outline-none transition-all duration-150 resize-none"
                  />
                </div>

                <div className="pt-1 flex justify-end">
                  <button type="submit" className="ql-btn-primary h-11 px-7">
                    <span>Send Message</span>
                    <Send className="w-4 h-4" />
                  </button>
                </div>
              </form>
            )}
          </motion.div>
        </div>
      </div>
    </section>
  );
};
