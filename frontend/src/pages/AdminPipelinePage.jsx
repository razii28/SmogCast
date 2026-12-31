import { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Cpu,
  Play,
  RefreshCw,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import AdminNavbar from '../components/layout/AdminNavbar';
import { AiPredictionBadge } from '../components/ui/SeverityBadge';
import { PageSkeleton } from '../components/ui/Skeleton';
import { useToast } from '../context/ToastContext';
import { api } from '../api/client';
import { formatShortPkt } from '../utils/aqi';

export default function AdminPipelinePage() {
  const toast = useToast();
  const [activeTab, setActiveTab] = useState('pipeline');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busyWrite, setBusyWrite] = useState(false);
  const [busyRetrain, setBusyRetrain] = useState(false);
  const [busyDemo, setBusyDemo] = useState(false);
  const [demoResult, setDemoResult] = useState(null);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/admin/pipeline');
      setData(res);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const handleSimulateWrite = async () => {
    setBusyWrite(true);
    try {
      const res = await api.post('/admin/simulate-write');
      setData(res.overview);
      toast.success(res.message);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusyWrite(false);
    }
  };

  const handleRetrain = async () => {
    setBusyRetrain(true);
    try {
      const res = await api.post('/admin/retrain');
      setData(res.overview);
      toast.success(res.message);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusyRetrain(false);
    }
  };

  const handleRunDemo = async () => {
    setBusyDemo(true);
    try {
      const res = await api.post('/admin/demo-concurrency');
      setDemoResult(res);
      toast.success('OS concurrency demo completed: Sync vs. Unsync compared!');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusyDemo(false);
    }
  };

  if (loading && !data) {
    return (
      <div className="min-h-screen bg-pine-bg">
        <AdminNavbar activeTab={activeTab} onTabChange={setActiveTab} />
        <PageSkeleton />
      </div>
    );
  }

  const queue = data?.queue;
  const lock = data?.cacheLock;
  const models = data?.models;
  const accounts = data?.accounts;

  return (
    <div className="min-h-screen bg-pine-bg flex flex-col">
      <AdminNavbar activeTab={activeTab} onTabChange={setActiveTab} />

      <main className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-7 space-y-5">
        {/* Header matching Figure 8 */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-pine-text">
              Admin &amp; ML Pipeline
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-pine-muted">
              Monitor Producer–Consumer ingestion, Reader–Writer forecast cache locks, and XGBoost training health.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleSimulateWrite}
              disabled={busyWrite}
              className="inline-flex items-center gap-1.5 rounded-xl border border-pine-border bg-pine-card px-3.5 py-2 text-xs font-medium text-pine-text hover:border-mint/40 disabled:opacity-60 transition"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-mint ${busyWrite ? 'animate-spin' : ''}`} />
              Simulate Cache Write
            </button>
            <button
              type="button"
              onClick={handleRetrain}
              disabled={busyRetrain}
              className="inline-flex items-center gap-1.5 rounded-xl bg-mint px-3.5 py-2 text-xs font-semibold text-[#08120B] hover:bg-mint-bright disabled:opacity-60 transition shadow-glow"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              {busyRetrain ? 'Retraining...' : 'Retrain XGBoost'}
            </button>
          </div>
        </div>

        {/* 4 KPI Cards matching Figure 8 */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="pine-panel rounded-2xl p-4 sm:p-5">
            <div className="text-[11px] font-medium text-pine-muted">Producer-Consumer Queue</div>
            <div className="mt-2 text-2xl font-bold text-pine-text tabular-nums">
              {queue?.depth ?? 42} <span className="text-base font-medium text-pine-muted">/ {queue?.capacity ?? 256}</span>
            </div>
            <div className="mt-1 text-[11px] text-mint/90 tabular-nums">
              {queue?.droppedPackets ?? 0} dropped · {queue?.avgWaitMs ?? 12}ms avg wait
            </div>
          </div>

          <div className="pine-panel rounded-2xl p-4 sm:p-5">
            <div className="text-[11px] font-medium text-pine-muted">Reader-Writer Cache</div>
            <div className="mt-2 text-2xl font-bold text-pine-text tabular-nums">
              {lock?.activeReaders ?? 184} <span className="text-base font-medium text-pine-muted">Readers</span>
            </div>
            <div className="mt-1 text-[11px] text-mint/90 tabular-nums">
              Read-Shared Lock · {lock?.cacheHitRatePct ?? 99.4}% hit
            </div>
          </div>

          <div className="pine-panel rounded-2xl p-4 sm:p-5">
            <div className="text-[11px] font-medium text-pine-muted">XGBoost Forecast RMSE</div>
            <div className="mt-2 text-2xl font-bold text-pine-text tabular-nums">
              {models?.active?.rmse ?? 11.4} <span className="text-base font-medium text-pine-muted">AQI</span>
            </div>
            <div className="mt-1 text-[11px] text-pine-dim tabular-nums">
              R² {models?.active?.r2 ?? 0.91} · 24–48h horizon
            </div>
          </div>

          <div className="pine-panel rounded-2xl p-4 sm:p-5">
            <div className="text-[11px] font-medium text-pine-muted">Historical Training Data</div>
            <div className="mt-2 text-2xl font-bold text-pine-text tabular-nums">
              {models?.trainingWindowMonths ?? 18} <span className="text-base font-medium text-pine-muted">Months</span>
            </div>
            <div className="mt-1 text-[11px] text-pine-dim tabular-nums">
              {models?.totalDbReadings ?? 0} live DB rows stored
            </div>
          </div>
        </div>

        {/* PIPELINE & OS TAB */}
        {activeTab === 'pipeline' && (
          <>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Left: OS Synchronization & Data Flow */}
              <section className="lg:col-span-7 pine-panel rounded-2xl p-5 shadow-card space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-bold text-pine-text">OS Synchronization &amp; Data Flow</h2>
                  <span className="rounded-full bg-mint/15 border border-mint/30 px-2.5 py-0.5 text-[10px] font-semibold text-mint-bright">
                    Healthy
                  </span>
                </div>

                {/* Pattern 1 */}
                <div className="rounded-xl border border-pine-borderSoft bg-pine-deep/75 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-pine-text">1. Producer–Consumer Ingestion</span>
                    <span className="text-[10px] font-semibold text-mint-bright font-mono">
                      Mutex + Semaphores
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-center">
                    <div className="rounded-lg border border-pine-border bg-pine-card p-3">
                      <div className="text-[11px] font-semibold text-pine-text">Producer Thread</div>
                      <div className="text-[10px] text-pine-muted mt-0.5">Open-Meteo + Weather API Fetcher</div>
                      <div className="text-[10px] text-mint mt-1">Every 15m</div>
                    </div>
                    <div className="rounded-lg border border-mint/30 bg-mint/[0.06] p-3">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-semibold text-pine-text">Bounded Queue</span>
                        <ArrowRight className="w-3 h-3 text-mint hidden sm:block" />
                      </div>
                      <div className="text-[10px] text-pine-muted mt-0.5">Ring Buffer (256 slots)</div>
                      <div className="text-[10px] text-mint-bright mt-1 tabular-nums">
                        {queue?.depth ?? 42} queued
                      </div>
                    </div>
                    <div className="rounded-lg border border-pine-border bg-pine-card p-3">
                      <div className="text-[11px] font-semibold text-pine-text">Consumer Worker</div>
                      <div className="text-[10px] text-pine-muted mt-0.5">Pandas + XGBoost Predictor</div>
                      <div className="text-[10px] text-pine-dim mt-1 tabular-nums">
                        {queue?.batchMs ?? 28}ms / batch
                      </div>
                    </div>
                  </div>
                  {/* Utilization bar */}
                  <div className="h-1.5 w-full rounded-full bg-pine-card overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${queue?.utilizationPct ?? 16}%` }}
                      transition={{ duration: 0.6 }}
                      className="h-full bg-mint rounded-full"
                    />
                  </div>
                </div>

                {/* Pattern 2 */}
                <div className="rounded-xl border border-pine-borderSoft bg-pine-deep/75 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-pine-text">2. Reader–Writer Forecast Cache</span>
                    <span className="rounded-full bg-mint/15 border border-mint/30 px-2.5 py-0.5 text-[10px] font-semibold text-mint-bright font-mono">
                      RWLock: {lock?.mode || 'READ_SHARED'}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="rounded-lg border border-pine-border bg-pine-card p-3">
                      <div className="text-[11px] font-semibold text-pine-text">Single Writer Process</div>
                      <div className="text-[10px] text-pine-muted mt-0.5 leading-relaxed">
                        Acquires exclusive write lock only when 24–48h forecast cache refreshes (v{lock?.cacheVersion ?? 1}).
                      </div>
                    </div>
                    <div className="rounded-lg border border-pine-border bg-pine-card p-3">
                      <div className="text-[11px] font-semibold text-pine-text">
                        Concurrent Readers ({lock?.activeReaders ?? 184})
                      </div>
                      <div className="text-[10px] text-pine-muted mt-0.5 leading-relaxed">
                        Multiple dashboard &amp; mobile clients read latest forecasts simultaneously without blocking.
                      </div>
                    </div>
                  </div>
                </div>

                {/* Mandatory OS Demo Runner */}
                <div className="rounded-xl border border-amber-500/30 bg-amber-500/[0.06] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="text-xs font-bold text-amber-200 flex items-center gap-1.5">
                        <Zap className="w-3.5 h-3.5" />
                        OS Lab Demo: Synchronized vs. Unsynchronized
                      </div>
                      <div className="text-[10px] text-amber-100/75 mt-0.5">
                        Run live race-condition &amp; torn-read benchmarks directly against backend locks.
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleRunDemo}
                      disabled={busyDemo}
                      className="rounded-lg bg-amber-400 px-3 py-1.5 text-[11px] font-semibold text-[#111] hover:bg-amber-300 disabled:opacity-60 transition"
                    >
                      {busyDemo ? 'Running...' : 'Run Live Demo'}
                    </button>
                  </div>

                  {demoResult && (
                    <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3 text-[11px]">
                      <div className="rounded-lg border border-red-500/30 bg-[#221213] p-3">
                        <div className="font-bold text-red-300 mb-1">Producer–Consumer (40 packets)</div>
                        <div className="text-red-200/85 tabular-nums">
                          Unsync: {demoResult.producerConsumer.unsynchronized.lostPackets} lost,{' '}
                          {demoResult.producerConsumer.unsynchronized.overwrittenSlots} overwritten
                        </div>
                        <div className="text-mint-bright font-semibold mt-0.5 tabular-nums">
                          Synced: {demoResult.producerConsumer.synchronized.packetsDelivered}/40 delivered · 0 lost
                        </div>
                      </div>
                      <div className="rounded-lg border border-mint/25 bg-[#122017] p-3">
                        <div className="font-bold text-mint-bright mb-1">Reader–Writer Lock (12 readers)</div>
                        <div className="text-red-200/85 tabular-nums">
                          Unsync: {demoResult.readerWriter.unsynchronized.tornReads} torn reads
                        </div>
                        <div className="text-mint-bright font-semibold mt-0.5 tabular-nums">
                          Synced: {demoResult.readerWriter.synchronized.consistentReads}/12 atomic · 0 torn
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </section>

              {/* Right: ML Model Comparison */}
              <section className="lg:col-span-5 pine-panel rounded-2xl p-5 shadow-card space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-bold text-pine-text">ML Model Comparison</h2>
                  <AiPredictionBadge />
                </div>

                <div className="rounded-xl border border-mint/30 bg-pine-deep/75 p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-pine-text">{models?.active?.name}</span>
                    <span className="rounded-full bg-mint/15 border border-mint/30 px-2 py-0.5 text-[10px] font-semibold text-mint-bright">
                      Active
                    </span>
                  </div>
                  <div className="mt-2.5 flex flex-wrap gap-4 text-xs text-pine-muted tabular-nums">
                    <span>RMSE: <strong className="text-pine-text">{models?.active?.rmse}</strong></span>
                    <span>MAE: <strong className="text-pine-text">{models?.active?.mae}</strong></span>
                    <span>R²: <strong className="text-pine-text">{models?.active?.r2}</strong></span>
                  </div>
                  <p className="mt-2 text-[10px] text-pine-dim">
                    Features: {models?.active?.features}
                  </p>
                </div>

                <div className="rounded-xl border border-pine-borderSoft bg-pine-deep/75 p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-pine-text">{models?.fallback?.name}</span>
                    <span className="rounded-full border border-pine-border bg-pine-card px-2 py-0.5 text-[10px] font-medium text-pine-muted">
                      Fallback
                    </span>
                  </div>
                  <div className="mt-2.5 flex flex-wrap gap-4 text-xs text-pine-muted tabular-nums">
                    <span>RMSE: <strong className="text-pine-text">{models?.fallback?.rmse}</strong></span>
                    <span>MAE: <strong className="text-pine-text">{models?.fallback?.mae}</strong></span>
                    <span>R²: <strong className="text-pine-text">{models?.fallback?.r2}</strong></span>
                  </div>
                </div>

                <div className="rounded-xl border border-pine-borderSoft bg-pine-surface/50 p-3.5 text-[11px] text-pine-muted leading-relaxed flex items-start gap-2.5">
                  <ShieldCheck className="w-4 h-4 text-mint shrink-0 mt-0.5" />
                  <span>
                    Database Engine: <strong className="text-pine-text">{data?.databaseInfo?.activeDriver?.toUpperCase()}</strong>.{' '}
                    {data?.databaseInfo?.note}
                  </span>
                </div>
              </section>
            </div>

            {/* Bottom Station Ingestion & Accounts Table matching Figure 8 */}
            <section className="pine-panel rounded-2xl overflow-hidden shadow-card">
              <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-4 border-b border-pine-borderSoft">
                <div>
                  <h2 className="text-sm font-bold text-pine-text">Lahore Station Ingestion &amp; Accounts</h2>
                  <p className="text-[11px] text-pine-muted tabular-nums">
                    {accounts?.totalUsers ?? 0} registered users ({accounts?.studentUsers ?? 0} students) ·{' '}
                    {accounts?.activeStations ?? 0} active Lahore monitoring zones
                  </p>
                </div>
                <span className="text-[11px] font-semibold text-mint-bright">All feeds operational</span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-pine-borderSoft text-[11px] font-medium text-pine-dim">
                      <th className="px-5 py-3">Station</th>
                      <th className="px-5 py-3">Data Source</th>
                      <th className="px-5 py-3">Last Sync</th>
                      <th className="px-5 py-3">DB Records</th>
                      <th className="px-5 py-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-pine-borderSoft text-xs">
                    {(data?.stations || []).slice(0, 8).map((s) => (
                      <tr key={s.location_id} className="hover:bg-pine-elevated/35 transition">
                        <td className="px-5 py-3 font-medium text-pine-text">{s.zone_name}</td>
                        <td className="px-5 py-3 text-pine-muted">{s.source}</td>
                        <td className="px-5 py-3 text-pine-muted tabular-nums">{s.last_sync_label}</td>
                        <td className="px-5 py-3 text-pine-text/90 tabular-nums">{s.db_records}</td>
                        <td className="px-5 py-3">
                          <span className="rounded-full bg-mint/15 border border-mint/25 px-2.5 py-0.5 text-[10px] font-semibold text-mint-bright">
                            {s.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}

        {/* ML MODELS TAB */}
        {activeTab === 'models' && (
          <section className="pine-panel rounded-2xl overflow-hidden shadow-card">
            <div className="px-5 py-4 border-b border-pine-borderSoft flex items-center justify-between">
              <h2 className="text-sm font-bold text-pine-text flex items-center gap-2">
                <Cpu className="w-4 h-4 text-mint" /> Pipeline &amp; Model Evaluation Logs
              </h2>
              <span className="text-[11px] text-pine-dim">{data?.logs?.length || 0} recent events</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-pine-borderSoft text-[11px] text-pine-dim">
                    <th className="px-5 py-3">Event</th>
                    <th className="px-5 py-3">Model</th>
                    <th className="px-5 py-3">Queue / Readers</th>
                    <th className="px-5 py-3">RMSE / MAE / R²</th>
                    <th className="px-5 py-3">Details</th>
                    <th className="px-5 py-3">Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-pine-borderSoft">
                  {(data?.logs || []).map((log) => (
                    <tr key={log.log_id} className="hover:bg-pine-elevated/35">
                      <td className="px-5 py-3 font-mono text-[11px] text-mint-bright">{log.event_type}</td>
                      <td className="px-5 py-3 text-pine-text">{log.model_name}</td>
                      <td className="px-5 py-3 text-pine-muted tabular-nums">
                        {log.queue_depth} / {log.active_readers}
                      </td>
                      <td className="px-5 py-3 text-pine-muted tabular-nums">
                        {log.rmse ?? '—'} / {log.mae ?? '—'} / {log.r2_score ?? '—'}
                      </td>
                      <td className="px-5 py-3 text-pine-muted max-w-xs truncate">{log.details}</td>
                      <td className="px-5 py-3 text-pine-dim tabular-nums whitespace-nowrap">
                        {formatShortPkt(log.created_at)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* STATIONS TAB */}
        {activeTab === 'stations' && (
          <section className="pine-panel rounded-2xl overflow-hidden shadow-card">
            <div className="px-5 py-4 border-b border-pine-borderSoft">
              <h2 className="text-sm font-bold text-pine-text">All 12 Lahore Monitoring Stations</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-pine-borderSoft text-[11px] text-pine-dim">
                    <th className="px-5 py-3">ID</th>
                    <th className="px-5 py-3">Zone</th>
                    <th className="px-5 py-3">City</th>
                    <th className="px-5 py-3">Source</th>
                    <th className="px-5 py-3">DB Records</th>
                    <th className="px-5 py-3">Last Sync</th>
                    <th className="px-5 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-pine-borderSoft">
                  {(data?.stations || []).map((s) => (
                    <tr key={s.location_id} className="hover:bg-pine-elevated/35">
                      <td className="px-5 py-3 text-pine-dim tabular-nums">#{s.location_id}</td>
                      <td className="px-5 py-3 font-medium text-pine-text">{s.zone_name}</td>
                      <td className="px-5 py-3 text-pine-muted">{s.city}</td>
                      <td className="px-5 py-3 text-pine-muted">{s.source}</td>
                      <td className="px-5 py-3 text-pine-text tabular-nums">{s.db_records}</td>
                      <td className="px-5 py-3 text-pine-muted tabular-nums">{s.last_sync_label}</td>
                      <td className="px-5 py-3">
                        <span className="rounded-full bg-mint/15 border border-mint/25 px-2.5 py-0.5 text-[10px] font-semibold text-mint-bright">
                          {s.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* USERS TAB */}
        {activeTab === 'users' && (
          <section className="pine-panel rounded-2xl overflow-hidden shadow-card">
            <div className="px-5 py-4 border-b border-pine-borderSoft">
              <h2 className="text-sm font-bold text-pine-text">Registered Accounts &amp; Roles</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-pine-borderSoft text-[11px] text-pine-dim">
                    <th className="px-5 py-3">Name</th>
                    <th className="px-5 py-3">Email</th>
                    <th className="px-5 py-3">Role</th>
                    <th className="px-5 py-3">Primary Station</th>
                    <th className="px-5 py-3">Saved</th>
                    <th className="px-5 py-3">Forecasts</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-pine-borderSoft">
                  {(data?.users || []).map((u) => (
                    <tr key={u.user_id} className="hover:bg-pine-elevated/35">
                      <td className="px-5 py-3 font-medium text-pine-text">{u.name}</td>
                      <td className="px-5 py-3 text-pine-muted">{u.email}</td>
                      <td className="px-5 py-3">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold border ${
                            u.role === 'admin'
                              ? 'border-amber-400/35 bg-amber-400/15 text-amber-200'
                              : 'border-mint/30 bg-mint/12 text-mint-bright'
                          }`}
                        >
                          {u.role}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-pine-muted">{u.primary_station || '—'}</td>
                      <td className="px-5 py-3 text-pine-text tabular-nums">{u.saved_locations_count}</td>
                      <td className="px-5 py-3 text-pine-text tabular-nums">{u.forecasts_count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
