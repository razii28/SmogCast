import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Bookmark,
  Edit3,
  MapPin,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import AppNavbar from '../components/layout/AppNavbar';
import { SeverityBadge } from '../components/ui/SeverityBadge';
import Modal from '../components/ui/Modal';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import EmptyState from '../components/ui/EmptyState';
import { Skeleton } from '../components/ui/Skeleton';
import { useStations } from '../context/StationContext';
import { useToast } from '../context/ToastContext';
import { api } from '../api/client';
import { getSeverityMeta } from '../utils/aqi';

const SEVERITY_FILTERS = ['All', 'Good', 'Moderate', 'Sensitive', 'Unhealthy', 'Very Unhealthy'];

export default function SavedLocationsPage() {
  const { setActiveLocationId, refreshUserStations } = useStations();
  const toast = useToast();
  const navigate = useNavigate();

  const [saved, setSaved] = useState([]);
  const [allStations, setAllStations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [severityFilter, setSeverityFilter] = useState('All');
  const [scopeFilter, setScopeFilter] = useState('all');

  // Add / Edit modal state
  const [pinOpen, setPinOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ locationId: '', nickname: '', isPrimary: false });
  const [saving, setSaving] = useState(false);

  // Delete confirmation dialog state
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set('search', search.trim());
      if (severityFilter !== 'All') qs.set('severity', severityFilter);
      if (scopeFilter !== 'all') qs.set('filter', scopeFilter);

      const dirQs = new URLSearchParams();
      if (search.trim()) dirQs.set('search', search.trim());
      if (severityFilter !== 'All') dirQs.set('severity', severityFilter);

      const [savedRes, dirRes] = await Promise.all([
        api.get(`/saved-locations?${qs.toString()}`),
        api.get(`/locations?${dirQs.toString()}`),
      ]);
      setSaved(savedRes.savedLocations || []);
      setAllStations(dirRes.locations || []);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [search, severityFilter, scopeFilter, toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const savedIds = new Set(saved.map((s) => s.location_id));
  const directoryStations = allStations.filter((s) => !savedIds.has(s.location_id));

  const openPinModal = (station = null) => {
    setEditing(null);
    const firstAvailable = station || directoryStations[0] || allStations[0];
    setForm({
      locationId: firstAvailable ? String(firstAvailable.location_id) : '',
      nickname: firstAvailable ? firstAvailable.zone_name : '',
      isPrimary: saved.length === 0,
    });
    setPinOpen(true);
  };

  const openEditModal = (item) => {
    setEditing(item);
    setForm({
      locationId: String(item.location_id),
      nickname: item.nickname,
      isPrimary: Boolean(item.is_primary),
    });
    setPinOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.nickname.trim()) return toast.error('Station nickname cannot be empty.');
    setSaving(true);
    try {
      if (editing) {
        await api.put(`/saved-locations/${editing.saved_id}`, {
          nickname: form.nickname.trim(),
          isPrimary: form.isPrimary,
        });
        toast.success('Saved location updated!');
      } else {
        await api.post('/saved-locations', {
          locationId: Number(form.locationId),
          nickname: form.nickname.trim(),
          isPrimary: form.isPrimary,
        });
        toast.success('Location pinned successfully!');
      }
      setPinOpen(false);
      await Promise.all([loadData(), refreshUserStations()]);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const quickPinStation = async (station) => {
    try {
      await api.post('/saved-locations', {
        locationId: station.location_id,
        nickname: station.zone_name,
        isPrimary: saved.length === 0,
      });
      toast.success(`${station.zone_name} saved to your locations!`);
      await Promise.all([loadData(), refreshUserStations()]);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/saved-locations/${deleteTarget.saved_id}`);
      toast.success(`${deleteTarget.nickname} removed from saved locations.`);
      setDeleteTarget(null);
      await Promise.all([loadData(), refreshUserStations()]);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setDeleting(false);
    }
  };

  const handleOpenForecast = (locationId) => {
    setActiveLocationId(locationId);
    navigate('/dashboard');
  };

  return (
    <div className="min-h-screen bg-pine-bg flex flex-col">
      <AppNavbar />

      <main className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-7 space-y-6">
        {/* Header Row matching Figure 5 */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-pine-text">
              Saved Locations
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-pine-muted">
              Track favorite Lahore neighborhoods and compare live station AQI against 24h AI predictions.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 sm:flex-initial">
              <Search className="w-3.5 h-3.5 text-pine-dim absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search Lahore area or city..."
                className="pine-input w-full sm:w-64 rounded-xl pl-9 pr-3.5 py-2 text-xs placeholder:text-pine-dim"
              />
            </div>
            <button
              type="button"
              onClick={() => openPinModal()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-mint px-4 py-2 text-xs font-semibold text-[#08120B] hover:bg-mint-bright transition shadow-glow"
            >
              <Plus className="w-3.5 h-3.5" />
              Pin area
            </button>
          </div>
        </div>

        {/* Multi-Filter Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {SEVERITY_FILTERS.map((sev) => (
              <button
                key={sev}
                type="button"
                onClick={() => setSeverityFilter(sev)}
                className={`rounded-full px-3 py-1 text-[11px] font-medium border transition ${
                  severityFilter === sev
                    ? 'border-mint/40 bg-mint/15 text-mint-bright'
                    : 'border-pine-border bg-pine-surface text-pine-muted hover:text-pine-text'
                }`}
              >
                {sev}
              </button>
            ))}
          </div>

          <select
            value={scopeFilter}
            onChange={(e) => setScopeFilter(e.target.value)}
            className="pine-input rounded-lg px-3 py-1.5 text-[11px] font-medium"
          >
            <option value="all">Filter: All Saved</option>
            <option value="primary">Primary Only</option>
            <option value="high_risk">High Risk (200+ AQI)</option>
          </select>
        </div>

        {/* 3-Column Saved Station Cards matching Figure 5 */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-52" />
            ))}
          </div>
        ) : saved.length === 0 ? (
          <EmptyState
            icon={MapPin}
            title="No saved locations match"
            description="Pin a Lahore monitoring station to track live AQI, PM2.5, and optimal outdoor activity windows."
            action={
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setSeverityFilter('All');
                  setScopeFilter('all');
                  openPinModal();
                }}
                className="rounded-lg bg-mint px-4 py-2 text-xs font-semibold text-[#08120B] hover:bg-mint-bright"
              >
                Pin your first area
              </button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {saved.map((loc, idx) => (
              <motion.div
                key={loc.saved_id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.28, delay: idx * 0.04 }}
                whileHover={{ y: -2 }}
                className="pine-panel rounded-2xl p-5 shadow-card flex flex-col justify-between hover:border-mint/35 transition"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-base font-bold text-pine-text">{loc.nickname}</h3>
                        {loc.is_primary && (
                          <span className="rounded-full bg-mint/15 border border-mint/30 px-2 py-0.5 text-[10px] font-semibold text-mint-bright">
                            Primary
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-pine-muted mt-0.5">
                        {loc.nickname !== loc.zone_name ? `${loc.zone_name} · ` : ''}
                        {loc.sub_label}
                      </p>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditModal(loc)}
                        className="rounded-lg p-1.5 text-pine-muted hover:text-mint hover:bg-mint/10 transition"
                        title="Edit nickname / primary"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(loc)}
                        className="rounded-lg p-1.5 text-pine-muted hover:text-red-400 hover:bg-red-500/10 transition"
                        title="Unpin location"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                      <Bookmark className="w-3.5 h-3.5 text-mint fill-mint ml-0.5" />
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-between">
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-3xl font-extrabold text-pine-text tabular-nums">
                        {loc.aqi}
                      </span>
                      <span className="text-[11px] text-pine-muted">US AQI</span>
                    </div>
                    <SeverityBadge aqi={loc.aqi} showDot={false} />
                  </div>

                  {/* Mini 3-stat strip */}
                  <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl border border-pine-borderSoft bg-pine-deep/70 p-2.5 text-center">
                    <div>
                      <div className="text-[10px] text-pine-dim">PM2.5</div>
                      <div className="text-xs font-bold text-pine-text tabular-nums mt-0.5">
                        {loc.pm25} µg
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-pine-dim">24h Peak</div>
                      <div className="text-xs font-bold text-amber-300 tabular-nums mt-0.5">
                        {loc.peak_24h} AI
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-pine-dim">Safe Win</div>
                      <div className="text-xs font-bold text-mint-bright tabular-nums mt-0.5">
                        {loc.safe_window_full.replace(' PKT', '').replace('–', '-').slice(0, 5)}h
                      </div>
                    </div>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-pine-borderSoft flex items-center justify-between text-[11px]">
                  <span className="text-pine-muted tabular-nums">
                    {loc.temperature}°C · {loc.humidity}% RH
                  </span>
                  <button
                    type="button"
                    onClick={() => handleOpenForecast(loc.location_id)}
                    className="inline-flex items-center gap-1 font-semibold text-mint hover:text-mint-bright transition"
                  >
                    Open forecast
                    <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              </motion.div>
            ))}
          </div>
        )}

        {/* Directory Section: All Lahore & Punjab Stations matching Figure 5 */}
        <section className="pine-panel rounded-2xl overflow-hidden shadow-card">
          <div className="flex items-center justify-between px-5 py-4 border-b border-pine-borderSoft">
            <h2 className="text-sm font-bold text-pine-text">All Lahore &amp; Punjab Stations</h2>
            <span className="text-[11px] text-pine-dim">
              {directoryStations.length} more stations available
            </span>
          </div>

          {directoryStations.length === 0 ? (
            <div className="p-6 text-center text-xs text-pine-muted">
              All matching Lahore stations are already pinned to your account.
            </div>
          ) : (
            <div className="divide-y divide-pine-borderSoft">
              {directoryStations.map((st) => {
                const meta = getSeverityMeta(st.aqi);
                return (
                  <div
                    key={st.location_id}
                    className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 hover:bg-pine-elevated/40 transition"
                  >
                    <div>
                      <div className="text-sm font-semibold text-pine-text">{st.zone_name}</div>
                      <div className="text-[11px] text-pine-muted tabular-nums mt-0.5">
                        PM2.5 {st.pm25} µg/m³ · PM10 {st.pm10} µg/m³
                      </div>
                    </div>

                    <div className="flex items-center gap-4">
                      <span className={`text-sm font-bold tabular-nums ${meta.text}`}>
                        {st.aqi} AQI
                      </span>
                      <button
                        type="button"
                        onClick={() => quickPinStation(st)}
                        className="rounded-lg border border-pine-border bg-pine-card px-3 py-1.5 text-xs font-medium text-pine-text hover:border-mint/40 hover:text-mint-bright transition"
                      >
                        Save
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </main>

      {/* Add / Edit Saved Location Modal */}
      <Modal
        open={pinOpen}
        onClose={() => setPinOpen(false)}
        title={editing ? 'Edit Saved Location' : 'Pin Lahore Monitoring Station'}
        subtitle={
          editing
            ? 'Rename your station bookmark or mark it as your primary dashboard station.'
            : 'Choose a Lahore neighborhood to monitor live AQI and AI forecasts.'
        }
      >
        <form onSubmit={handleSave} className="space-y-4">
          {!editing && (
            <div>
              <label className="block text-[11px] font-medium text-pine-muted mb-1.5">Station</label>
              <select
                value={form.locationId}
                onChange={(e) => {
                  const chosen = allStations.find((s) => String(s.location_id) === e.target.value);
                  setForm({
                    ...form,
                    locationId: e.target.value,
                    nickname: chosen ? chosen.zone_name : form.nickname,
                  });
                }}
                className="pine-input w-full rounded-xl px-3.5 py-2.5 text-sm"
                required
              >
                {allStations.map((s) => (
                  <option key={s.location_id} value={s.location_id}>
                    {s.zone_name} ({s.aqi} AQI)
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-[11px] font-medium text-pine-muted mb-1.5">Nickname</label>
            <input
              type="text"
              value={form.nickname}
              onChange={(e) => setForm({ ...form, nickname: e.target.value })}
              placeholder="e.g., Campus Gate, Home Gulberg"
              className="pine-input w-full rounded-xl px-3.5 py-2.5 text-sm"
              required
            />
          </div>

          <label className="flex items-center gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={form.isPrimary}
              onChange={(e) => setForm({ ...form, isPrimary: e.target.checked })}
              className="h-4 w-4 rounded accent-[#4ADE80]"
            />
            <span className="text-xs text-pine-muted">Set as my primary Lahore station</span>
          </label>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setPinOpen(false)}
              className="rounded-lg border border-pine-border bg-pine-surface px-4 py-2 text-xs font-medium text-pine-text hover:bg-pine-elevated"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-mint px-4 py-2 text-xs font-semibold text-[#08120B] hover:bg-mint-bright disabled:opacity-60"
            >
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Pin Station'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
        loading={deleting}
        title="Unpin Saved Location?"
        message={`Are you sure you want to remove "${deleteTarget?.nickname}" from your saved Lahore stations?`}
        confirmLabel="Unpin"
      />
    </div>
  );
}
