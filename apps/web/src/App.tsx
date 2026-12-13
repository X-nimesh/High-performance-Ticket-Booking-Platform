import { API_BASE } from './api';
import { BookingConsole } from './components/BookingConsole';
import { SystemStatus } from './components/SystemStatus';

const navItems = [
  { href: '#book', label: 'Book' },
  { href: '#bookings', label: 'Bookings' },
  { href: '#status', label: 'Status' },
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
          Local
        </span>
      </header>

      <main id="main">
        <section className="hero" id="top">
          <div className="hero-copy">
            <span className="kicker">TechKraft booking console</span>
            <h1>Choose a ticket and book it.</h1>
            <p className="lede">
              Events and ticket types come from the API. Each booking is written in a PostgreSQL
              transaction that locks the selected ticket type, checks the remaining seats, and
              commits the booking and inventory change together.
            </p>

            <div className="hero-actions">
              <a className="button button-primary" href="#book">
                Start a booking
              </a>
              <a className="button button-ghost" href="#bookings">
                View bookings
              </a>
            </div>

            <dl className="hero-facts">
              <div>
                <dt>Stack</dt>
                <dd>NestJS · Fastify · PostgreSQL</dd>
              </div>
              <div>
                <dt>Inventory</dt>
                <dd>Row-locked inside a transaction</dd>
              </div>
              <div>
                <dt>Session</dt>
                <dd>localStorage · not authentication</dd>
              </div>
            </dl>
          </div>
        </section>

        <section className="workspace" aria-label="Booking workspace">
          <div className="workspace-main">
            <BookingConsole />
          </div>

          <aside className="workspace-side">
            <SystemStatus />
          </aside>
        </section>

        <section className="card docs-card" id="docs" aria-labelledby="docs-title">
          <div>
            <p className="eyebrow">Repository map</p>
            <h2 id="docs-title">Follow the work</h2>
          </div>
          <div className="docs-links">
            <code>README.md</code>
            <code>PROGRESS.md</code>
            <code>docs/AI_USAGE.md</code>
            <code>docs/HUMAN_IMPLEMENTATION.md</code>
            <code>docs/DEPLOYMENT.md</code>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div>
          <strong>TechKraft booking platform</strong>
          <p>
            Local booking console. The transaction and row lock are implemented. No production
            deployment, load benchmark, or SLO result is claimed.
          </p>
        </div>
        <div className="footer-meta">
          <span>
            API <code>{API_BASE || window.location.origin}</code>
          </span>
          <span>
            Session <code>localStorage</code>
          </span>
        </div>
      </footer>
    </div>
  );
}
