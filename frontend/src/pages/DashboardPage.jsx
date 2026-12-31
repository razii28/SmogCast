import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  Bell,
  Bookmark,
  Clock,
  Droplets,
  FileBarChart2,
  ShieldCheck,
  Sun,
  Thermometer,
  Wind,
} from 'lucide-react';
import AppNavbar from '../components/layout/AppNavbar';
import ForecastCurveChart from '../components/charts/ForecastCurveChart';
import SeverityBar from '../components/charts/SeverityBar';
import { AiPredictionBadge, SeverityBadge } from '../components/ui/SeverityBadge';
import { PageSkeleton } from '../components/ui/Skeleton';
import Modal from '../components/ui/Modal';
import { useStations } from '../context/StationContext';
import { useToast } from '../context/ToastContext';
import { api } from '../api/client';

export default function DashboardPage() {
  const { activeLocationId, setUnreadCount } = useStations();
  const toast = useToast();

  const [horizon, setHorizon] = useState(24);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [precautionsOpen, setPrecautionsOpen] = useState(false);
  const [archiving, setArchiving] = useState(false);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({ horizon: String(horizon) });
      if (activeLocationId) params.set('locationId', String(activeLocationId));
      const res = await api.get(`/dashboard?${params.toString()}`);
      setData(res);
      if (res.stats?.unreadAlertsCount !== undefined) {
        setUnreadCount(res.stats.unreadAlertsCount);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [activeLocationId, horizon, setUnreadCount]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleQuickArchive = async () => {
    if (!data?.station) return;
    setArchiving(true);
    try {
      await api.post('/forecasts', {
        location_id: data.station.location_id,
        horizon_hours: horizon,
        predicted_aqi: data.forecast.predictedPeak,
        actual_aqi: data.station.aqi,
        outdoor_window: data.healthPlanner.window,
        notes: `Quick snapshot saved from Dashboard (${data.station.zone_name}, ${horizon}h horizon).`,
      });
      toast.success(`Saved ${horizon}h forecast snapshot for ${data.station.zone_name}!`);
      loadDashboard();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setArchiving(false);
    }
  };

  if (loading && !data) {
    return (
      <div className="min-h-screen bg-pine-bg">
        <AppNavbar />
        <PageSkeleton />
      </div>
    );
  }

  const station = data?.station;
  const forecast = data?.forecast;
  const metrics = data?.metrics;
  const health = data?.healthPlanner;
  const stats = data?.stats;

  return (
    <div className="min-h-screen bg-pine-bg flex flex-col">
      <AppNavbar />

      <main className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-7 space-y-5">
        {error && (
          <div className="rounded-xl border border-red-500/35 bg-red-500/10 px-4 py-3 text-sm text-red-200 flex items-center justify-between">
            <span>{error}</span>
            <button onClick={loadDashboard} className="text-xs font-semibold underline">
              Retry
            </button>
          </div>
        )}

        {/* Figure 4 Main Bento Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left: AQI Forecast Chart Panel */}
          <motion.section
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
            className="lg:col-span-8 pine-panel rounded-2xl p-5 sm:p-6 shadow-card flex flex-col"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h1 className="text-xl font-bold tracking-tight text-pine-text">AQI Forecast</h1>
                <div className="mt-1.5 flex flex-wrap items-center gap-2">
                  <AiPredictionBadge />
                  <span className="text-[11px] text-pine-muted">
                    {data?.modelBadge || 'XGBoost · Not official EPA'}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <div className="flex items-center rounded-full border border-pine-border bg-pine-deep p-0.5">
                  {[24, 48].map((h) => (
                    <button
                      key={h}
                      type="button"
                      onClick={() => setHorizon(h)}
                      className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                        horizon === h
                          ? 'bg-mint text-[#08120B]'
                          : 'text-pine-muted hover:text-pine-text'
                      }`}
                    >
                      {h}h
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={handleQuickArchive}
                  disabled={archiving}
                  className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-pine-border bg-pine-card px-3 py-1.5 text-[11px] font-medium text-pine-text hover:border-mint/40 transition disabled:opacity-50"
                >
                  <Bookmark className="w-3 h-3 text-mint" />
                  {archiving ? 'Saving...' : 'Save snapshot'}
                </button>
              </div>
            </div>

            {/* Best outdoor window banner */}
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-mint/25 bg-mint/[0.08] px-4 py-3">
              <div className="flex items-center gap-3">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-mint/15 text-mint">
                  <Sun className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-[11px] font-medium text-mint/85">Best outdoor window today</div>
                  <div className="text-sm font-bold text-pine-text tabular-nums">
                    {health?.window || '13:00–16:00 PKT'}
                  </div>
                </div>
              </div>
              <div className="text-right">
                <div className="text-base font-bold text-mint-bright tabular-nums">
                  ~{forecast?.predictedLow ?? '—'} AQI
                </div>
                <div className="text-[10px] text-pine-muted">Predicted low</div>
              </div>
            </div>

            {/* Forecast Curve */}
            <div className="mt-4 flex-1 min-h-[245px]">
              {loading ? (
                <div className="skeleton-shimmer h-[245px] rounded-xl" />
              ) : (
                <ForecastCurveChart data={forecast?.points || []} height={250} />
              )}
            </div>
          </motion.section>

          {/* Right Stacked Column */}
          <div className="lg:col-span-4 flex flex-col gap-4">
            {/* Live Station Card */}
            <motion.section
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: 0.05 }}
              className="pine-panel rounded-2xl p-5 shadow-card"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-[11px] font-medium text-pine-muted">
                  <span className="relative flex h-2 w-2 text-mint">
                    <span className="live-dot absolute inline-flex h-full w-full rounded-full bg-mint" />
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-mint" />
                  </span>
                  Live Station · {station?.zone_name}
                </div>
                {station && <SeverityBadge aqi={station.aqi} />}
              </div>

              <div className="mt-3 flex items-end justify-between gap-3">
                <div className="flex items-baseline gap-2">
                  <span className="text-4xl font-extrabold tracking-tight text-pine-text tabular-nums">
                    {station?.aqi ?? '—'}
                  </span>
                  <span className="text-xs font-medium text-pine-muted">US AQI</span>
                </div>
                <span className="text-[10px] text-pine-dim">Open-Meteo + EPA</span>
              </div>

              <SeverityBar aqi={station?.aqi ?? 0} />
            </motion.section>

            {/* Smog Spike Alert Card */}
            <motion.section
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: 0.1 }}
              className={`rounded-2xl border p-4 shadow-card ${
                health?.spikeExpected
                  ? 'border-red-500/45 bg-gradient-to-br from-[#2B1214] to-[#1D0E10]'
                  : 'border-amber-500/35 bg-gradient-to-br from-[#241B10] to-[#17130C]'
              }`}
            >
              <div className="flex items-start gap-2.5">
                <AlertTriangle
                  className={`w-4 h-4 shrink-0 mt-0.5 ${
                    health?.spikeExpected ? 'text-red-400' : 'text-amber-400'
                  }`}
                />
                <div>
                  <h3
                    className={`text-xs font-bold ${
                      health?.spikeExpected ? 'text-red-200' : 'text-amber-200'
                    }`}
                  >
                    {health?.spikeExpected
                      ? 'Smog spike predicted after 19:00 PKT'
                      : 'Moderate overnight rise expected'}
                  </h3>
                  <p
                    className={`mt-1 text-[11px] leading-relaxed ${
                      health?.spikeExpected ? 'text-red-100/80' : 'text-amber-100/75'
                    }`}
                  >
                    {health?.spikeMessage}
                  </p>
                </div>
              </div>
            </motion.section>

            {/* AI Health Planner Card */}
            <motion.section
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: 0.15 }}
              className="pine-panel rounded-2xl p-4 shadow-card flex-1 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <div className="flex items-center gap-2 text-xs font-bold text-pine-text">
                    <ShieldCheck className="w-4 h-4 text-mint" />
                    AI Health Planner
                  </div>
                  <span className="text-[10px] text-pine-dim">Precautions</span>
                </div>

                <div className="space-y-2.5 text-[11px] text-pine-muted leading-relaxed">
                  <div className="flex items-start gap-2">
                    <Clock className="w-3.5 h-3.5 text-mint shrink-0 mt-0.5" />
                    <span>{health?.outdoorTip}</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <ShieldCheck className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                    <span>{health?.maskTip}</span>
                  </div>
                </div>
              </div>

              <div className="mt-3 pt-2 border-t border-pine-borderSoft text-right">
                <button
                  type="button"
                  onClick={() => setPrecautionsOpen(true)}
                  className="text-[11px] font-semibold text-mint hover:text-mint-bright transition"
                >
                  Show indoor precautions →
                </button>
              </div>
            </motion.section>
          </div>
        </div>

        {/* Bottom 4 Metric Cards matching Figure 4 */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            {
              label: 'PM2.5',
              val: metrics?.pm25?.value,
              unit: metrics?.pm25?.unit || 'µg/m³',
              note: metrics?.pm25?.note || '',
              icon: Wind,
              noteClass: 'text-amber-300/90',
            },
            {
              label: 'PM10',
              val: metrics?.pm10?.value,
              unit: metrics?.pm10?.unit || 'µg/m³',
              note: metrics?.pm10?.note || 'Coarse dust',
              icon: Wind,
              noteClass: 'text-pine-dim',
            },
            {
              label: 'Temperature',
              val: metrics?.temperature?.value,
              unit: metrics?.temperature?.unit || '°C',
              note: metrics?.temperature?.note || 'Cool inversion',
              icon: Thermometer,
              noteClass: 'text-mint/80',
            },
            {
              label: 'Humidity',
              val: metrics?.humidity?.value,
              unit: metrics?.humidity?.unit || '%',
              note: metrics?.humidity?.note || 'Low dispersion',
              icon: Droplets,
              noteClass: 'text-pine-dim',
            },
          ].map((m, idx) => (
            <motion.div
              key={m.label}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: 0.1 + idx * 0.05 }}
              whileHover={{ y: -2 }}
              className="pine-panel rounded-2xl p-4 sm:p-5 hover:border-mint/30 transition"
            >
              <div className="flex items-center justify-between text-[11px] font-medium text-pine-muted">
                <span>{m.label}</span>
                <m.icon className="w-3.5 h-3.5 text-mint/70" />
              </div>
              <div className="mt-2 flex items-baseline gap-1">
                <span className="text-2xl font-bold text-pine-text tabular-nums">{m.val ?? '—'}</span>
                <span className="text-xs text-pine-muted">{m.unit}</span>
              </div>
              <div className={`mt-1 text-[11px] ${m.noteClass}`}>{m.note}</div>
            </motion.div>
          ))}
        </div>

        {/* Real Database Activity Strip (zero hardcoded stats) */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 pt-1">
          <Link to="/locations" className="pine-panel rounded-xl px-4 py-3 flex items-center justify-between hover:border-mint/35 transition">
            <div>
              <div className="text-[11px] text-pine-muted">Saved Stations</div>
              <div className="text-lg font-bold text-pine-text tabular-nums">{stats?.savedStationsCount ?? 0}</div>
            </div>
            <Bookmark className="w-4 h-4 text-mint" />
          </Link>
          <Link to="/profile" className="pine-panel rounded-xl px-4 py-3 flex items-center justify-between hover:border-mint/35 transition">
            <div>
              <div className="text-[11px] text-pine-muted">Unread Alerts</div>
              <div className="text-lg font-bold text-pine-text tabular-nums">{stats?.unreadAlertsCount ?? 0}</div>
            </div>
            <Bell className="w-4 h-4 text-amber-400" />
          </Link>
          <Link to="/history" className="pine-panel rounded-xl px-4 py-3 flex items-center justify-between hover:border-mint/35 transition">
            <div>
              <div className="text-[11px] text-pine-muted">Saved Forecasts</div>
              <div className="text-lg font-bold text-pine-text tabular-nums">{stats?.savedForecastsCount ?? 0}</div>
            </div>
            <FileBarChart2 className="w-4 h-4 text-mint-bright" />
          </Link>
          <div className="pine-panel rounded-xl px-4 py-3 flex items-center justify-between">
            <div>
              <div className="text-[11px] text-pine-muted">DB Readings Logged</div>
              <div className="text-lg font-bold text-pine-text tabular-nums">{stats?.totalDbReadings ?? 0}</div>
            </div>
            <span className="text-[10px] font-semibold text-mint bg-mint/10 border border-mint/25 rounded-full px-2 py-0.5">
              Live SQL
            </span>
          </div>
        </div>
      </main>

      {/* Indoor Precautions Modal */}
      <Modal
        open={precautionsOpen}
        onClose={() => setPrecautionsOpen(false)}
        title="Indoor Smog Precautions"
        subtitle={`Tailored to your health sensitivity profile: ${stats?.sensitivityProfile || 'Sensitive / Asthma'}`}
      >
        <ul className="space-y-2.5 text-sm text-pine-text/90">
          {(health?.indoorPrecautions || []).map((tip, idx) => (
            <li
              key={idx}
              className="flex items-start gap-3 rounded-xl border border-pine-borderSoft bg-pine-surface/60 px-3.5 py-2.5 text-xs leading-relaxed"
            >
              <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-mint/15 text-[10px] font-bold text-mint">
                {idx + 1}
              </span>
              {tip}
            </li>
          ))}
        </ul>
      </Modal>
    </div>
  );
}
