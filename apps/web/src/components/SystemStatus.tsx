import { useCallback, useEffect, useState } from 'react';
import { API_BASE, checkReadiness, isRecord, type ApiResult } from '../api';
import type { Tone } from '../status';
import { StatusBadge } from './StatusBadge';

type HealthState =
  | { kind: 'loading' }
  | { kind: 'ready'; result: ApiResult }
  | { kind: 'degraded'; result: ApiResult }
  | { kind: 'unreachable'; result: ApiResult };

function toneFor(health: HealthState): Tone {
  if (health.kind === 'ready') return 'ok';
  if (health.kind === 'loading') return 'pending';
  return 'error';
}

function labelFor(health: HealthState): string {
  if (health.kind === 'ready') return 'Ready';
  if (health.kind === 'loading') return 'Checking';
  if (health.kind === 'unreachable') return 'Unreachable';
  return 'Degraded';
}

function databaseState(body: unknown): string {
  if (!isRecord(body) || !isRecord(body.checks)) return 'unknown';
  const database = body.checks.database;
  return typeof database === 'string' ? database : 'unknown';
}

export function SystemStatus() {
  const [health, setHealth] = useState<HealthState>({ kind: 'loading' });
  const [checking, setChecking] = useState(true);
  const [checkedAt, setCheckedAt] = useState<string | null>(null);

  const refresh = useCallback(async (showSpinner = false) => {
    if (showSpinner) setChecking(true);
    const result = await checkReadiness();

    if (result.status === null) {
      setHealth({ kind: 'unreachable', result });
    } else if (result.ok && result.status === 200) {
      setHealth({ kind: 'ready', result });
    } else {
      setHealth({ kind: 'degraded', result });
    }

    setCheckedAt(new Date().toISOString());
    setChecking(false);
  }, []);

  useEffect(() => {
    const initial = window.setTimeout(() => void refresh(), 0);
    const interval = window.setInterval(() => void refresh(), 30_000);
    return () => {
      window.clearTimeout(initial);
      window.clearInterval(interval);
    };
  }, [refresh]);

  const body = health.kind === 'loading' ? null : health.result.body;
  const latency = health.kind === 'loading' ? null : health.result.durationMs;
  const database = databaseState(body);

  return (
    <section className="card status-card" id="status" aria-labelledby="status-title">
      <div className="card-heading">
        <div>
          <p className="eyebrow">Live check</p>
          <h2 id="status-title">System readiness</h2>
        </div>
        <StatusBadge tone={toneFor(health)}>{labelFor(health)}</StatusBadge>
      </div>

      <dl className="status-list">
        <div>
          <dt>API readiness</dt>
          <dd>{health.kind === 'loading' ? 'Checking /api/health/ready…' : labelFor(health)}</dd>
        </div>
        <div>
          <dt>PostgreSQL</dt>
          <dd>{database === 'unknown' ? 'Not reported' : database}</dd>
        </div>
        <div>
          <dt>Round trip</dt>
          <dd>{latency === null ? '—' : `${latency} ms`}</dd>
        </div>
        <div>
          <dt>Last checked</dt>
          <dd>{checkedAt ? new Date(checkedAt).toLocaleTimeString() : 'Never'}</dd>
        </div>
      </dl>

      <p className="status-endpoint">
        <span>Endpoint</span>
        <code>{API_BASE || window.location.origin}/api/health/ready</code>
      </p>

      {health.kind === 'unreachable' ? (
        <div className="callout callout-error" role="alert">
          <strong>The API is not reachable.</strong>
          <p>
            Start it with <code>pnpm dev:api</code> and make sure PostgreSQL is available on the
            configured port.
          </p>
        </div>
      ) : null}

      <button
        type="button"
        className="button button-secondary button-full"
        onClick={() => void refresh(true)}
        disabled={checking}
      >
        {checking ? 'Checking…' : 'Check now'}
      </button>
      <p className="card-note">Automatically rechecked every 30 seconds.</p>
    </section>
  );
}
