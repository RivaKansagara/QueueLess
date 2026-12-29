import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Search,
  Filter,
  Clock,
  Users,
  Star,
  MapPin,
  Sparkles,
  ArrowRight,
  Stethoscope,
  Landmark,
  Building2,
  Laptop,
  FlaskConical,
  CheckCircle2,
} from 'lucide-react';
import { useQueue } from '../context/QueueContext';
import { CATEGORIES } from '../data/servicesData';
import { BookingModal } from '../components/booking/BookingModal';

export const ServicesPage = () => {
  const { services } = useQueue();
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [sortBy, setSortBy] = useState('wait'); // 'wait', 'rating', 'queue'
  const [bookingModalOpen, setBookingModalOpen] = useState(false);
  const [activeBookingService, setActiveBookingService] = useState(null);

  const getIcon = (iconName) => {
    switch (iconName) {
      case 'Stethoscope':
        return <Stethoscope className="w-5 h-5 text-emerald-700" />;
      case 'Landmark':
        return <Landmark className="w-5 h-5 text-[#2563EB]" />;
      case 'Building2':
        return <Building2 className="w-5 h-5 text-orange-700" />;
      case 'Laptop':
        return <Laptop className="w-5 h-5 text-sky-700" />;
      case 'FlaskConical':
        return <FlaskConical className="w-5 h-5 text-amber-700" />;
      default:
        return <Sparkles className="w-5 h-5 text-pink-700" />;
    }
  };

  const filtered = services
    .filter((s) => {
      const matchCat =
        selectedCategory === 'all' || s.category === selectedCategory;
      const matchSearch =
        s.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        s.categoryLabel.toLowerCase().includes(searchTerm.toLowerCase()) ||
        s.location.toLowerCase().includes(searchTerm.toLowerCase()) ||
        s.subServices.some((sub) =>
          sub.name.toLowerCase().includes(searchTerm.toLowerCase())
        );
      return matchCat && matchSearch;
    })
    .sort((a, b) => {
      if (sortBy === 'wait') return a.estimatedWaitMin - b.estimatedWaitMin;
      if (sortBy === 'rating') return b.rating - a.rating;
      if (sortBy === 'queue') return a.currentQueueCount - b.currentQueueCount;
      return 0;
    });

  const handleBook = (srv) => {
    setActiveBookingService(srv);
    setBookingModalOpen(true);
  };

  return (
    <div className="min-h-screen bg-[#F7F9FC] py-12 md:py-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Page Header */}
        <div className="text-center max-w-3xl mx-auto mb-12">
          <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-pastel-mint text-[#14213D] text-xs font-bold uppercase tracking-wider mb-3 border border-emerald-200">
            <Sparkles className="w-3.5 h-3.5 text-[#2563EB]" />
            Live Venues Directory
          </span>
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-display font-extrabold text-[#14213D] tracking-tight">
            Explore Services & Book Tokens
          </h1>
          <p className="text-sm sm:text-base text-[#718096] mt-3">
            Search top-tier hospitals, banks, public registries, and tech lounges. Reserve your spot before you leave your doorstep.
          </p>
        </div>

        {/* Filter & Search Bar */}
        <div className="bg-white rounded-3xl p-6 shadow-soft border border-gray-200/80 mb-10 space-y-4">
          <div className="flex flex-col md:flex-row gap-4 items-center justify-between">
            {/* Search Input */}
            <div className="relative flex-1 w-full">
              <Search className="w-4 h-4 text-gray-400 absolute left-4 top-3.5" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search by facility name, specialty, or neighborhood..."
                className="w-full pl-11 pr-4 py-3 bg-gray-50 hover:bg-gray-50/80 focus:bg-white text-xs font-semibold text-[#263238] rounded-2xl border border-gray-200 focus:border-[#2563EB] outline-none transition-all"
              />
            </div>

            {/* Sort Dropdown */}
            <div className="flex items-center gap-2 w-full md:w-auto">
              <span className="text-xs font-bold text-[#718096] whitespace-nowrap">Sort By:</span>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="px-4 py-3 bg-gray-50 border border-gray-200 rounded-2xl text-xs font-bold text-[#14213D] outline-none cursor-pointer hover:bg-white transition-all flex-1 md:flex-initial"
              >
                <option value="wait">Shortest Estimated Wait</option>
                <option value="rating">Highest Visitor Rating</option>
                <option value="queue">Fewest People in Queue</option>
              </select>
            </div>
          </div>

          {/* Category Pills */}
          <div className="flex items-center gap-2 overflow-x-auto pt-2 no-scrollbar">
            {CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                onClick={() => setSelectedCategory(cat.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all flex items-center gap-1.5 border ${
                  selectedCategory === cat.id
                    ? 'bg-[#14213D] text-white border-[#14213D] shadow-sm'
                    : 'bg-white text-[#718096] hover:text-[#263238] border-gray-200'
                }`}
              >
                <span>{cat.name}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Results Counter */}
        <div className="flex items-center justify-between mb-6 px-1">
          <p className="text-xs text-[#718096]">
            Showing <strong className="text-[#14213D]">{filtered.length}</strong> available facilities
          </p>
          <span className="text-xs font-semibold text-emerald-800 bg-pastel-mint px-2.5 py-0.5 rounded-full">
            All Desks Open Today
          </span>
        </div>

        {/* Services Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          <AnimatePresence>
            {filtered.map((service, idx) => (
              <motion.div
                key={service.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.3, delay: idx * 0.05 }}
                className="bg-white rounded-3xl border border-gray-200/80 shadow-soft hover:shadow-soft-md transition-all flex flex-col justify-between overflow-hidden"
              >
                {/* Header */}
                <div className={`p-6 pb-5 ${service.themeBg} border-b ${service.themeBorder}`}>
                  <div className="flex items-start justify-between">
                    <div className="p-3 bg-white rounded-2xl shadow-sm border border-white">
                      {getIcon(service.icon)}
                    </div>
                    <span className="px-3 py-1 rounded-full text-[11px] font-bold bg-white/90 text-[#14213D] border border-white">
                      {service.categoryLabel}
                    </span>
                  </div>

                  <h3 className="text-lg font-bold text-[#14213D] mt-4">{service.name}</h3>
                  <p className="text-xs text-[#718096] mt-1">{service.tagline}</p>
                </div>

                {/* Details */}
                <div className="p-6 pt-5 space-y-4 flex-1 flex flex-col justify-between">
                  <div className="grid grid-cols-2 gap-2 p-3 rounded-2xl bg-gray-50 border border-gray-100 text-xs">
                    <div>
                      <span className="text-[10px] text-[#718096] block">In Line Now</span>
                      <span className="font-extrabold text-[#14213D] text-sm">
                        {service.currentQueueCount} people
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] text-[#718096] block">Est. Waiting Time</span>
                      <span className="font-extrabold text-emerald-800 text-sm">
                        ~{service.estimatedWaitMin} mins
                      </span>
                    </div>
                  </div>

                  <div className="space-y-1.5 text-xs text-[#718096]">
                    <div className="flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-gray-400" />
                      <span className="truncate">{service.address}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-gray-400" />
                      <span>{service.openHours}</span>
                    </div>
                  </div>

                  {/* Available Desks */}
                  <div className="space-y-1 pt-1">
                    <span className="text-[10px] uppercase font-bold text-[#718096] block">
                      Services Provided:
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {service.subServices.map((sub) => (
                        <span
                          key={sub.id}
                          className="text-[10px] bg-gray-50 border border-gray-200 px-2 py-0.5 rounded-md text-gray-700"
                        >
                          {sub.name}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Card Button */}
                  <div className="pt-2">
                    <button
                      onClick={() => handleBook(service)}
                      className="w-full py-3 px-4 rounded-2xl bg-[#14213D] hover:bg-[#1D4ED8] text-white text-xs font-bold tracking-wide shadow-sm hover:shadow-soft transition-all flex items-center justify-center gap-2"
                    >
                      <span>Book Digital Token</span>
                      <ArrowRight className="w-3.5 h-3.5 text-[#2563EB]" />
                    </button>
                  </div>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </div>

      <BookingModal
        isOpen={bookingModalOpen}
        onClose={() => setBookingModalOpen(false)}
        initialService={activeBookingService}
      />
    </div>
  );
};
