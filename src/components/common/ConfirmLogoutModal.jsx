import React from 'react';
import { LogOut, AlertTriangle } from 'lucide-react';
import { Modal } from './Modal';

export const ConfirmLogoutModal = ({
  isOpen,
  onClose,
  onConfirm,
  roleLabel = 'Account',
}) => {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Confirm Logout"
      subtitle={`Sign out of your ${roleLabel} session`}
      maxWidth="max-w-md"
    >
      <div className="space-y-5">
        <div className="flex items-start gap-3.5 p-4 rounded-xl bg-amber-50/70 border border-amber-200/80">
          <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center flex-shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div className="text-sm text-slate-700 leading-relaxed">
            <p className="font-semibold text-slate-900">
              Are you sure you want to log out?
            </p>
            <p className="text-xs text-slate-600 mt-1">
              Any unsaved local form drafts will be cleared, and you will return as an unauthenticated visitor.
            </p>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="h-10 px-5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onConfirm();
            }}
            className="h-10 px-5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold shadow-sm transition-colors inline-flex items-center gap-2"
          >
            <LogOut className="w-4 h-4" />
            <span>Yes, Logout</span>
          </button>
        </div>
      </div>
    </Modal>
  );
};
