import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Mail,
  Phone,
  MapPin,
  Send,
  Sparkles,
  Building2,
  Clock,
  CheckCircle2,
  MessageSquare,
  Headphones,
  ArrowRight,
} from 'lucide-react';
import { useQueue } from '../context/QueueContext';

export const ContactPage = () => {
  const { addToast } = useQueue();
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    orgType: 'hospital',
    subject: '',
    message: '',
  });
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!formData.name || !formData.email || !formData.message) {
      addToast({
        title: 'Missing Details',
        message: 'Please fill in your name, email, and inquiry message.',
        type: 'warning',
      });
      return;
    }

    setSubmitted(true);
    addToast({
      title: 'Inquiry Dispatched',
      message: 'Thank you for reaching out! A QueueLess specialist will respond within 2 hours.',
      type: 'success',
    });
  };

  return (
    <div className="min-h-screen bg-[#F7F9FC] py-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
        {/* Header */}
        <div className="text-center max-w-3xl mx-auto">
          <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#EAF2FF] text-[#2563EB] text-xs font-bold uppercase tracking-wider mb-4 border border-[#2563EB]/20">
            <Sparkles className="w-3.5 h-3.5 text-[#2563EB]" />
            Connect With Our Team
          </span>
          <h1 className="text-3xl sm:text-5xl font-display font-black text-[#14213D] tracking-tight">
            Let's Make Physical Queues Obsolete Together
          </h1>
          <p className="text-sm sm:text-base text-[#64748B] mt-4 leading-relaxed">
            Whether you are a visitor inquiring about a token or a hospital or banking director planning a multi-branch deployment, our specialists are ready to help.
          </p>
        </div>

        {/* Form and Details Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Contact Details & Cards */}
          <div className="lg:col-span-5 space-y-6">
            <div className="bg-white rounded-3xl p-8 border border-slate-200 shadow-soft space-y-6">
              <h3 className="text-xl font-display font-bold text-[#14213D]">
                Headquarters & Live Support
              </h3>
              <p className="text-xs text-[#64748B] leading-relaxed">
                Our support desks operate 24/7 with dedicated customer care engineers across multiple timezones.
              </p>

              <div className="space-y-4 pt-2">
                <div className="flex items-start gap-4">
                  <div className="w-10 h-10 rounded-2xl bg-[#EAF2FF] flex items-center justify-center text-[#2563EB] flex-shrink-0">
                    <MapPin className="w-5 h-5" />
                  </div>
                  <div>
                    <span className="text-[11px] font-bold uppercase text-[#64748B] block">
                      Global Headquarters
                    </span>
                    <span className="text-sm font-bold text-[#14213D] block">
                      450 Innovation Parkway, Suite 800
                    </span>
                    <span className="text-xs text-[#64748B] block">
                      Silicon Valley, CA 94025
                    </span>
                  </div>
                </div>

                <div className="flex items-start gap-4">
                  <div className="w-10 h-10 rounded-2xl bg-[#EAF2FF] flex items-center justify-center text-[#2563EB] flex-shrink-0">
                    <Mail className="w-5 h-5" />
                  </div>
                  <div>
                    <span className="text-[11px] font-bold uppercase text-[#64748B] block">
                      Direct Email
                    </span>
                    <span className="text-sm font-bold text-[#14213D] block">
                      support@queueless.io
                    </span>
                    <span className="text-xs text-[#64748B] block">
                      Average response time: &lt; 15 mins
                    </span>
                  </div>
                </div>

                <div className="flex items-start gap-4">
                  <div className="w-10 h-10 rounded-2xl bg-[#EAF2FF] flex items-center justify-center text-amber-800 flex-shrink-0">
                    <Phone className="w-5 h-5" />
                  </div>
                  <div>
                    <span className="text-[11px] font-bold uppercase text-[#64748B] block">
                      Toll-Free Hotline
                    </span>
                    <span className="text-sm font-bold text-[#14213D] block">
                      +1 (800) 555-QUEUE (7838)
                    </span>
                    <span className="text-xs text-[#64748B] block">
                      Available Mon-Fri 8:00 AM – 8:00 PM EST
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Real photo location card */}
            <div className="relative rounded-3xl overflow-hidden shadow-soft border border-slate-200 h-56">
              <img
                src="/images/office-desk.jpg"
                alt="QueueLess Operations Center"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0f192e]/90 to-transparent p-6 flex flex-col justify-end text-white">
                <span className="text-[10px] font-bold text-[#EAF2FF] uppercase tracking-wider">
                  Customer Operations Center
                </span>
                <span className="text-base font-bold text-white">
                  Monitoring 12,000+ active daily tokens
                </span>
              </div>
            </div>
          </div>

          {/* Form */}
          <div className="lg:col-span-7 bg-white rounded-3xl p-8 sm:p-10 border border-slate-200 shadow-soft">
            {submitted ? (
              <div className="text-center py-12 space-y-4">
                <div className="w-16 h-16 rounded-3xl bg-[#EAF2FF] flex items-center justify-center text-[#2563EB] mx-auto">
                  <CheckCircle2 className="w-8 h-8" />
                </div>
                <h3 className="text-2xl font-display font-bold text-[#14213D]">
                  Thank you, {formData.name}!
                </h3>
                <p className="text-sm text-[#64748B] max-w-md mx-auto">
                  Your inquiry has been routed to our deployment team. We will review your requirements and reach back to <strong className="text-[#14213D]">{formData.email}</strong> shortly.
                </p>
                <button
                  onClick={() => setSubmitted(false)}
                  className="mt-4 px-6 py-3 rounded-2xl bg-[#2563EB] text-white text-xs font-bold uppercase tracking-wider hover:bg-[#1D4ED8] transition-all shadow-soft"
                >
                  Send Another Inquiry
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-6">
                <div>
                  <h3 className="text-xl font-display font-bold text-[#14213D]">
                    Send Us a Message
                  </h3>
                  <p className="text-xs text-[#64748B] mt-1">
                    Fill out the form below and an enterprise queue consultant will follow up.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="ql-label">
                      Your Full Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      placeholder="e.g. Alex Morgan"
                      className="ql-input"
                    />
                  </div>

                  <div>
                    <label className="ql-label">
                      Email Address *
                    </label>
                    <input
                      type="email"
                      required
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      placeholder="e.g. alex@company.com"
                      className="ql-input"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="ql-label">
                      Phone Number
                    </label>
                    <input
                      type="tel"
                      value={formData.phone}
                      onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                      placeholder="+1 (555) 000-0000"
                      className="ql-input"
                    />
                  </div>

                  <div>
                    <label className="ql-label">
                      Business Category
                    </label>
                    <select
                      value={formData.orgType}
                      onChange={(e) => setFormData({ ...formData, orgType: e.target.value })}
                      className="ql-input cursor-pointer"
                    >
                      <option value="hospital">Hospitals & Clinics</option>
                      <option value="bank">Banks & Financial</option>
                      <option value="salon">Salons & Spas</option>
                      <option value="government">Government & Public</option>
                      <option value="service">Tech & Service Centers</option>
                      <option value="visitor">Customer / Visitor Question</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="ql-label">
                    Subject
                  </label>
                  <input
                    type="text"
                    value={formData.subject}
                    onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                    placeholder="e.g. Inquiring about 3-branch queue kiosk pilot..."
                    className="ql-input"
                  />
                </div>

                <div>
                  <label className="ql-label">
                    Message *
                  </label>
                  <textarea
                    rows={4}
                    required
                    value={formData.message}
                    onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                    placeholder="Tell us about your queue flow, average daily visitors, or specific questions..."
                    className="w-full p-3.5 bg-[#F7F9FC] rounded-xl border border-slate-200 focus:bg-white focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15 text-sm font-medium text-slate-800 outline-none resize-none transition-all"
                  ></textarea>
                </div>

                <button
                  type="submit"
                  className="w-full h-11 rounded-xl bg-[#14213D] hover:bg-[#0f192e] text-white text-xs font-semibold uppercase tracking-wider flex items-center justify-center gap-2 shadow-sm transition-all"
                >
                  <Send className="w-4 h-4 text-[#EAF2FF]" />
                  <span>Send Inquiry</span>
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
