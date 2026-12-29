import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle2, AlertTriangle, X, Bell } from 'lucide-react';
import { useQueue } from '../../context/QueueContext';

export const ToastContainer = () => {
  const { toasts, removeToast } = useQueue();

  const getIcon = (type) => {
    switch (type) {
      case 'success':
        return <CheckCircle2 className="w-5 h-5 text-emerald-600 flex-shrink-0" />;
      case 'warning':
        return <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0" />;
      case 'error':
        return <AlertTriangle className="w-5 h-5 text-rose-600 flex-shrink-0" />;
      default:
        return <Bell className="w-5 h-5 text-[#2563EB] flex-shrink-0" />;
    }
  };

  const getBorderColor = (type) => {
    switch (type) {
      case 'success':
        return 'border-emerald-200 bg-white/95';
      case 'warning':
        return 'border-amber-200 bg-white/95';
      default:
        return 'border-[#2563EB]/25 bg-white/95';
    }
  };

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-2.5 max-w-sm w-full pointer-events-none px-4 sm:px-0">
      <AnimatePresence>
        {toasts.map((toast) => (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, y: 20, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.94, transition: { duration: 0.18 } }}
            className={`pointer-events-auto flex items-start gap-3 p-4 rounded-2xl shadow-soft-lg border backdrop-blur-md ${getBorderColor(
              toast.type
            )}`}
          >
            <div className="p-1.5 rounded-xl bg-[#EAF2FF] mt-0.5">
              {getIcon(toast.type)}
            </div>
            <div className="flex-1 pr-1">
              <h4 className="text-xs font-bold text-[#14213D] tracking-wide uppercase">
                {toast.title}
              </h4>
              <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                {toast.message}
              </p>
            </div>
            <button
              onClick={() => removeToast(toast.id)}
              className="p-1 text-slate-400 hover:text-slate-700 transition-colors rounded-lg hover:bg-slate-100"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
};
