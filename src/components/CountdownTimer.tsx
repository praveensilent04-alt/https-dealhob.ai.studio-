import { useEffect, useState } from 'react';
import { Clock } from 'lucide-react';

/**
 * Single shared 1-second clock hook so all visible deal countdown timers
 * tick synchronously using one interval instead of one per card.
 */
export function useNow(intervalMs = 1000): number {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => {
      setNow(Date.now());
    }, intervalMs);
    return () => window.clearInterval(id);
  }, [intervalMs]);

  return now;
}

export type ExpiryState = 'none' | 'active' | 'soon' | 'urgent' | 'expired';

export interface CountdownSummary {
  state: ExpiryState;
  label: string;
  compactLabel: string;
  remainingMs: number;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function getCountdownSummary(
  expiresAt: Date | null,
  nowMs: number,
): CountdownSummary {
  if (!expiresAt) {
    return {
      state: 'none',
      label: 'No expiry',
      compactLabel: 'No expiry',
      remainingMs: Number.POSITIVE_INFINITY,
    };
  }

  const remainingMs = expiresAt.getTime() - nowMs;
  if (remainingMs <= 0) {
    return {
      state: 'expired',
      label: 'Offer expired',
      compactLabel: 'Expired',
      remainingMs: 0,
    };
  }

  const totalSeconds = Math.floor(remainingMs / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (days >= 1) {
    return {
      state: 'active',
      label: `Ends in ${days}d ${pad2(hours)}h ${pad2(minutes)}m`,
      compactLabel: `${days}d ${pad2(hours)}h left`,
      remainingMs,
    };
  }

  if (hours >= 1) {
    return {
      state: 'soon',
      label: `Ends in ${pad2(hours)}h ${pad2(minutes)}m ${pad2(seconds)}s`,
      compactLabel: `${pad2(hours)}:${pad2(minutes)}:${pad2(seconds)}`,
      remainingMs,
    };
  }

  return {
    state: 'urgent',
    label: `Ends in ${pad2(minutes)}m ${pad2(seconds)}s`,
    compactLabel: `${pad2(minutes)}m ${pad2(seconds)}s`,
    remainingMs,
  };
}

interface CountdownTimerProps {
  expiresAt: Date | null;
  nowMs: number;
  compact?: boolean;
  showWhenEmpty?: boolean;
  className?: string;
}

export function CountdownTimer({
  expiresAt,
  nowMs,
  compact = false,
  showWhenEmpty = false,
  className = '',
}: CountdownTimerProps) {
  const summary = getCountdownSummary(expiresAt, nowMs);

  if (summary.state === 'none' && !showWhenEmpty) {
    return null;
  }

  const colorClass =
    summary.state === 'urgent'
      ? 'text-brand font-semibold'
      : summary.state === 'soon'
        ? 'text-amber-700 font-semibold'
        : summary.state === 'expired'
          ? 'text-slate-400 font-medium'
          : summary.state === 'active'
            ? 'text-slate-600 font-medium'
            : 'text-slate-400 font-normal';

  return (
    <span
      className={`inline-flex items-center gap-1.5 font-mono tabular-nums text-[11px] leading-none whitespace-nowrap ${colorClass} ${className}`}
      title={
        expiresAt
          ? `Expires ${expiresAt.toLocaleString('en-IN', {
              dateStyle: 'medium',
              timeStyle: 'short',
            })}`
          : undefined
      }
    >
      {summary.state !== 'none' && (
        <Clock className="w-3 h-3 shrink-0" aria-hidden="true" />
      )}
      <span>{compact ? summary.compactLabel : summary.label}</span>
    </span>
  );
}
