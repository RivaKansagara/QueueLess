import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Link, useSearchParams, useNavigate } from 'react-router-dom';
import {
  Search,
  MapPin,
  Clock,
  Star,
  ArrowRight,
  Sparkles,
} from 'lucide-react';
import { useQueue } from '../context/QueueContext';
import { BookingModal } from '../components/booking/BookingModal';

export const ExploreBusinessesPage = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const categoryParam = searchParams.get('category') || 'all';

  const {
    businesses,
    businessesLoading,
    businessesError,
    refreshBusinesses,
    categories,
    currentUser,
    savePendingBooking,
    getPendingBooking,
    addToast,
  } = useQueue();
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState(categoryParam);
  const [selectedLocation, setSelectedLocation] = useState('all');
  const [sortBy, setSortBy] = useState('wait'); // 'wait', 'rating', 'queue'

  const [bookingModalOpen, setBookingModalOpen] = useState(false);
  const [activeBookingBiz, setActiveBookingBiz] = useState(null);

  useEffect(() => {
    setSelectedCategory(categoryParam);
  }, [categoryParam]);

  // Resume pending booking on login return
  useEffect(() => {
    const pending = getPendingBooking();
    if (currentUser && pending && pending.openBooking && !bookingModalOpen) {
      const target = businesses.find((b) => b.id === pending.businessId) || businesses[0];
      if (target) {
        setActiveBookingBiz(target);
        setBookingModalOpen(true);
      }
    }
  }, [currentUser, businesses, bookingModalOpen, getPendingBooking]);

  const locations = [
    'all',
    ...Array.from(new Set(businesses.map((b) => b.city).filter(Boolean))).sort(),
  ];

  const filteredBusinesses = businesses
    .filter((b) => {
      const matchCat = selectedCategory === 'all' || b.category === selectedCategory;
      const matchLoc =
        selectedLocation === 'all' ||
        (b.address || '').toLowerCase().includes(selectedLocation.toLowerCase()) ||
        (b.city || '').toLowerCase().includes(selectedLocation.toLowerCase());
      const q = searchTerm.toLowerCase();
      const matchSearch =
        !q ||
        (b.name || '').toLowerCase().includes(q) ||
        (b.tagline || '').toLowerCase().includes(q) ||
        (b.categoryLabel || '').toLowerCase().includes(q) ||
        (b.services || []).some((s) => (s.name || '').toLowerCase().includes(q));
      return matchCat && matchLoc && matchSearch;
    })
    .sort((a, b) => {
      if (sortBy === 'wait') return a.avgWaitMin - b.avgWaitMin;
      if (sortBy === 'rating') return b.rating - a.rating;
      if (sortBy === 'queue') return a.currentQueueCount - b.currentQueueCount;
      return 0;
    });

  const handleBook = (biz) => {
    if (!currentUser) {
      savePendingBooking({
        businessId: biz.id,
        returnUrl: '/explore',
        openBooking: true,
      });
      addToast({
        title: 'Sign In to Book',
        message: 'Please sign in with email OTP to reserve your digital token.',
        type: 'info',
      });
      navigate('/login?redirect=booking');
      return;
    }
    setActiveBookingBiz(biz);
    setBookingModalOpen(true);
  };

  return (
    <div className="min-h-screen bg-[#F7F9FC] py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        {/* Header */}
        <div className="text-center max-w-2xl mx-auto">
          <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-white text-[#2563EB] text-xs font-semibold uppercase tracking-wider mb-3 border border-slate-200 shadow-sm">
            <Sparkles className="w-3.5 h-3.5 text-[#2563EB]" />
            Multi-Business Directory
          </span>
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-display font-bold text-[#14213D] tracking-tight">
            Explore Verified Smart Venues
          </h1>
          <p className="text-sm sm:text-base text-slate-600 mt-3 leading-relaxed">
            Browse top hospitals, banks, salons, civic offices, and service centers. Check real-time wait times and book your spot.
          </p>
        </div>

        {/* Filter and Search Container */}
        <div className="bg-white rounded-2xl p-5 sm:p-6 shadow-soft border border-slate-200/80 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
            {/* Search Input */}
            <div className="md:col-span-6 relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search by venue name, service desk, or procedure..."
                className="w-full h-11 pl-10 pr-4 bg-[#F7F9FC] focus:bg-white text-sm font-medium text-slate-800 rounded-xl border border-slate-200 focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15 outline-none transition-all"
              />
            </div>

            {/* Location Filter */}
            <div className="md:col-span-3">
              <select
                value={selectedLocation}
                onChange={(e) => setSelectedLocation(e.target.value)}
                className="w-full h-11 px-3.5 bg-[#F7F9FC] border border-slate-200 rounded-xl text-xs sm:text-sm font-semibold text-[#14213D] outline-none cursor-pointer focus:border-[#2563EB]"
              >
                <option value="all">All Neighborhoods</option>
                {locations.filter((l) => l !== 'all').map((loc) => (
                  <option key={loc} value={loc}>
                    {loc}
                  </option>
                ))}
              </select>
            </div>

            {/* Sort Options */}
            <div className="md:col-span-3">
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="w-full h-11 px-3.5 bg-[#F7F9FC] border border-slate-200 rounded-xl text-xs sm:text-sm font-semibold text-[#2563EB] outline-none cursor-pointer focus:border-[#2563EB]"
              >
                <option value="wait">Shortest Estimated Wait</option>
                <option value="rating">Highest Visitor Rating</option>
                <option value="queue">Fewest People in Queue</option>
              </select>
            </div>
          </div>

          {/* Category Tabs */}
          <div className="flex items-center gap-2 overflow-x-auto pt-1 no-scrollbar">
            <button
              onClick={() => {
                setSelectedCategory('all');
                setSearchParams({});
              }}
              className={`h-9 px-3.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all border ${
                selectedCategory === 'all'
                  ? 'bg-[#14213D] text-white border-[#14213D] shadow-sm'
                  : 'bg-[#F7F9FC] text-slate-600 hover:text-[#14213D] border-slate-200'
              }`}
            >
              All Categories ({businesses.length})
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                onClick={() => {
                  setSelectedCategory(cat.id);
                  setSearchParams({ category: cat.id });
                }}
                className={`h-9 px-3.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all border ${
                  selectedCategory === cat.id
                    ? 'bg-[#14213D] text-white border-[#14213D] shadow-sm'
                    : 'bg-[#F7F9FC] text-slate-600 hover:text-[#14213D] border-slate-200'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>
        </div>

        {/* Results Counter Bar */}
        <div className="flex items-center justify-between px-1 text-xs">
          <p className="text-slate-600">
            Showing <strong className="text-[#14213D]">{filteredBusinesses.length}</strong> matching venues
          </p>
          <span className="text-[11px] font-semibold text-[#2563EB] bg-[#EAF2FF]/70 px-3 py-1 rounded-full">
            All Venues Open Today
          </span>
        </div>

        {/* Business Cards Grid */}
        {businessesLoading && businesses.length === 0 ? (
          <div className="bg-white rounded-2xl p-12 text-center border border-slate-200/80 shadow-soft">
            <span className="w-7 h-7 border-2 border-[#2563EB] border-t-transparent rounded-full animate-spin inline-block mb-3" />
            <p className="text-sm font-semibold text-[#14213D]">Loading live businesses and queue metrics...</p>
          </div>
        ) : businessesError && businesses.length === 0 ? (
          <div className="bg-white rounded-2xl p-10 text-center border border-rose-200 shadow-soft space-y-3">
            <p className="text-sm font-bold text-rose-700">{businessesError}</p>
            <button
              type="button"
              onClick={() => refreshBusinesses()}
              className="ql-btn-primary h-10 px-5"
            >
              Retry Loading Businesses
            </button>
          </div>
        ) : filteredBusinesses.length === 0 ? (
          <div className="bg-white rounded-2xl p-10 text-center border border-slate-200/80 shadow-soft space-y-2">
            <p className="text-base font-bold text-[#14213D]">No matching active businesses found</p>
            <p className="text-xs text-slate-500">
              Try clearing your search or selecting another city/category filter.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
            <AnimatePresence>
              {filteredBusinesses.map((biz, idx) => (
              <motion.div
                key={biz.id}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.3, delay: idx * 0.04 }}
                className="bg-white rounded-2xl overflow-hidden border border-slate-200/90 shadow-soft hover:shadow-soft-md hover:-translate-y-1 transition-all duration-200 flex flex-col justify-between group"
              >
                <div>
                  {/* Photo with Overlay */}
                  <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-100">
                    <img
                      src={biz.image}
                      alt={biz.name}
                      className="w-full h-full object-cover transform group-hover:scale-105 transition-transform duration-500"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#14213D]/75 via-transparent to-black/15" />

                    <div className="absolute top-3.5 left-3.5">
                      <span className="px-3 py-1 rounded-full text-[11px] font-semibold bg-white/95 text-[#14213D] shadow-sm">
                        {biz.categoryLabel}
                      </span>
                    </div>

                    <div className="absolute top-3.5 right-3.5">
                      <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-white/95 text-[#14213D] flex items-center gap-1 shadow-sm">
                        <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                        <span>{biz.rating}</span>
                      </span>
                    </div>

                    <div className="absolute bottom-3 left-3.5 text-white">
                      <span className="text-[11px] font-mono font-semibold bg-[#14213D]/90 px-2.5 py-1 rounded-lg border border-white/20">
                        Now Serving: {biz.currentServing}
                      </span>
                    </div>
                  </div>

                  {/* Body Content */}
                  <div className="p-5 sm:p-6 pb-4 space-y-4">
                    <div>
                      <h3 className="text-lg font-display font-bold text-[#14213D] group-hover:text-[#2563EB] transition-colors leading-snug">
                        {biz.name}
                      </h3>
                      <p className="text-xs text-slate-500 mt-1 line-clamp-1">{biz.tagline}</p>
                    </div>

                    {/* Wait Time & Queue Status Box */}
                    <div className="grid grid-cols-2 gap-2.5 p-3 rounded-xl bg-[#F7F9FC] border border-slate-200/80 text-xs">
                      <div>
                        <span className="text-[11px] text-slate-500 block">In Line Now</span>
                        <span className="font-bold text-[#14213D] text-sm">
                          {biz.currentQueueCount} visitors
                        </span>
                      </div>
                      <div>
                        <span className="text-[11px] text-slate-500 block">Estimated Wait</span>
                        <span className="font-bold text-[#2563EB] text-sm">
                          ~{biz.avgWaitMin} mins
                        </span>
                      </div>
                    </div>

                    <div className="space-y-1.5 text-xs text-slate-600">
                      <div className="flex items-center gap-2 truncate">
                        <MapPin className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                        <span className="truncate">{biz.address}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Clock className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                        <span>{biz.openHours}</span>
                      </div>
                    </div>

                    {/* Available Services Pills */}
                    <div className="pt-1">
                      <span className="text-[10px] uppercase font-semibold tracking-wider text-slate-400 block mb-1.5">
                        Offered Desks:
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {biz.services.slice(0, 2).map((srv) => (
                          <span
                            key={srv.id}
                            className="text-[11px] bg-[#F7F9FC] text-slate-700 px-2.5 py-0.5 rounded-lg border border-slate-200 font-medium"
                          >
                            {srv.name}
                          </span>
                        ))}
                        {biz.services.length > 2 && (
                          <span className="text-[11px] text-[#2563EB] font-semibold self-center">
                            +{biz.services.length - 2} more
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Bottom Action Buttons */}
                <div className="p-5 sm:p-6 pt-0 grid grid-cols-2 gap-2.5">
                  <Link
                    to={`/business/${biz.id}`}
                    className="h-10 px-3 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-[#14213D] text-center transition-colors flex items-center justify-center"
                  >
                    View Details
                  </Link>

                  <button
                    onClick={() => handleBook(biz)}
                    className="h-10 px-3 rounded-xl bg-[#14213D] hover:bg-[#0f192e] text-white text-xs font-semibold shadow-sm transition-colors flex items-center justify-center gap-1.5"
                  >
                    <span>Book Token</span>
                    <ArrowRight className="w-3.5 h-3.5 text-[#EAF2FF]" />
                  </button>
                </div>
              </motion.div>
              ))}
            </AnimatePresence>
          </div>
        )}
      </div>

      <BookingModal
        isOpen={bookingModalOpen}
        onClose={() => setBookingModalOpen(false)}
        initialBusiness={activeBookingBiz}
      />
    </div>
  );
};
