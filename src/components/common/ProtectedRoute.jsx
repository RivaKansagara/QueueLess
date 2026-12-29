import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useQueue } from '../../context/QueueContext';

/**
 * Protects authenticated customer dashboard routes.
 * Unauthenticated visitors are redirected to /login preserving destination context.
 */
export const ProtectedRoute = ({ children, allowedRoles = ['customer'] }) => {
  const { currentUser, authLoading } = useQueue();
  const location = useLocation();

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#F7F9FC] flex items-center justify-center p-6">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-soft px-6 py-5 flex items-center gap-3">
          <span className="w-5 h-5 border-2 border-[#2563EB] border-t-transparent rounded-full animate-spin" />
          <span className="text-sm font-semibold text-[#14213D]">Verifying your session...</span>
        </div>
      </div>
    );
  }

  if (!currentUser) {
    return <Navigate to={`/login?next=${encodeURIComponent(location.pathname + location.search)}`} replace />;
  }

  if (allowedRoles.length > 0 && !allowedRoles.includes(currentUser.role)) {
    if (currentUser.role === 'admin' || currentUser.role === 'business_admin') {
      return <Navigate to="/admin/dashboard" replace />;
    }
    if (currentUser.role === 'staff') {
      return <Navigate to="/staff/dashboard" replace />;
    }
    if (currentUser.role === 'customer') {
      return <Navigate to="/user/dashboard" replace />;
    }
    return <Navigate to="/login" replace />;
  }

  return children;
};
