export type Tone = 'ok' | 'warn' | 'error' | 'neutral' | 'pending';

export function toneForStatus(status: number | null): Tone {
  if (status === null) return 'error';
  if (status >= 200 && status < 300) return 'ok';
  if (status === 409 || status === 429) return 'warn';
  if (status === 501) return 'warn';
  if (status >= 400 && status < 500) return 'warn';
  return 'error';
}
