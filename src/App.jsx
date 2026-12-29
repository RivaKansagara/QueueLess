import React, { useState } from 'react';
import { BrowserRouter as Router, Routes, Route, useLocation } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { QueueProvider } from './context/QueueContext';
import { LiveCounterTicker } from './components/common/LiveCounterTicker';
import { Navbar } from './components/layout/Navbar';
import { Footer } from './components/layout/Footer';
import { ToastContainer } from './components/common/ToastContainer';
import { BookingModal } from './components/booking/BookingModal';

import { HomePage } from './pages/HomePage';
import { ExploreBusinessesPage } from './pages/ExploreBusinessesPage';
import { BusinessDetailsPage } from './pages/BusinessDetailsPage';
import { BusinessRegistrationPage } from './pages/BusinessRegistrationPage';
import { CustomerDashboardPage } from './pages/CustomerDashboardPage';
import { CustomerSettingsPage } from './pages/CustomerSettingsPage';
import { BusinessAdminDashboardPage } from './pages/BusinessAdminDashboardPage';
import { StaffDashboardPage } from './pages/StaffDashboardPage';
import { LiveTrackPage } from './pages/LiveTrackPage';
import { MyTokensPage } from './pages/MyTokensPage';
import { KioskCheckInPage } from './pages/KioskCheckInPage';
import { HowItWorksPage } from './pages/HowItWorksPage';
import { AboutPage } from './pages/AboutPage';
import { ContactPage } from './pages/ContactPage';
import { LoginPage } from './pages/LoginPage';
import { DesignSystemPage } from './pages/DesignSystemPage';
import { ProtectedRoute } from './components/common/ProtectedRoute';

// Scroll to top on route change
function ScrollToTop() {
  const { pathname } = useLocation();
  React.useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

// Inner App Layout
function AppContent() {
  const location = useLocation();
  const [globalBookingOpen, setGlobalBookingOpen] = useState(false);

  // In full-screen Kiosk or dedicated role dashboards (Admin, Staff, Customer Sidebar Portal),
  // hide public horizontal navbar, ticker, and footer so dedicated vertical sidebar immersion is preserved
  const isDedicatedWorkstation =
    location.pathname.startsWith('/admin') ||
    location.pathname.startsWith('/staff') ||
    location.pathname.startsWith('/user') ||
    location.pathname === '/my-tokens' ||
    location.pathname === '/kiosk' ||
    location.pathname === '/operator';

  return (
    <div className="flex flex-col min-h-screen bg-[#F7F9FC] text-[#14213D] font-sans antialiased selection:bg-[#EAF2FF] selection:text-[#2563EB]">
      <ScrollToTop />

      {!isDedicatedWorkstation && location.pathname !== '/' && <LiveCounterTicker />}
      {!isDedicatedWorkstation && <Navbar onOpenBooking={() => setGlobalBookingOpen(true)} />}

      <main className="flex-grow">
        <Routes>
          {/* Public Landing & Directory */}
          <Route path="/" element={<HomePage />} />
          <Route path="/explore" element={<ExploreBusinessesPage />} />
          <Route path="/services" element={<ExploreBusinessesPage />} />
          <Route path="/business/:id" element={<BusinessDetailsPage />} />
          <Route path="/register-business" element={<BusinessRegistrationPage />} />

          {/* Customer / User Portal (Protected) */}
          <Route
            path="/user/dashboard"
            element={
              <ProtectedRoute>
                <CustomerDashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/user/settings"
            element={
              <ProtectedRoute>
                <CustomerSettingsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/my-tokens"
            element={
              <ProtectedRoute>
                <MyTokensPage />
              </ProtectedRoute>
            }
          />

          {/* Role Workstation Dashboards */}
          <Route
            path="/admin/dashboard"
            element={
              <ProtectedRoute allowedRoles={['admin', 'business_admin']}>
                <BusinessAdminDashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin"
            element={
              <ProtectedRoute allowedRoles={['admin', 'business_admin']}>
                <BusinessAdminDashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/staff"
            element={
              <ProtectedRoute allowedRoles={['admin', 'business_admin']}>
                <BusinessAdminDashboardPage initialTab="staff" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/staff/dashboard"
            element={
              <ProtectedRoute allowedRoles={['staff']}>
                <StaffDashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/operator"
            element={
              <ProtectedRoute allowedRoles={['staff']}>
                <StaffDashboardPage />
              </ProtectedRoute>
            }
          />

          {/* Tracking, Kiosk & Support Pages */}
          <Route path="/track" element={<LiveTrackPage />} />
          <Route path="/kiosk" element={<KioskCheckInPage />} />
          <Route path="/how-it-works" element={<HowItWorksPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/design-system" element={<DesignSystemPage />} />

          {/* Catch-all fallback */}
          <Route path="*" element={<HomePage />} />
        </Routes>
      </main>

      {!isDedicatedWorkstation && <Footer />}

      {/* Global Toast Notification System */}
      <ToastContainer />

      {/* Global Booking Modal */}
      <BookingModal
        isOpen={globalBookingOpen}
        onClose={() => setGlobalBookingOpen(false)}
      />
    </div>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <QueueProvider>
        <Router>
          <AppContent />
        </Router>
      </QueueProvider>
    </MotionConfig>
  );
}
