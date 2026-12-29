import { AlertTriangle } from 'lucide-react';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  danger?: boolean;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel,
  danger = true,
  loading = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
    >
      <div
        className="fixed inset-0 bg-slate-900/50 backdrop-blur-[2px]"
        onClick={loading ? undefined : onCancel}
      />
      <div className="relative w-full max-w-sm bg-white border border-slate-200 rounded-xl p-6 shadow-xl animate-settle-in">
        <div
          className={`w-11 h-11 rounded-full flex items-center justify-center mx-auto mb-3.5 ${
            danger ? 'bg-red-50 text-red-600' : 'bg-brand-tint text-brand'
          }`}
        >
          <AlertTriangle className="w-5 h-5" />
        </div>
        <h3
          id="confirm-dialog-title"
          className="text-base font-bold text-slate-900 text-center"
        >
          {title}
        </h3>
        <p className="text-sm text-slate-600 text-center mt-1.5 leading-relaxed">
          {message}
        </p>
        <div className="flex items-center gap-2.5 mt-5">
          <button
            type="button"
            disabled={loading}
            onClick={onCancel}
            className="flex-1 px-4 py-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-sm font-semibold transition-colors disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={onConfirm}
            className={`flex-1 px-4 py-2.5 rounded-lg text-white text-sm font-semibold transition-colors disabled:opacity-60 ${
              danger
                ? 'bg-red-600 hover:bg-red-700'
                : 'bg-brand hover:bg-brand-hover'
            }`}
          >
            {loading ? 'Working...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
