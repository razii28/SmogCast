import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Activity,
  ArrowRight,
  Bookmark,
  ShieldCheck,
  Sun,
  TrendingUp,
} from 'lucide-react';
import BrandLogo from '../components/ui/BrandLogo';
import { AiPredictionBadge, SeverityBadge } from '../components/ui/SeverityBadge';
import ForecastCurveChart from '../components/charts/ForecastCurveChart';
import { api } from '../api/client';
import { getSeverityMeta } from '../utils/aqi';

export default function LandingPage() {
  const [overview, setOverview] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/public/overview')
      .then((res) => setOverview(res))
      .catch((err) => setError(err.message));
  }, []);

  const heroStation = overview?.heroStation;
  const featured = overview?.featuredStations || [];

  return (
    <div className="min-h-screen bg-pine-bg text-pine-text flex flex-col">
      {/* Figure 1 Navbar */}
      <header className="sticky top-0 z-40 border-b border-pine-borderSoft bg-[#0E1410]/90 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <BrandLogo to="/" />
          <nav className="hidden md:flex items-center gap-7 text-xs font-medium text-pine-muted">
            <a href="#features" className="hover:text-pine-text transition">Features</a>
            <a href="#forecast-model" className="hover:text-pine-text transition">Forecast Model</a>
            <a href="#stations" className="hover:text-pine-text transition">Lahore Stations</a>
          </nav>
          <div className="flex items-center gap-3">
            <Link
              to="/login"
              className="text-xs font-medium text-pine-text/90 hover:text-mint-bright px-3 py-1.5 transition"
            >
              Log in
            </Link>
            <Link
              to="/signup"
              className="rounded-lg bg-mint px-3.5 py-2 text-xs font-semibold text-[#08120B] hover:bg-mint-bright transition shadow-glow"
            >
              Create account
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Split Section */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-12 sm:pt-16 pb-14">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45 }}
              className="lg:col-span-6 space-y-6"
            >
              <div className="inline-flex items-center gap-2 rounded-full border border-mint/25 bg-mint/10 px-3 py-1 text-[11px] font-medium text-mint-bright">
                <span className="relative flex h-2 w-2 text-mint">
                  <span className="live-dot absolute inline-flex h-full w-full rounded-full bg-mint" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-mint" />
                </span>
                24–48h XGBoost AQI Forecasting for Lahore
              </div>

              <h1 className="text-4xl sm:text-[46px] font-extrabold tracking-tight leading-[1.08] text-pine-text">
                Plan your day around Lahore smog before stepping outside.
              </h1>

              <p className="text-sm sm:text-base text-pine-muted leading-relaxed max-w-xl">
                SmogCast combines live air quality readings and weather features with short-term
                machine learning forecasts so students and residents can find safer outdoor windows
                and act on early smog alerts.
              </p>

              <div className="flex flex-wrap items-center gap-3">
                <Link
                  to="/signup"
                  className="inline-flex items-center gap-2 rounded-xl bg-mint px-5 py-3 text-sm font-semibold text-[#08120B] hover:bg-mint-bright transition shadow-glow"
                >
                  Start planning free
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  to="/dashboard"
                  className="inline-flex items-center gap-2 rounded-xl border border-pine-border bg-pine-card px-5 py-3 text-sm font-medium text-pine-text hover:border-mint/40 transition"
                >
                  Open live dashboard
                </Link>
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[11px] text-pine-dim pt-1">
                <span>Open-Meteo + EPA Data</span>
                <span>•</span>
                <span>18-Month Training History</span>
                <span>•</span>
                <span>Clear Prediction Labels</span>
              </div>
            </motion.div>

            {/* Right: Live Preview Card matching Figure 1 */}
            <motion.div
              id="forecast-model"
              initial={{ opacity: 0, scale: 0.96, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.1 }}
              className="lg:col-span-6"
            >
              <div className="pine-panel rounded-2xl p-5 sm:p-6 shadow-card">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-[11px] font-medium text-pine-muted">
                      {heroStation?.zone_name || 'Gulberg III'}, Lahore · Live Preview
                    </div>
                    <div className="mt-1.5 flex items-baseline gap-2.5">
                      <span className="text-4xl font-extrabold tracking-tight text-pine-text tabular-nums">
                        {heroStation?.aqi ?? '—'}
                      </span>
                      <span className="text-xs font-medium text-pine-muted">US AQI</span>
                      {heroStation && <SeverityBadge aqi={heroStation.aqi} />}
                    </div>
                  </div>
                  <AiPredictionBadge />
                </div>

                {/* Outdoor window highlight */}
                <div className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-mint/25 bg-mint/[0.08] px-3.5 py-2.5">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-mint/15 text-mint">
                      <Sun className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-[10px] font-medium text-mint/85">Recommended outdoor window</div>
                      <div className="text-xs font-bold text-pine-text tabular-nums">
                        {overview?.outdoorWindow || '13:00–16:00 PKT'}
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-sm font-bold text-mint-bright tabular-nums">
                      ~{overview?.forecast?.predictedLow ?? '—'} AQI
                    </div>
                  </div>
                </div>

                {/* Smooth curve chart */}
                <div className="mt-2">
                  {overview?.forecast?.points ? (
                    <ForecastCurveChart data={overview.forecast.points} height={175} compact />
                  ) : error ? (
                    <div className="h-[175px] flex items-center justify-center text-xs text-red-300">
                      {error}
                    </div>
                  ) : (
                    <div className="skeleton-shimmer h-[175px] rounded-xl mt-2" />
                  )}
                </div>

                <p className="mt-2 text-[10px] text-pine-dim leading-relaxed border-t border-pine-borderSoft pt-3">
                  Forecast values are labeled as AI Predictions and never presented as official EPA measurements.
                </p>
              </div>
            </motion.div>
          </div>
        </section>

        {/* Middle Feature Cards matching Figure 1 */}
        <section id="features" className="max-w-6xl mx-auto px-4 sm:px-6 py-10">
          <div className="mb-7">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-pine-text">
              Built for daily decisions in high-smog seasons
            </h2>
            <p className="mt-1.5 text-sm text-pine-muted">
              Everything students, commuters, and families need to track Lahore air quality and plan safer routines.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {[
              {
                icon: TrendingUp,
                title: '24–48h ML Forecasting',
                desc: 'XGBoost and Random Forest regression trained on multi-month pollution and weather features predict upcoming smog peaks.',
              },
              {
                icon: ShieldCheck,
                title: 'AI Activity & Health Planner',
                desc: 'Pinpoints comparatively cleaner afternoon windows, mask guidance, and early alerts when AQI is projected to deteriorate.',
              },
              {
                icon: Bookmark,
                title: 'Saved Locations & History',
                desc: 'Bookmark campuses and neighborhoods across Lahore, review past AQI readings, and compare saved forecasts side by side.',
              },
            ].map((card, idx) => (
              <motion.div
                key={card.title}
                initial={{ opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.35, delay: idx * 0.08 }}
                whileHover={{ y: -3 }}
                className="pine-panel rounded-2xl p-5 hover:border-mint/35 transition-colors"
              >
                <div className="mb-3.5 inline-flex h-9 w-9 items-center justify-center rounded-xl border border-mint/25 bg-mint/10 text-mint">
                  <card.icon className="w-4 h-4" />
                </div>
                <h3 className="text-sm font-bold text-pine-text">{card.title}</h3>
                <p className="mt-2 text-xs text-pine-muted leading-relaxed">{card.desc}</p>
              </motion.div>
            ))}
          </div>
        </section>

        {/* Bottom Monitored Lahore Neighborhoods Strip */}
        <section id="stations" className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 pb-16">
          <div className="flex flex-wrap items-end justify-between gap-3 mb-4">
            <div>
              <h3 className="text-base font-bold text-pine-text">Monitored Lahore Neighborhoods</h3>
              <p className="text-xs text-pine-muted mt-0.5 flex items-center gap-1.5">
                <Activity className="w-3.5 h-3.5 text-mint" />
                Live Open-Meteo &amp; regional readings refreshed hourly via background worker queues.
              </p>
            </div>
            <Link to="/locations" className="text-xs font-semibold text-mint hover:text-mint-bright">
              Save your neighborhood →
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {featured.length > 0
              ? featured.map((st) => {
                  const meta = getSeverityMeta(st.aqi);
                  return (
                    <Link
                      key={st.location_id}
                      to="/dashboard"
                      className="pine-panel rounded-xl px-4 py-3.5 flex items-center justify-between hover:border-mint/35 transition"
                    >
                      <div>
                        <div className="text-sm font-semibold text-pine-text">{st.zone_name}</div>
                        <div className="text-[11px] text-pine-muted tabular-nums mt-0.5">
                          PM2.5 {st.pm25} µg/m³
                        </div>
                      </div>
                      <div className={`text-sm font-bold tabular-nums ${meta.text}`}>
                        {st.aqi} <span className="text-[10px] font-medium">AQI</span>
                      </div>
                    </Link>
                  );
                })
              : [1, 2, 3, 4].map((i) => <div key={i} className="skeleton-shimmer h-16 rounded-xl" />)}
          </div>
        </section>
      </main>

      <footer className="border-t border-pine-borderSoft bg-pine-deep/80">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 flex flex-wrap items-center justify-between gap-4 text-[11px] text-pine-dim">
          <span>SmogCast · AI Air Quality Prediction &amp; Health Planner for Lahore</span>
          <div className="flex items-center gap-5">
            <Link to="/login" className="hover:text-pine-text transition">Log in</Link>
            <Link to="/signup" className="hover:text-pine-text transition">Sign up</Link>
            <Link to="/admin" className="hover:text-pine-text transition">Admin Pipeline</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
