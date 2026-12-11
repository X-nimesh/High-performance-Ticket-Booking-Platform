import type { ReactNode } from 'react';
import type { Tone } from '../status';

const labels: Record<Tone, string> = {
  ok: 'OK',
  warn: 'Attention',
  error: 'Error',
  neutral: 'Info',
  pending: 'Checking',
};

export function StatusBadge({ tone, children }: { tone: Tone; children?: ReactNode }) {
  return (
    <span className={`status-badge status-badge-${tone}`}>
      <span className="status-dot" aria-hidden="true" />
      {children ?? labels[tone]}
    </span>
  );
}
