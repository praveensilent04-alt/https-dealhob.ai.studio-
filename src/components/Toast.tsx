import { AlertCircle, CheckCircle2, Info } from 'lucide-react';

export type ToastTone = 'success' | 'info' | 'error';

export interface ToastMessage {
  id: number;
  text: string;
  tone: ToastTone;
}

interface ToastProps {
  toast: ToastMessage | null;
}

export function Toast({ toast }: ToastProps) {
  if (!toast) return null;

  const Icon =
    toast.tone === 'error'
      ? AlertCircle
      : toast.tone === 'info'
        ? Info
        : CheckCircle2;

  const iconColor =
    toast.tone === 'error'
      ? 'text-red-400'
      : toast.tone === 'info'
        ? 'text-sky-400'
        : 'text-emerald-400';

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-5 right-5 z-50 animate-settle-in"
    >
      <div className="bg-slate-900 text-white text-sm font-medium px-4 py-3 rounded-lg shadow-lg flex items-center gap-2.5">
        <Icon className={`w-4 h-4 shrink-0 ${iconColor}`} />
        <span>{toast.text}</span>
      </div>
    </div>
  );
}
