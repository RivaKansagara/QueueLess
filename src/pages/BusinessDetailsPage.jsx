import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  MapPin,
  Clock,
  Star,
  Users,
  Ticket,
  CheckCircle2,
  Phone,
  Mail,
  ShieldCheck,
  ChevronRight,
  ArrowLeft,
  Sparkles,
  ArrowRight,
  Radio,
} from 'lucide-react';
import { useQueue } from '../context/QueueContext';
import { BookingModal } from '../components/booking/BookingModal';
import { fetchBusinessByIdApi } from '../utils/apiClient';
import { getSocketInstance } from '../utils/socketClient';

export const BusinessDetailsPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const {
    businesses,
    currentUser,
    savePendingBooking,
    getPendingBooking,
    addToast,
  } = useQueue();

  const contextMatch = businesses.find((b) => b.id === id || b.mongoId === id);
  const [fetchedBiz, setFetchedBiz] = useState(null);
  const [loadingBiz, setLoadingBiz] = useState(true);
  const [notFoundError, setNotFoundError] = useState('');
  const [bookingModalOpen, setBookingModalOpen] = useState(false);
  const [selectedServiceId, setSelectedServiceId] = useState(null);

  useEffect(() => {
    let cancelled = false;
    setLoadingBiz(true);
    setNotFoundError('');
    fetchBusinessByIdApi(id)
      .then((res) => {
        if (!cancelled && res?.business) {
          setFetchedBiz(res.business);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setNotFoundError(err.message || 'Business not found.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingBiz(false);
      });

    return () => {
      cancelled = true;
    };
  }, [id]);

  // Subscribe to Socket.IO updates for this business room
  useEffect(() => {
    const socket = getSocketInstance();
    const slug = fetchedBiz?.slug || contextMatch?.slug || id;
    if (!socket || !slug) return undefined;

    socket.emit('queue:subscribe', { businessSlug: slug });
    const handleQueueUpdate = (summary) => {
      if (summary?.businessId === slug) {
        fetchBusinessByIdApi(slug)
          .then((res) => {
            if (res?.business) setFetchedBiz(res.business);
          })
          .catch(() => {});
      }
    };
    socket.on('queue:updated', handleQueueUpdate);

    return () => {
      socket.emit('queue:unsubscribe', { businessSlug: slug });
      socket.off('queue:updated', handleQueueUpdate);
    };
  }, [id, fetchedBiz?.slug, contextMatch?.slug]);

  const business = contextMatch || fetchedBiz;

  // Resume pending booking on login return
  useEffect(() => {
    const pending = getPendingBooking();
    if (currentUser && pending && pending.openBooking && !bookingModalOpen && business) {
      if (pending.serviceId) setSelectedServiceId(pending.serviceId);
      setBookingModalOpen(true);
    }
  }, [currentUser, bookingModalOpen, getPendingBooking, business]);

  const handleOpenBooking = (serviceId = null) => {
    if (!business) return;
    if (!currentUser) {
      savePendingBooking({
        businessId: business.id,
        serviceId: serviceId || undefined,
        returnUrl: `/business/${business.id}`,
        openBooking: true,
      });
      addToast({
        title: 'Sign In to Book',
        message: 'Please sign in with your email OTP to reserve your digital token.',
        type: 'info',
      });
      navigate('/login?redirect=booking');
      return;
    }
    setSelectedServiceId(serviceId);
    setBookingModalOpen(true);
  };

  if (loadingBiz && !business) {
    return (
      <div className="min-h-screen bg-[#F7F9FC] flex items-center justify-center p-6">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-soft px-6 py-5 flex items-center gap-3">
          <span className="w-5 h-5 border-2 border-[#2563EB] border-t-transparent rounded-full animate-spin" />
          <span className="text-sm font-semibold text-[#14213D]">Loading live business details...</span>
        </div>
      </div>
    );
  }

  if (!business) {
    return (
      <div className="min-h-screen bg-[#F7F9FC] flex items-center justify-center p-6">
        <div className="bg-white rounded-3xl border border-slate-200 shadow-soft p-8 max-w-md text-center space-y-4">
          <h2 className="text-xl font-display font-bold text-[#14213D]">Business Unavailable</h2>
          <p className="text-xs text-slate-500">
            {notFoundError || 'The requested business venue could not be found or is inactive.'}
          </p>
          <Link to="/explore" className="ql-btn-primary h-10 px-5 inline-flex items-center gap-2">
            <ArrowLeft className="w-4 h-4" />
            <span>Explore Active Businesses</span>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F7F9FC] py-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        {/* Back Link */}
        <Link
          to="/explore"
          className="inline-flex items-center gap-2 text-xs font-bold text-[#14213D] hover:text-[#2563EB] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Directory</span>
        </Link>

        {/* Hero Cover Card with Real Photograph */}
        <div className="relative rounded-3xl overflow-hidden shadow-soft-lg border border-slate-200 bg-white">
          <div className="relative h-64 sm:h-80 w-full overflow-hidden">
            <img
              src={business.coverImage || business.image}
              alt={business.name}
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0f192e]/90 via-[#0f192e]/40 to-black/20" />

            <div className="absolute top-6 left-6">
              <span className="px-3.5 py-1.5 rounded-full text-xs font-black uppercase tracking-wider bg-white/95 text-[#14213D] shadow-sm backdrop-blur-md">
                {business.categoryLabel}
              </span>
            </div>

            <div className="absolute bottom-6 left-6 right-6 text-white flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 text-amber-400 font-bold text-sm mb-1">
                  <span>★ {business.rating}</span>
                  <span className="text-white/80 font-normal">({business.reviewCount} verified reviews)</span>
                </div>
                <h1 className="text-2xl sm:text-4xl font-display font-black text-white tracking-tight">
                  {business.name}
                </h1>
                <p className="text-xs sm:text-sm text-[#EAF2FF] mt-1">{business.tagline}</p>
              </div>

              <button
                onClick={() => handleOpenBooking(null)}
                className="h-11 px-6 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-semibold text-xs tracking-wide shadow-md transition-all flex items-center justify-center gap-2 self-start md:self-auto flex-shrink-0"
              >
                <Ticket className="w-4 h-4 text-[#EAF2FF]" />
                <span>Book Digital Token</span>
              </button>
            </div>
          </div>
        </div>

        {/* Live Queue Status Bar */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          <div className="p-6 rounded-3xl bg-white border border-slate-200 shadow-soft flex items-center justify-between">
            <div>
              <span className="text-[10px] font-bold text-[#64748B] uppercase tracking-wider block">
                Currently Serving
              </span>
              <span className="font-mono text-2xl font-black text-[#2563EB] block mt-1">
                {business.currentServing}
              </span>
            </div>
            <div className="w-10 h-10 rounded-2xl bg-[#EAF2FF] flex items-center justify-center text-[#2563EB]">
              <Radio className="w-5 h-5 animate-pulse" />
            </div>
          </div>

          <div className="p-6 rounded-3xl bg-white border border-slate-200 shadow-soft flex items-center justify-between">
            <div>
              <span className="text-[10px] font-bold text-[#64748B] uppercase tracking-wider block">
                Queue Length
              </span>
              <span className="text-2xl font-black text-[#14213D] block mt-1">
                {business.currentQueueCount} Visitors
              </span>
            </div>
            <div className="w-10 h-10 rounded-2xl bg-[#EAF2FF] flex items-center justify-center text-[#2563EB]">
              <Users className="w-5 h-5" />
            </div>
          </div>

          <div className="p-6 rounded-3xl bg-white border border-slate-200 shadow-soft flex items-center justify-between">
            <div>
              <span className="text-[10px] font-bold text-[#64748B] uppercase tracking-wider block">
                Estimated Wait Time
              </span>
              <span className="text-2xl font-black text-emerald-700 block mt-1">
                ~{business.avgWaitMin} mins
              </span>
            </div>
            <div className="w-10 h-10 rounded-2xl bg-emerald-50 flex items-center justify-center text-emerald-700">
              <Clock className="w-5 h-5" />
            </div>
          </div>

          <div className="p-6 rounded-3xl bg-white border border-slate-200 shadow-soft flex items-center justify-between">
            <div>
              <span className="text-[10px] font-bold text-[#64748B] uppercase tracking-wider block">
                Open Desks
              </span>
              <span className="text-2xl font-black text-[#14213D] block mt-1">
                {business.counters.filter((c) => c.status === 'open').length} Counters
              </span>
            </div>
            <div className="w-10 h-10 rounded-2xl bg-[#EAF2FF] flex items-center justify-center text-[#C2410C]">
              <CheckCircle2 className="w-5 h-5" />
            </div>
          </div>
        </div>

        {/* 2-Column Body Content: Services & Counters on Left, Venue Info on Right */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left: Services List & Counters */}
          <div className="lg:col-span-8 space-y-8">
            {/* Services List */}
            <div className="bg-white rounded-3xl p-8 border border-slate-200 shadow-soft space-y-6">
              <div className="flex items-center justify-between pb-4 border-b border-gray-100">
                <div>
                  <h3 className="text-xl font-display font-black text-[#14213D]">
                    Available Services & Desks
                  </h3>
                  <p className="text-xs text-[#64748B] mt-0.5">
                    Select a service during booking to be directed to the corresponding specialist counter.
                  </p>
                </div>
                <span className="text-xs font-bold text-[#2563EB] bg-[#EAF2FF] px-3 py-1 rounded-full">
                  {business.services.length} Desks
                </span>
              </div>

              <div className="space-y-4">
                {business.services.map((srv) => (
                  <div
                    key={srv.id}
                    className="p-5 rounded-2xl bg-[#F7F9FC] border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:border-ql-blue/50 transition-colors"
                  >
                    <div>
                      <h4 className="text-base font-bold text-[#14213D]">{srv.name}</h4>
                      <p className="text-xs text-[#64748B] mt-1">{srv.desc}</p>
                      <div className="flex items-center gap-4 mt-2 text-xs font-semibold text-[#2563EB]">
                        <span>Est. Duration: {srv.duration}</span>
                        <span>•</span>
                        <span>Fee: {srv.fee}</span>
                      </div>
                    </div>

                    <button
                      onClick={() => handleOpenBooking(srv.id)}
                      className="px-5 py-2.5 rounded-xl bg-white border border-slate-200 hover:border-[#2563EB] text-[#14213D] hover:text-[#2563EB] font-bold text-xs shadow-sm transition-all whitespace-nowrap self-start sm:self-auto"
                    >
                      Book Desk
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Counters and On-Duty Staff */}
            <div className="bg-white rounded-3xl p-8 border border-slate-200 shadow-soft space-y-4">
              <h3 className="text-xl font-display font-black text-[#14213D]">
                Service Counters & Assigned Staff
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {business.counters.map((c) => (
                  <div
                    key={c.id}
                    className="p-4 rounded-2xl bg-[#F7F9FC] border border-slate-200 flex items-center justify-between"
                  >
                    <div>
                      <span className="font-bold text-sm text-[#14213D] block">{c.name}</span>
                      <span className="text-xs text-[#2563EB] font-semibold block">{c.service}</span>
                      <span className="text-[11px] text-[#64748B] mt-1 block">Staff: {c.staff}</span>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase ${
                        c.status === 'open' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {c.status.toUpperCase()}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right: Venue Information Card */}
          <div className="lg:col-span-4 space-y-6">
            <div className="bg-white rounded-3xl p-6 sm:p-7 border border-slate-200 shadow-soft space-y-6">
              <h3 className="text-lg font-bold text-[#14213D] pb-3 border-b border-gray-100">
                Venue Location & Hours
              </h3>

              <div className="space-y-4 text-xs text-[#64748B]">
                <div className="flex items-start gap-3">
                  <MapPin className="w-4 h-4 text-[#2563EB] flex-shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold text-[#14213D] block">Physical Address</span>
                    <span>{business.address}</span>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Clock className="w-4 h-4 text-[#2563EB] flex-shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold text-[#14213D] block">Operating Hours</span>
                    <span>{business.openHours}</span>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Phone className="w-4 h-4 text-[#2563EB] flex-shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold text-[#14213D] block">Direct Phone</span>
                    <span>{business.phone}</span>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Mail className="w-4 h-4 text-[#2563EB] flex-shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold text-[#14213D] block">Official Email</span>
                    <span>{business.adminEmail}</span>
                  </div>
                </div>
              </div>

              {/* Amenities */}
              <div className="pt-4 border-t border-gray-100">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#14213D] block mb-2">
                  Venue Features:
                </span>
                <div className="space-y-1.5">
                  {business.features.map((f, i) => (
                    <div key={i} className="flex items-center gap-2 text-xs text-[#64748B]">
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#2563EB]" />
                      <span>{f}</span>
                    </div>
                  ))}
                </div>
              </div>

              <button
                onClick={() => handleOpenBooking(null)}
                className="w-full py-3.5 rounded-2xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-bold text-xs tracking-wider uppercase shadow-soft transition-all"
              >
                Book Token at This Venue
              </button>
            </div>
          </div>
        </div>
      </div>

      <BookingModal
        isOpen={bookingModalOpen}
        onClose={() => setBookingModalOpen(false)}
        initialBusiness={business}
        initialServiceId={selectedServiceId}
      />
    </div>
  );
};
