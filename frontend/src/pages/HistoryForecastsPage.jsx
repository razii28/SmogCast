import { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Edit3, FileBarChart2, Plus, Search, Trash2 } from 'lucide-react';
import AppNavbar from '../components/layout/AppNavbar';
import MultiStationComparisonChart from '../components/charts/MultiStationComparisonChart';
import { AiPredictionBadge } from '../components/ui/SeverityBadge';
import Modal from '../components/ui/Modal';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import EmptyState from '../components/ui/EmptyState';
import { Skeleton } from '../components/ui/Skeleton';
import { useStations } from '../context/StationContext';
import { useToast } from '../context/ToastContext';
import { api } from '../api/client';
import { formatShortPkt, getSeverityMeta } from '../utils/aqi';

const DAY_WINDOWS = [7, 30, 90];

export default function HistoryForecastsPage() {
  const { stations } = useStations();
  const toast = useToast();

  const [days, setDays] = useState(7);
  const [search, setSearch] = useState('');
  const [stationFilter, setStationFilter] = useState('all');
  const [severityFilter, setSeverityFilter] = useState('all');

  const [history, setHistory] = useState({ comparisonSeries: [], stationsSummary: [], readings: [] });
  const [forecasts, setForecasts] = useState([]);
  const [loading, setLoading] = useState(true);

  // Add/Edit forecast modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({
    location_id: '',
    horizon_hours: 24,
    predicted_aqi: 240,
    actual_aqi: '',
    outdoor_window: '13:00–16:00 PKT',
    notes: '',
  });
  const [saving, setSaving] = useState(false);

  // Delete dialog
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const hQs = new URLSearchParams({
        days: String(days),
        stationId: stationFilter,
        severity: severityFilter,
        search: search.trim(),
        limit: '20',
      });
      const fQs = new URLSearchParams({
        days: String(days),
        stationId: stationFilter,
        search: search.trim(),
      });
      const [hRes, fRes] = await Promise.all([
        api.get(`/readings/history?${hQs.toString()}`),
        api.get(`/forecasts?${fQs.toString()}`),
      ]);
      setHistory(hRes);
      setForecasts(fRes.forecasts || []);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [days, stationFilter, severityFilter, search, toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreateModal = () => {
    setEditing(null);
    const defaultStation = stations[0];
    setForm({
      location_id: defaultStation ? String(defaultStation.location_id) : '1',
      horizon_hours: 24,
      predicted_aqi: defaultStation?.aqi || 242,
      actual_aqi: '',
      outdoor_window: '13:00–16:00 PKT',
      notes: '',
    });
    setModalOpen(true);
  };

  const openEditModal = (item) => {
    setEditing(item);
    setForm({
      location_id: String(item.location_id),
      horizon_hours: item.horizon_hours,
      predicted_aqi: item.predicted_aqi,
      actual_aqi: item.actual_aqi ?? '',
      outdoor_window: item.outdoor_window || '13:00–16:00 PKT',
      notes: item.notes || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const pred = Number(form.predicted_aqi);
    if (!Number.isInteger(pred) || pred < 10 || pred > 500) {
      return toast.error('Predicted AQI must be an integer between 10 and 500.');
    }
    if (form.actual_aqi !== '' && (Number(form.actual_aqi) < 10 || Number(form.actual_aqi) > 500)) {
      return toast.error('Actual AQI must be between 10 and 500.');
    }

    setSaving(true);
    try {
      const payload = {
        location_id: Number(form.location_id),
        horizon_hours: Number(form.horizon_hours),
        predicted_aqi: pred,
        actual_aqi: form.actual_aqi === '' ? null : Number(form.actual_aqi),
        outdoor_window: form.outdoor_window.trim(),
        notes: form.notes.trim(),
      };
      if (editing) {
        await api.put(`/forecasts/${editing.forecast_id}`, payload);
        toast.success('Forecast record updated.');
      } else {
        await api.post('/forecasts', payload);
        toast.success('Forecast snapshot archived!');
      }
      setModalOpen(false);
      loadData();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/forecasts/${deleteTarget.forecast_id}`);
      toast.success('Saved forecast deleted.');
      setDeleteTarget(null);
      loadData();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setDeleting(false);
    }
  };

  const summaryColors = {
    'Gulberg III': 'bg-[#4ADE80]',
    'DHA Phase 5': 'bg-[#F59E0B]',
    'Johar Town': 'bg-[#EF4444]',
  };

  return (
    <div className="min-h-screen bg-pine-bg flex flex-col">
      <AppNavbar />

      <main className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-7 space-y-5">
        {/* Header matching Figure 6 */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-pine-text">
              History &amp; Saved Forecasts
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-pine-muted">
              Compare historical AQI readings across Lahore stations against archived XGBoost predictions.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center rounded-xl border border-pine-border bg-pine-deep p-0.5">
              {DAY_WINDOWS.map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDays(d)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    days === d
                      ? 'bg-mint text-[#08120B]'
                      : 'text-pine-muted hover:text-pine-text'
                  }`}
                >
                  {d} Days
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-1.5 rounded-xl bg-mint px-3.5 py-2 text-xs font-semibold text-[#08120B] hover:bg-mint-bright transition shadow-glow"
            >
              <Plus className="w-3.5 h-3.5" />
              Save Forecast
            </button>
          </div>
        </div>

        {/* Search + 2 Filters */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="w-3.5 h-3.5 text-pine-dim absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search station or forecast notes..."
              className="pine-input w-full rounded-xl pl-9 pr-3.5 py-2 text-xs placeholder:text-pine-dim"
            />
          </div>
          <select
            value={stationFilter}
            onChange={(e) => setStationFilter(e.target.value)}
            className="pine-input rounded-xl px-3 py-2 text-xs"
          >
            <option value="all">All Stations</option>
            {stations.map((s) => (
              <option key={s.location_id} value={s.location_id}>
                {s.zone_name}
              </option>
            ))}
          </select>
          <select
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value)}
            className="pine-input rounded-xl px-3 py-2 text-xs"
          >
            <option value="all">All Severities</option>
            <option value="Good">Good</option>
            <option value="Moderate">Moderate</option>
            <option value="Sensitive">Sensitive</option>
            <option value="Unhealthy">Unhealthy</option>
            <option value="Very Unhealthy">Very Unhealthy</option>
          </select>
        </div>

        {/* Main 2-column split matching Figure 6 */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left: Lahore Station Comparison */}
          <motion.section
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="lg:col-span-8 pine-panel rounded-2xl p-5 shadow-card flex flex-col justify-between"
          >
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <div>
                  <h2 className="text-base font-bold text-pine-text">Lahore Station Comparison</h2>
                  <p className="text-[11px] text-pine-muted">
                    Daily peak AQI · Open-Meteo &amp; stored database readings
                  </p>
                </div>
                <div className="flex items-center gap-3 text-[11px] text-pine-muted">
                  <span className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-[#4ADE80]" /> Gulberg III
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-[#EF4444]" /> Johar Town
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-[#F59E0B]" /> DHA Phase 5
                  </span>
                </div>
              </div>

              {loading ? (
                <Skeleton className="h-[225px]" />
              ) : (
                <MultiStationComparisonChart data={history.comparisonSeries} />
              )}
            </div>

            {/* Bottom 3 mini summary cards */}
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
              {(history.stationsSummary || []).map((st) => (
                <div
                  key={st.zone_name}
                  className="rounded-xl border border-pine-borderSoft bg-pine-deep/70 p-3.5"
                >
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-semibold text-pine-text">{st.zone_name}</span>
                    <span className="flex items-center gap-1 text-pine-muted tabular-nums">
                      <span className={`w-1.5 h-1.5 rounded-full ${summaryColors[st.zone_name] || 'bg-mint'}`} />
                      {st.avg_aqi} avg
                    </span>
                  </div>
                  <div className="mt-1.5 text-sm font-bold text-pine-text tabular-nums">
                    Peak {st.peak_aqi} AQI
                  </div>
                  <div className="mt-0.5 text-[10px] text-pine-dim tabular-nums">
                    Best window: {st.best_window.replace(' PKT', '')}
                  </div>
                </div>
              ))}
            </div>
          </motion.section>

          {/* Right: Saved Forecasts list */}
          <motion.section
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.06 }}
            className="lg:col-span-4 pine-panel rounded-2xl p-5 shadow-card flex flex-col"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-pine-text">Saved Forecasts</h2>
              <AiPredictionBadge />
            </div>
            <p className="text-[11px] text-pine-muted mt-1 mb-4">
              Archived 24–48h XGBoost predictions compared with actual recorded AQI.
            </p>

            <div className="space-y-3 flex-1 max-h-[340px] overflow-y-auto pr-1">
              {loading ? (
                [1, 2, 3].map((i) => <Skeleton key={i} className="h-24" />)
              ) : forecasts.length === 0 ? (
                <EmptyState
                  icon={FileBarChart2}
                  title="No saved forecasts"
                  description="Archive a 24h or 48h prediction to track accuracy and add personal notes."
                />
              ) : (
                forecasts.map((f) => (
                  <div
                    key={f.forecast_id}
                    className="rounded-xl border border-pine-borderSoft bg-pine-deep/80 p-3.5 hover:border-mint/30 transition"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-xs font-bold text-pine-text">
                          {f.station_name} · {f.horizon_hours}h
                        </div>
                        <div className="text-[10px] text-pine-dim mt-0.5 tabular-nums">
                          Saved {formatShortPkt(f.created_at)} PKT
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {f.match_pct !== null && (
                          <span className="rounded-full bg-mint/12 border border-mint/25 px-2 py-0.5 text-[10px] font-semibold text-mint-bright tabular-nums">
                            {f.match_pct}% match
                          </span>
                        )}
                      </div>
                    </div>

                    {f.notes && (
                      <p className="mt-2 text-[11px] text-pine-muted line-clamp-2">{f.notes}</p>
                    )}

                    <div className="mt-2.5 flex items-center justify-between text-[11px] border-t border-pine-borderSoft pt-2">
                      <div className="flex items-center gap-3 tabular-nums">
                        <span className="text-pine-muted">
                          Predicted: <strong className="text-pine-text">{f.predicted_aqi}</strong>
                        </span>
                        <span className="text-pine-muted">
                          Actual: <strong className="text-pine-text">{f.actual_aqi ?? '—'}</strong>
                        </span>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditModal(f)}
                          className="p-1 text-pine-muted hover:text-mint transition"
                          title="Edit forecast note"
                        >
                          <Edit3 className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(f)}
                          className="p-1 text-pine-muted hover:text-red-400 transition"
                          title="Delete forecast"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </motion.section>
        </div>

        {/* Bottom: Previous AQI Readings Table matching Figure 6 */}
        <section className="pine-panel rounded-2xl overflow-hidden shadow-card">
          <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-4 border-b border-pine-borderSoft">
            <div>
              <h2 className="text-sm font-bold text-pine-text">Previous AQI Readings</h2>
              <p className="text-[11px] text-pine-muted">
                Stored database snapshots from Open-Meteo air quality &amp; weather feeds.
              </p>
            </div>
            <span className="text-[11px] text-pine-dim tabular-nums">
              Showing latest {history.readings?.length || 0} of {history.totalReadings || 0} records
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-pine-borderSoft text-[11px] font-medium text-pine-dim">
                  <th className="px-5 py-3">Timestamp (PKT)</th>
                  <th className="px-5 py-3">Station</th>
                  <th className="px-5 py-3">Recorded AQI</th>
                  <th className="px-5 py-3">PM2.5</th>
                  <th className="px-5 py-3">PM10</th>
                  <th className="px-5 py-3">Temp / Humidity</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-pine-borderSoft text-xs">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-8 text-center text-pine-muted">
                      Loading historical readings...
                    </td>
                  </tr>
                ) : history.readings.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-8 text-center text-pine-muted">
                      No historical readings match the selected filters.
                    </td>
                  </tr>
                ) : (
                  history.readings.map((r) => {
                    const meta = getSeverityMeta(r.aqi);
                    return (
                      <tr key={r.reading_id} className="hover:bg-pine-elevated/35 transition">
                        <td className="px-5 py-3 text-pine-muted tabular-nums whitespace-nowrap">
                          {formatShortPkt(r.recorded_at)}
                        </td>
                        <td className="px-5 py-3 font-medium text-pine-text whitespace-nowrap">
                          {r.station_name}
                        </td>
                        <td className="px-5 py-3 whitespace-nowrap">
                          <span className={`inline-flex items-center gap-1.5 font-bold tabular-nums ${meta.text}`}>
                            <span className={`w-1.5 h-1.5 rounded-full ${meta.dot}`} />
                            {r.aqi}
                          </span>
                        </td>
                        <td className="px-5 py-3 text-pine-text/90 tabular-nums">{r.pm25} µg/m³</td>
                        <td className="px-5 py-3 text-pine-text/90 tabular-nums">{r.pm10} µg/m³</td>
                        <td className="px-5 py-3 text-pine-muted tabular-nums whitespace-nowrap">
                          {r.temperature}°C · {r.humidity}%
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      </main>

      {/* Add / Edit Forecast Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Archived Forecast' : 'Save Forecast Snapshot'}
        subtitle="Archive a 24h or 48h AI Prediction snapshot with notes for later accuracy comparison."
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-[11px] font-medium text-pine-muted mb-1.5">Station</label>
              <select
                value={form.location_id}
                onChange={(e) => setForm({ ...form, location_id: e.target.value })}
                disabled={Boolean(editing)}
                className="pine-input w-full rounded-xl px-3 py-2.5 text-sm disabled:opacity-60"
              >
                {stations.map((s) => (
                  <option key={s.location_id} value={s.location_id}>
                    {s.zone_name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-pine-muted mb-1.5">Horizon</label>
              <select
                value={form.horizon_hours}
                onChange={(e) => setForm({ ...form, horizon_hours: Number(e.target.value) })}
                className="pine-input w-full rounded-xl px-3 py-2.5 text-sm"
              >
                <option value={24}>24 Hours</option>
                <option value={48}>48 Hours</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-[11px] font-medium text-pine-muted mb-1.5">
                Predicted AQI (10–500)
              </label>
              <input
                type="number"
                min={10}
                max={500}
                value={form.predicted_aqi}
                onChange={(e) => setForm({ ...form, predicted_aqi: e.target.value })}
                className="pine-input w-full rounded-xl px-3.5 py-2.5 text-sm tabular-nums"
                required
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-pine-muted mb-1.5">
                Actual AQI (optional)
              </label>
              <input
                type="number"
                min={10}
                max={500}
                value={form.actual_aqi}
                onChange={(e) => setForm({ ...form, actual_aqi: e.target.value })}
                placeholder="e.g., 248"
                className="pine-input w-full rounded-xl px-3.5 py-2.5 text-sm tabular-nums"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-pine-muted mb-1.5">
              Safe Outdoor Window
            </label>
            <input
              type="text"
              value={form.outdoor_window}
              onChange={(e) => setForm({ ...form, outdoor_window: e.target.value })}
              className="pine-input w-full rounded-xl px-3.5 py-2.5 text-sm"
              required
            />
          </div>

          <div>
            <label className="block text-[11px] font-medium text-pine-muted mb-1.5">
              Personal Notes
            </label>
            <textarea
              rows={3}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="e.g., Evening campus walk delayed due to inversion spike..."
              className="pine-input w-full rounded-xl px-3.5 py-2.5 text-sm resize-none"
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-lg border border-pine-border bg-pine-surface px-4 py-2 text-xs font-medium text-pine-text hover:bg-pine-elevated"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-mint px-4 py-2 text-xs font-semibold text-[#08120B] hover:bg-mint-bright disabled:opacity-60"
            >
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Archive Forecast'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
        loading={deleting}
        title="Delete Saved Forecast?"
        message={`Are you sure you want to permanently delete this archived forecast for ${deleteTarget?.station_name}?`}
      />
    </div>
  );
}
