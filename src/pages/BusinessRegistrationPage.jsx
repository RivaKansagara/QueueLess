import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Building2,
  Mail,
  Phone,
  MapPin,
  User,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  FileText,
} from 'lucide-react';
import { useQueue } from '../context/QueueContext';
import { Logo } from '../components/common/Logo';
import { registerBusinessApi } from '../utils/apiClient';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const BusinessRegistrationPage = () => {
  const { addToast } = useQueue();

  const [formData, setFormData] = useState({
    businessName: '',
    businessType: 'healthcare',
    ownerName: '',
    email: '',
    phone: '',
    address: '',
    city: '',
    state: '',
    description: '',
  });

  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState({});
  const [submittedRequest, setSubmittedRequest] = useState(null);

  const validate = () => {
    const errs = {};
    if (formData.businessName.trim().length < 2) {
      errs.businessName = 'Business name must be at least 2 characters.';
    }
    if (formData.ownerName.trim().length < 2) {
      errs.ownerName = 'Owner / contact person name is required.';
    }
    if (!EMAIL_REGEX.test(formData.email.trim())) {
      errs.email = 'Please enter a valid business email address.';
    }
    if (formData.phone.replace(/\D/g, '').length < 7) {
      errs.phone = 'Please enter a valid mobile number.';
    }
    if (formData.address.trim().length < 4) {
      errs.address = 'Please provide the complete business address.';
    }
    if (formData.city.trim().length < 2) {
      errs.city = 'City is required.';
    }
    if (formData.state.trim().length < 2) {
      errs.state = 'State is required.';
    }
    return errs;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;

    const validationErrors = validate();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setErrors({});
    setSubmitting(true);
    try {
      const res = await registerBusinessApi({
        businessName: formData.businessName.trim(),
        businessType: formData.businessType,
        ownerName: formData.ownerName.trim(),
        email: formData.email.trim(),
        phone: formData.phone.trim(),
        address: formData.address.trim(),
        city: formData.city.trim(),
        state: formData.state.trim(),
        description: formData.description.trim(),
      });

      setSubmittedRequest(res?.request || { ...formData, status: 'pending' });
      addToast({
        title: 'Registration Request Submitted',
        message: 'Your business application has been saved for Admin review.',
        type: 'success',
      });
    } catch (err) {
      setErrors({
        general: err.message || 'Unable to submit business registration.',
        ...(err.field ? { [err.field]: err.message } : {}),
      });
      addToast({
        title: 'Submission Error',
        message: err.message || 'Unable to submit business registration.',
        type: 'error',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F9FC] py-12 sm:py-16 px-4 flex items-center justify-center relative overflow-hidden">
      <div className="w-full max-w-2xl bg-white rounded-3xl p-6 sm:p-10 border border-slate-200 shadow-soft-lg space-y-7 relative z-10">
        <div className="text-center max-w-lg mx-auto">
          <Logo size="normal" className="justify-center mb-4" />
          <span className="text-[10px] font-black uppercase tracking-wider text-[#2563EB] bg-[#EAF2FF] px-3 py-1 rounded-full border border-[#2563EB]/25">
            Partner Onboarding Request
          </span>
          <h1 className="text-2xl sm:text-3xl font-display font-black text-[#14213D] mt-2.5">
            Register Your Business on QueueLess
          </h1>
          <p className="text-xs sm:text-sm text-[#64748B] mt-1.5 leading-relaxed">
            Submit your organization details for Admin review. Once approved, QueueLess provisions your unique Business ID, services, and staff credentials.
          </p>
        </div>

        {!submittedRequest ? (
          <form onSubmit={handleSubmit} noValidate className="space-y-4 text-xs">
            {errors.general && (
              <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-semibold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{errors.general}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="ql-label">Business Name *</label>
                <div className="relative">
                  <Building2 className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                  <input
                    type="text"
                    required
                    value={formData.businessName}
                    onChange={(e) => setFormData({ ...formData, businessName: e.target.value })}
                    placeholder="e.g. City Care Specialty Clinic"
                    className={`ql-input pl-10 ${errors.businessName ? 'border-rose-400 bg-rose-50/40' : ''}`}
                  />
                </div>
                {errors.businessName && (
                  <p className="text-[11px] text-rose-600 font-medium mt-1">{errors.businessName}</p>
                )}
              </div>

              <div>
                <label className="ql-label">Business Type *</label>
                <select
                  value={formData.businessType}
                  onChange={(e) => setFormData({ ...formData, businessType: e.target.value })}
                  className="ql-input cursor-pointer"
                >
                  <option value="healthcare">Hospitals & Clinics</option>
                  <option value="finance">Banks & Financial</option>
                  <option value="salons">Salons & Spas</option>
                  <option value="government">Government Offices</option>
                  <option value="service_centers">Service Centers</option>
                  <option value="other">Other Service Businesses</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="ql-label">Owner / Contact Person Name *</label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                  <input
                    type="text"
                    required
                    value={formData.ownerName}
                    onChange={(e) => setFormData({ ...formData, ownerName: e.target.value })}
                    placeholder="e.g. Dr. Ananya Verma"
                    className={`ql-input pl-10 ${errors.ownerName ? 'border-rose-400 bg-rose-50/40' : ''}`}
                  />
                </div>
                {errors.ownerName && (
                  <p className="text-[11px] text-rose-600 font-medium mt-1">{errors.ownerName}</p>
                )}
              </div>

              <div>
                <label className="ql-label">Email Address *</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                  <input
                    type="email"
                    required
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    placeholder="contact@yourbusiness.com"
                    className={`ql-input pl-10 ${errors.email ? 'border-rose-400 bg-rose-50/40' : ''}`}
                  />
                </div>
                {errors.email && (
                  <p className="text-[11px] text-rose-600 font-medium mt-1">{errors.email}</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="ql-label">Mobile Number *</label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                  <input
                    type="tel"
                    required
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    placeholder="+91 98765 43210"
                    className={`ql-input pl-10 ${errors.phone ? 'border-rose-400 bg-rose-50/40' : ''}`}
                  />
                </div>
                {errors.phone && (
                  <p className="text-[11px] text-rose-600 font-medium mt-1">{errors.phone}</p>
                )}
              </div>

              <div>
                <label className="ql-label">Business Address *</label>
                <div className="relative">
                  <MapPin className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                  <input
                    type="text"
                    required
                    value={formData.address}
                    onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                    placeholder="e.g. 24 Link Road, Navrangpura"
                    className={`ql-input pl-10 ${errors.address ? 'border-rose-400 bg-rose-50/40' : ''}`}
                  />
                </div>
                {errors.address && (
                  <p className="text-[11px] text-rose-600 font-medium mt-1">{errors.address}</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="ql-label">City *</label>
                <input
                  type="text"
                  required
                  value={formData.city}
                  onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                  placeholder="e.g. Ahmedabad"
                  className={`ql-input ${errors.city ? 'border-rose-400 bg-rose-50/40' : ''}`}
                />
                {errors.city && (
                  <p className="text-[11px] text-rose-600 font-medium mt-1">{errors.city}</p>
                )}
              </div>

              <div>
                <label className="ql-label">State *</label>
                <input
                  type="text"
                  required
                  value={formData.state}
                  onChange={(e) => setFormData({ ...formData, state: e.target.value })}
                  placeholder="e.g. Gujarat"
                  className={`ql-input ${errors.state ? 'border-rose-400 bg-rose-50/40' : ''}`}
                />
                {errors.state && (
                  <p className="text-[11px] text-rose-600 font-medium mt-1">{errors.state}</p>
                )}
              </div>
            </div>

            <div>
              <label className="ql-label">Description (Optional)</label>
              <div className="relative">
                <FileText className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                <textarea
                  rows={3}
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Briefly describe your services, operating hours, or queue setup..."
                  className="w-full pl-10 pr-4 py-3 bg-[#F7F9FC] border border-slate-200 rounded-xl text-xs text-[#14213D] focus:bg-white focus:border-[#2563EB] outline-none resize-none"
                />
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              <Link
                to="/login"
                className="ql-btn-secondary h-11 justify-center sm:w-auto"
              >
                Back to Login
              </Link>
              <button
                type="submit"
                disabled={submitting}
                className="flex-1 h-11 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-60 text-white font-semibold text-xs tracking-wide uppercase shadow-sm transition-all flex items-center justify-center gap-2"
              >
                <span>{submitting ? 'Submitting Request...' : 'Submit Registration Request'}</span>
                <ArrowRight className="w-4 h-4 text-[#EAF2FF]" />
              </button>
            </div>
          </form>
        ) : (
          <div className="text-center py-6 space-y-4">
            <div className="w-16 h-16 rounded-2xl bg-[#EAF2FF] text-[#2563EB] mx-auto flex items-center justify-center">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <span className="inline-block px-3 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-bold uppercase tracking-wider">
              Status: {submittedRequest.status || 'Pending'} Approval
            </span>
            <h2 className="text-xl font-bold text-[#14213D]">Registration Request Received</h2>
            <p className="text-xs sm:text-sm text-slate-600 max-w-md mx-auto leading-relaxed">
              Your application for <strong>{submittedRequest.businessName}</strong> ({submittedRequest.city}, {submittedRequest.state}) has been saved in QueueLess for Admin verification.
            </p>
            <div className="pt-3 flex flex-wrap items-center justify-center gap-3">
              <Link
                to="/login"
                className="h-10 px-5 rounded-xl bg-[#14213D] text-white text-xs font-semibold shadow-sm inline-flex items-center"
              >
                Go to Login
              </Link>
              <Link
                to="/"
                className="h-10 px-5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold inline-flex items-center"
              >
                Return to Home
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
