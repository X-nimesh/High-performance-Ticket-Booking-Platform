import { API_BASE } from './api';
import { BookingConsole } from './components/BookingConsole';
import { SystemStatus } from './components/SystemStatus';

const navItems = [
  { href: '#book', label: 'Book' },
  { href: '#status', label: 'Status' },
  { href: '#flow', label: 'Lifecycle' },
  { href: '#boundaries', label: 'Boundaries' },
];

export default function App() {
  return (
    <div className="app">
      <a className="skip-link" href="#main">
        Skip to content
      </a>

      <header className="site-header">
        <a className="brand" href="#top" aria-label="TechKraft booking platform home">
          <span className="brand-mark" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="21" height="21" fill="none">
              <path
                d="M4 9.5A2.5 2.5 0 0 1 6.5 7h11A2.5 2.5 0 0 1 20 9.5v1.25a2.25 2.25 0 0 0 0 4.5v1.25A2.5 2.5 0 0 1 17.5 19h-11A2.5 2.5 0 0 1 4 16.5v-1.25a2.25 2.25 0 0 0 0-4.5z"
                stroke="currentColor"
                strokeWidth="1.7"
              />
              <path d="M12 7v12" stroke="currentColor" strokeWidth="1.4" strokeDasharray="2 2.4" />
            </svg>
          </span>
          <span className="brand-text">
            <strong>TechKraft</strong>
            <span>Booking platform</span>
          </span>
        </a>

        <nav className="site-nav" aria-label="Page sections">
          {navItems.map((item) => (
            <a key={item.href} href={item.href}>
              {item.label}
            </a>
          ))}
        </nav>

        <span className="env-pill">
          <span className="env-dot" aria-hidden="true" />
          Scaffold
        </span>
      </header>

      <main id="main">
        <section className="hero" id="top">
          <div className="hero-copy">
            <span className="kicker">Senior Software Engineer assignment</span>
            <h1>A booking console that tells the truth about what is built.</h1>
            <p className="lede">
              The frontend, API contract, observability, tests, and AWS scaffold are in place. The
              booking transaction is intentionally reserved for the human owner, so this console
              surfaces the real <code>501</code> instead of pretending a booking succeeded.
            </p>

            <div className="hero-actions">
              <a className="button button-primary" href="#book">
                Exercise the API
              </a>
              <a className="button button-ghost" href="#boundaries">
                See the boundary
              </a>
            </div>

            <dl className="hero-facts">
              <div>
                <dt>Stack</dt>
                <dd>NestJS · Fastify · PostgreSQL</dd>
              </div>
              <div>
                <dt>Observability</dt>
                <dd>Prometheus · Grafana · OTel</dd>
              </div>
              <div>
                <dt>Booking engine</dt>
                <dd>Reserved for Nimesh</dd>
              </div>
            </dl>
          </div>

          <aside className="hero-panel" aria-label="Booking request path">
            <div className="panel-head">
              <span>Request path</span>
              <span className="panel-badge">POST /api/bookings</span>
            </div>

            <ol className="path-list">
              <li>
                <span className="path-index">01</span>
                <div>
                  <strong>Browser</strong>
                  <p>Customer session, transport validation, idempotency key, request ID.</p>
                </div>
              </li>
              <li>
                <span className="path-index">02</span>
                <div>
                  <strong>API edge</strong>
                  <p>DTO validation, rate limiting, timeouts, structured logs.</p>
                </div>
              </li>
              <li>
                <span className="path-index">03</span>
                <div>
                  <strong>Booking service</strong>
                  <p>Currently throws NotImplementedException.</p>
                </div>
              </li>
              <li className="path-reserved">
                <span className="path-index">04</span>
                <div>
                  <strong>Human-owned transaction</strong>
                  <p>Schema, locking, inventory mutation, idempotency semantics.</p>
                </div>
              </li>
            </ol>

            <div className="panel-foot">
              <span>Current response</span>
              <span className="code-pill">501 Not Implemented</span>
            </div>
          </aside>
        </section>

        <section className="fact-strip" aria-label="Scaffold facts">
          <div>
            <strong>5</strong>
            <span>Grafana dashboards provisioned</span>
          </div>
          <div>
            <strong>9</strong>
            <span>Prometheus alert rules</span>
          </div>
          <div>
            <strong>7</strong>
            <span>Incident runbooks</span>
          </div>
          <div>
            <strong>12</strong>
            <span>Architecture decision records</span>
          </div>
        </section>

        <section className="workspace" aria-label="Booking workspace">
          <div className="workspace-main">
            <BookingConsole />
          </div>

          <aside className="workspace-side">
            <SystemStatus />

            <section className="card boundary-mini" aria-labelledby="honesty-title">
              <p className="eyebrow">Ownership</p>
              <h2 id="honesty-title">What this page will not fake</h2>
              <ul className="check-list">
                <li>No invented events, inventory, availability, or prices.</li>
                <li>No simulated booking success.</li>
                <li>No claimed benchmark or SLO result.</li>
              </ul>
              <p className="card-note">
                Every request result is rendered verbatim from the browser exchange.
              </p>
            </section>
          </aside>
        </section>

        <section className="section" id="flow">
          <div className="section-heading">
            <p className="eyebrow">Request lifecycle</p>
            <h2>Where the scaffold ends and the human work begins</h2>
            <p>
              The transport and operational shell is complete. The correctness-critical path is
              deliberately left unimplemented rather than guessed.
            </p>
          </div>

          <div className="flow-grid">
            <article className="card flow-card">
              <span className="flow-number">01</span>
              <h3>Validated at the edge</h3>
              <p>
                Fastify validates the DTO, assigns a request ID, and applies rate limits and
                timeouts. Invalid input never reaches the domain.
              </p>
            </article>
            <article className="card flow-card">
              <span className="flow-number">02</span>
              <h3>Handed to the reserved engine</h3>
              <p>
                The service throws <code>NotImplementedException</code> today. Schema, locking, seat
                allocation, and idempotency semantics are human-owned.
              </p>
            </article>
            <article className="card flow-card">
              <span className="flow-number">03</span>
              <h3>Recorded at the boundary</h3>
              <p>
                Business metric interfaces exist for bookings, conflicts, retries, and violations.
                Recording them is intentionally left at the transaction boundary.
              </p>
            </article>
            <article className="card flow-card">
              <span className="flow-number">04</span>
              <h3>Observed, not invented</h3>
              <p>
                Pino logs, Prometheus metrics, and OpenTelemetry traces are wired. Empty counters
                are never presented as proof of correctness.
              </p>
            </article>
          </div>
        </section>

        <section className="section" id="boundaries">
          <div className="section-heading">
            <p className="eyebrow">Ownership boundary</p>
            <h2>Three lists that keep the assignment honest</h2>
            <p>
              AI assistance owns infrastructure and scaffolding. Nimesh owns the booking domain,
              performance decisions, and every production judgement call.
            </p>
          </div>

          <div className="boundary-grid">
            <article className="card boundary-card boundary-ai">
              <span className="boundary-tag">AI-assisted</span>
              <h3>Transport and operations</h3>
              <ul>
                <li>NestJS/Fastify API shell, DTO validation, error shape</li>
                <li>Health checks, rate limiting, timeouts, graceful shutdown</li>
                <li>Pino logging, Prometheus metrics, Grafana, OTel traces</li>
                <li>Docker Compose, CI workflows, Terraform scaffold</li>
                <li>This React booking console</li>
              </ul>
            </article>

            <article className="card boundary-card boundary-human">
              <span className="boundary-tag">Human-owned</span>
              <h3>Booking correctness</h3>
              <ul>
                <li>Inventory and booking database schema</li>
                <li>Transaction boundaries and isolation policy</li>
                <li>Locking and double-booking prevention</li>
                <li>Idempotency persistence and replay semantics</li>
                <li>Payment behaviour and business metric recording</li>
              </ul>
            </article>

            <article className="card boundary-card boundary-none">
              <span className="boundary-tag">Not fabricated</span>
              <h3>Evidence and claims</h3>
              <ul>
                <li>No benchmark throughput or latency result</li>
                <li>No deployment or AWS resource</li>
                <li>No SLO attainment claim</li>
                <li>No human review or sign-off</li>
                <li>No simulated booking success in the UI</li>
              </ul>
            </article>
          </div>
        </section>

        <section className="card docs-card" id="docs" aria-labelledby="docs-title">
          <div>
            <p className="eyebrow">Repository map</p>
            <h2 id="docs-title">Follow the work</h2>
          </div>
          <div className="docs-links">
            <code>PROGRESS.md</code>
            <code>docs/AI_USAGE.md</code>
            <code>docs/HUMAN_IMPLEMENTATION.md</code>
            <code>docs/SLO.md</code>
            <code>docs/runbooks/</code>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div>
          <strong>TechKraft booking platform</strong>
          <p>
            Scaffold only. The booking transaction is reserved, no production deployment exists, and
            no benchmark result is claimed.
          </p>
        </div>
        <div className="footer-meta">
          <span>
            API <code>{API_BASE || window.location.origin}</code>
          </span>
          <span>
            Metrics <code>/api/metrics</code> · internal only
          </span>
        </div>
      </footer>
    </div>
  );
}
