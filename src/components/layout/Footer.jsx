import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Send,
  Shield,
  Sparkles,
  MapPin,
  Phone,
  Mail,
} from 'lucide-react';
import { Logo } from '../common/Logo';
import { useQueue } from '../../context/QueueContext';

export const Footer = () => {
  const [emailInput, setEmailInput] = useState('');
  const [subscribed, setSubscribed] = useState(false);
  const { addToast } = useQueue();

  const handleSubscribe = (e) => {
    e.preventDefault();
    if (!emailInput || !emailInput.includes('@')) {
      addToast({
        title: 'Valid Email Required',
        message: 'Please enter a valid email address.',
        type: 'warning',
      });
      return;
    }
    setSubscribed(true);
    addToast({
      title: 'Subscribed to QueueLess Updates',
      message: 'You will receive monthly queue optimization reports & venue alerts.',
      type: 'success',
    });
    setEmailInput('');
  };

  return (
    <footer className="bg-white border-t border-slate-200 pt-16 pb-12 relative overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Top Newsletter Card */}
        <div className="bg-[#F7F9FC] border border-slate-200 rounded-2xl p-7 sm:p-10 mb-14 shadow-soft">
          <div className="flex flex-col lg:flex-row items-center justify-between gap-8">
            <div className="max-w-xl text-center lg:text-left">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EAF2FF] text-[#2563EB] text-xs font-semibold mb-3">
                <Sparkles className="w-3.5 h-3.5 text-[#2563EB]" />
                Zero Waiting Movement
              </span>
              <h3 className="text-2xl sm:text-3xl font-display font-bold text-[#14213D] tracking-tight">
                Stay updated on wait-free venues in your area.
              </h3>
              <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                Receive instant alerts when new hospitals, banks, and civic centers activate smart queues.
              </p>
            </div>

            <form onSubmit={handleSubscribe} className="w-full lg:w-auto flex-1 max-w-md">
              <div className="flex flex-col sm:flex-row gap-2 bg-white p-1.5 rounded-xl shadow-sm border border-slate-200">
                <input
                  type="email"
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder="Enter your email address..."
                  className="px-4 h-11 text-sm font-medium text-[#14213D] placeholder-slate-400 bg-transparent outline-none flex-1 rounded-lg"
                />
                <button
                  type="submit"
                  className="bg-[#2563EB] hover:bg-[#1D4ED8] text-white h-11 px-6 rounded-lg text-xs font-semibold tracking-wide transition-colors flex items-center justify-center gap-2 shadow-sm"
                >
                  <span>{subscribed ? 'Subscribed!' : 'Subscribe'}</span>
                  <Send className="w-3.5 h-3.5 text-[#EAF2FF]" />
                </button>
              </div>
            </form>
          </div>
        </div>

        {/* Links Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-10 pb-12 border-b border-slate-100">
          {/* Brand info */}
          <div className="lg:col-span-2 space-y-4">
            <Logo size="normal" showTagline={true} />
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed pr-6 mt-3">
              QueueLess is the premier multi-business virtual queue booking platform. We transform crowded waiting lobbies into calm, digital sequence flows.
            </p>

            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#EAF2FF] border border-[#2563EB]/20 text-xs text-[#14213D]">
              <span className="w-2 h-2 rounded-full bg-[#2563EB]"></span>
              <span className="font-semibold">458 Verified Venues Active</span>
              <span className="text-slate-500 text-[10px]">• 99.98% SLA</span>
            </div>
          </div>

          {/* Product Links */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#14213D] mb-4">
              Platform
            </h4>
            <ul className="space-y-2.5 text-xs text-slate-600">
              <li>
                <Link to="/" className="hover:text-[#2563EB] transition-colors">
                  Home Overview
                </Link>
              </li>
              <li>
                <Link to="/about" className="hover:text-[#2563EB] transition-colors">
                  About QueueLess
                </Link>
              </li>
              <li>
                <Link to="/explore" className="hover:text-[#2563EB] transition-colors">
                  Explore Businesses
                </Link>
              </li>
              <li>
                <Link to="/how-it-works" className="hover:text-[#2563EB] transition-colors">
                  How It Works
                </Link>
              </li>
              <li>
                <Link to="/track" className="hover:text-[#2563EB] transition-colors">
                  Live Queue Tracker
                </Link>
              </li>
              <li>
                <Link to="/contact" className="hover:text-[#2563EB] transition-colors">
                  Contact Support
                </Link>
              </li>
            </ul>
          </div>

          {/* Business & Dashboards Links */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#14213D] mb-4">
              Dashboards
            </h4>
            <ul className="space-y-2.5 text-xs text-slate-600">
              <li>
                <Link to="/admin/dashboard" className="hover:text-[#2563EB] transition-colors flex items-center gap-1.5">
                  <span>Business Admin</span>
                  <span className="text-[9px] bg-[#EAF2FF] text-[#2563EB] px-1.5 py-0.5 rounded font-bold">BIZ</span>
                </Link>
              </li>
              <li>
                <Link to="/staff/dashboard" className="hover:text-[#2563EB] transition-colors flex items-center gap-1.5">
                  <span>Staff Station</span>
                  <span className="text-[9px] bg-slate-100 text-[#14213D] px-1.5 py-0.5 rounded font-bold">DESK</span>
                </Link>
              </li>
              <li>
                <Link to="/register-business" className="hover:text-[#2563EB] transition-colors font-semibold text-[#2563EB]">
                  Register Your Business
                </Link>
              </li>
              <li>
                <Link to="/kiosk" className="hover:text-[#2563EB] transition-colors">
                  Touchscreen Kiosk View
                </Link>
              </li>
            </ul>
          </div>

          {/* Contact Details */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#14213D] mb-4">
              Contact Us
            </h4>
            <div className="space-y-2.5 text-xs text-slate-600">
              <p className="flex items-start gap-2">
                <MapPin className="w-3.5 h-3.5 text-[#2563EB] flex-shrink-0 mt-0.5" />
                <span>100 Innovation Promenade, Suite 400, Metropolis</span>
              </p>
              <p className="flex items-center gap-2">
                <Phone className="w-3.5 h-3.5 text-[#2563EB] flex-shrink-0" />
                <span>+1 (800) 555-QUEUE (7838)</span>
              </p>
              <p className="flex items-center gap-2">
                <Mail className="w-3.5 h-3.5 text-[#2563EB] flex-shrink-0" />
                <span>contact@queueless.example</span>
              </p>
            </div>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <p>© {new Date().getFullYear()} QueueLess Inc. All rights reserved. Multi-Business Virtual Queue Platform.</p>
          <div className="flex items-center gap-6">
            <span className="hover:text-[#14213D] cursor-pointer">Privacy Policy</span>
            <span className="hover:text-[#14213D] cursor-pointer">Terms of Service</span>
            <span className="flex items-center gap-1 text-[#14213D] font-medium">
              <Shield className="w-3.5 h-3.5 text-[#2563EB]" />
              <span>SOC-2 & HIPAA Architecture</span>
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
};
