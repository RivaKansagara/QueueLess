import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Clock,
  Users,
  Star,
  MapPin,
  ArrowRight,
  ShieldCheck,
  CheckCircle,
  Stethoscope,
  Landmark,
  Building2,
  Laptop,
  Sparkles,
  FlaskConical,
  LayoutGrid,
} from 'lucide-react';
import { CATEGORIES } from '../../data/servicesData';
import { useQueue } from '../../context/QueueContext';

export const ServiceCategories = ({ onBookService }) => {
  const [selectedCategory, setSelectedCategory] = useState('all');
  const { services } = useQueue();

  const filteredServices =
    selectedCategory === 'all'
      ? services
      : services.filter((s) => s.category === selectedCategory);

  const getIcon = (iconName) => {
    switch (iconName) {
      case 'Stethoscope':
        return <Stethoscope className="w-5 h-5 text-emerald-700" />;
      case 'Landmark':
        return <Landmark className="w-5 h-5 text-purple-700" />;
      case 'Building2':
        return <Building2 className="w-5 h-5 text-orange-700" />;
      case 'Laptop':
        return <Laptop className="w-5 h-5 text-sky-700" />;
      case 'Sparkles':
        return <Sparkles className="w-5 h-5 text-pink-700" />;
      case 'FlaskConical':
        return <FlaskConical className="w-5 h-5 text-amber-700" />;
      default:
        return <LayoutGrid className="w-5 h-5 text-gray-700" />;
    }
  };

  const getPastelPill = (pastel) => {
    switch (pastel) {
      case 'mint':
        return 'bg-pastel-mint text-[#285D4B] border-emerald-200';
      case 'lavender':
        return 'bg-pastel-lavender text-purple-900 border-purple-200';
      case 'peach':
        return 'bg-pastel-peach text-orange-900 border-orange-200';
      case 'sky':
        return 'bg-pastel-sky text-sky-900 border-sky-200';
      case 'pink':
        return 'bg-pastel-pink text-pink-900 border-pink-200';
      case 'yellow':
        return 'bg-pastel-yellow text-amber-900 border-amber-200';
      default:
        return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  return (
    <section className="py-20 bg-[#FAFBFC] relative">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="text-center max-w-3xl mx-auto mb-12">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-pastel-mint/80 text-[#285D4B] text-xs font-bold uppercase tracking-wider mb-3 border border-[#63B995]/30">
            <Sparkles className="w-3.5 h-3.5 text-[#63B995]" />
            Supported Sectors
          </div>
          <h2 className="text-3xl sm:text-4xl font-display font-extrabold text-[#285D4B] tracking-tight">
            Book Tokens Across Premier Venues
          </h2>
          <p className="text-sm sm:text-base text-[#718096] mt-3 leading-relaxed">
            Eliminate hours in crowded waiting halls. From urgent outpatient care to passport renewals, secure your spot instantly.
          </p>
        </div>

        {/* Category Filters */}
        <div className="flex items-center justify-start sm:justify-center gap-2 overflow-x-auto pb-4 mb-10 no-scrollbar">
          {CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setSelectedCategory(cat.id)}
              className={`px-4 py-2.5 rounded-2xl text-xs font-semibold whitespace-nowrap transition-all duration-200 flex items-center gap-2 border ${
                selectedCategory === cat.id
                  ? 'bg-[#285D4B] text-white border-[#285D4B] shadow-soft'
                  : 'bg-white text-[#718096] hover:text-[#263238] border-gray-200 hover:border-gray-300'
              }`}
            >
              <span>{cat.name}</span>
            </button>
          ))}
        </div>

        {/* Services Grid with Staggered Framer Motion */}
        <motion.div layout className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
          <AnimatePresence>
            {filteredServices.map((service, index) => (
              <motion.div
                key={service.id}
                layout
                initial={{ opacity: 0, y: 30 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95 }}
                transition={{ duration: 0.4, delay: index * 0.08 }}
                whileHover={{ y: -6, transition: { duration: 0.2 } }}
                className="bg-white rounded-3xl border border-gray-200/80 shadow-soft hover:shadow-soft-md transition-shadow overflow-hidden flex flex-col justify-between group"
              >
                {/* Top Banner with soft pastel background */}
                <div className={`p-6 pb-5 ${service.themeBg} border-b ${service.themeBorder} relative`}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="p-3 bg-white rounded-2xl shadow-sm border border-white">
                      {getIcon(service.icon)}
                    </div>
                    <span
                      className={`px-3 py-1 rounded-full text-[11px] font-bold border ${getPastelPill(
                        service.pastel
                      )}`}
                    >
                      {service.categoryLabel}
                    </span>
                  </div>

                  <h3 className="text-lg font-bold text-[#285D4B] mt-4 tracking-tight group-hover:text-emerald-900 transition-colors">
                    {service.name}
                  </h3>
                  <p className="text-xs text-[#718096] mt-1 line-clamp-1">{service.tagline}</p>
                </div>

                {/* Body Info */}
                <div className="p-6 pt-5 space-y-4 flex-1 flex flex-col justify-between">
                  {/* Queue Stats Bar */}
                  <div className="grid grid-cols-2 gap-2.5 p-3 rounded-2xl bg-gray-50/80 border border-gray-100 text-xs">
                    <div>
                      <span className="text-[11px] text-[#718096] block flex items-center gap-1">
                        <Users className="w-3 h-3 text-[#63B995]" />
                        In Queue Now
                      </span>
                      <span className="font-extrabold text-[#285D4B] text-sm">
                        {service.currentQueueCount} people
                      </span>
                    </div>

                    <div>
                      <span className="text-[11px] text-[#718096] block flex items-center gap-1">
                        <Clock className="w-3 h-3 text-[#63B995]" />
                        Estimated Wait
                      </span>
                      <span className="font-extrabold text-emerald-800 text-sm">
                        ~{service.estimatedWaitMin} mins
                      </span>
                    </div>
                  </div>

                  {/* Location & Rating */}
                  <div className="space-y-2 text-xs text-[#718096]">
                    <div className="flex items-center gap-1.5 truncate">
                      <MapPin className="w-3.5 h-3.5 text-gray-400 flex-shrink-0" />
                      <span className="truncate">{service.location}</span>
                    </div>
                    <div className="flex items-center justify-between text-[11px]">
                      <div className="flex items-center gap-1 text-amber-500 font-bold">
                        <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                        <span>{service.rating}</span>
                        <span className="text-gray-400 font-normal">({service.reviewsCount})</span>
                      </div>
                      <span className="text-emerald-800 font-medium bg-emerald-50 px-2 py-0.5 rounded-md">
                        {service.activeCounters} Counters Active
                      </span>
                    </div>
                  </div>

                  {/* Sub-services pills */}
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {service.subServices.slice(0, 2).map((sub) => (
                      <span
                        key={sub.id}
                        className="text-[10px] bg-gray-50 text-gray-600 px-2 py-0.5 rounded-lg border border-gray-100"
                      >
                        {sub.name}
                      </span>
                    ))}
                    {service.subServices.length > 2 && (
                      <span className="text-[10px] text-gray-400 self-center">
                        +{service.subServices.length - 2} more
                      </span>
                    )}
                  </div>

                  {/* Action Button */}
                  <div className="pt-2">
                    <button
                      onClick={() => onBookService(service)}
                      className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-2xl bg-[#285D4B] hover:bg-[#1b3f33] text-white text-xs font-bold tracking-wide shadow-sm hover:shadow-soft transition-all group-hover:scale-[1.01]"
                    >
                      <span>Book Digital Token</span>
                      <ArrowRight className="w-3.5 h-3.5 text-[#63B995] transition-transform group-hover:translate-x-1" />
                    </button>
                  </div>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </motion.div>
      </div>
    </section>
  );
};
