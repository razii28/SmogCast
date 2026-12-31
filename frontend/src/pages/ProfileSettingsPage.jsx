import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Bell,
  Check,
  Edit3,
  LogOut,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import AppNavbar from '../components/layout/AppNavbar';
import Toggle from '../components/ui/Toggle';
import { SeverityBadge } from '../components/ui/SeverityBadge';
import Modal from '../components/ui/Modal';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import EmptyState from '../components/ui/EmptyState';
import { Skeleton } from '../components/ui/Skeleton';
import { useAuth } from '../context/AuthContext';
import { useStations } from '../context/StationContext';
import { useToast } from '../context/ToastContext';
import { api } from '../api/client';
import { formatShortPkt, getInitials } from '../utils/aqi';

const SENSITIVITY_OPTIONS = [
  { id: 'Standard Adult', desc: 'Alert above 180 AQI' },
  { id: 'Sensitive / Asthma', desc: 'Alert above 120 AQI' },
  { id: 'Outdoor Runner / Cyclist', desc: 'Alert above 100 AQI' },
];

const THRESHOLDS = [100, 150, 200, 250];

export default function ProfileSettingsPage() {
  const { user, logout, updateProfile, refreshUser } = useAuth();
  const { stations, savedLocations, setUnreadCount, refreshUserStations } = useStations();
  const toast = useToast();
  const navigate = useNavigate();

  const [prefs, setPrefs] = useState({
    threshold_aqi: 150,
    sensitivity_profile: 'Sensitive / Asthma',
    spike_warning_enabled: true,
    commute_brief_enabled: true,
    weekly_digest_enabled: false,
  });
  const [savingPrefs, setSavingPrefs] = useState(false);

  // Notifications CRUD state
  const [notifications, setNotifications] = useState([]);
  const [notifSearch, setNotifSearch] = useState('');
  const [notifSeverity, setNotifSeverity] = useState('all');
  const [notifStatus, setNotifStatus] = useState('all');
  const [loading, setLoading] = useState(true);

  // Edit profile modal
  const [profileModal, setProfileModal] = useState(false);
  const [profileForm, setProfileForm] = useState({ name: '', email: '', primaryLocationId: '' });
  const [savingProfile, setSavingProfile] = useState(false);

  // Create custom alert modal
  const [alertModal, setAlertModal] = useState(false);
  const [alertForm, setAlertForm] = useState({
    title: '',
    message: '',
    locationId: '',
    severity: 'Sensitive',
  });
  const [savingAlert, setSavingAlert] = useState(false);

  // Delete notification confirmation
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ status: notifStatus });
      if (notifSearch.trim()) qs.set('search', notifSearch.trim());
      if (notifSeverity !== 'all') qs.set('severity', notifSeverity);

      const [prefRes, notifRes] = await Promise.all([
        api.get('/alerts/preferences'),
        api.get(`/notifications?${qs.toString()}`),
      ]);
      if (prefRes.preferences) setPrefs(prefRes.preferences);
      const list = notifRes.notifications || [];
      setNotifications(list);
      if (notifStatus === 'all' && !notifSearch && notifSeverity === 'all') {
        setUnreadCount(list.filter((n) => !n.is_read).length);
      }
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [notifSearch, notifSeverity, notifStatus, setUnreadCount, toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSavePreferences = async () => {
    setSavingPrefs(true);
    try {
      const res = await api.put('/alerts/preferences', prefs);
      setPrefs(res.preferences);
      toast.success('Alert preferences saved!');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingPrefs(false);
    }
  };

  const openProfileEdit = () => {
    setProfileForm({
      name: user?.name || '',
      email: user?.email || '',
      primaryLocationId: user?.primary_location_id ? String(user.primary_location_id) : '',
    });
    setProfileModal(true);
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (!profileForm.name.trim()) return toast.error('Full name cannot be empty.');
    setSavingProfile(true);
    try {
      await updateProfile({
        name: profileForm.name.trim(),
        email: profileForm.email.trim(),
        primaryLocationId: profileForm.primaryLocationId ? Number(profileForm.primaryLocationId) : null,
      });
      await refreshUserStations();
      toast.success('Profile updated successfully!');
      setProfileModal(false);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingProfile(false);
    }
  };

  const handleCreateAlert = async (e) => {
    e.preventDefault();
    if (!alertForm.title.trim() || !alertForm.message.trim()) {
      return toast.error('Title and message are required.');
    }
    setSavingAlert(true);
    try {
      await api.post('/notifications', {
        title: alertForm.title.trim(),
        message: alertForm.message.trim(),
        locationId: alertForm.locationId ? Number(alertForm.locationId) : null,
        severity: alertForm.severity,
      });
      toast.success('Custom alert created!');
      setAlertModal(false);
      setAlertForm({ title: '', message: '', locationId: '', severity: 'Sensitive' });
      await Promise.all([loadData(), refreshUser()]);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingAlert(false);
    }
  };

  const toggleRead = async (n) => {
    try {
      await api.put(`/notifications/${n.notif_id}`, { is_read: !n.is_read });
      loadData();
      refreshUserStations();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const confirmDeleteNotif = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/notifications/${deleteTarget.notif_id}`);
      toast.success('Notification deleted.');
      setDeleteTarget(null);
      await Promise.all([loadData(), refreshUserStations()]);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setDeleting(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    toast.info('You have been logged out.');
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-pine-bg flex flex-col">
      <AppNavbar />

      <main className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-7 space-y-6">
        {/* Header matching Figure 7 */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-pine-text">
              User Panel &amp; Settings
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-pine-muted">
              Personalize your Lahore smog alerts, saved stations, and outdoor activity sensitivity.
            </p>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-2 rounded-xl border border-pine-border bg-pine-card px-4 py-2 text-xs font-medium text-pine-text hover:border-red-500/40 hover:text-red-300 transition"
          >
            <LogOut className="w-3.5 h-3.5" />
            Log out
          </button>
        </div>

        {/* 2-Column Layout matching Figure 7 */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left Column: Profile Card + Health Sensitivity */}
          <div className="lg:col-span-4 space-y-5">
            {/* Profile Card */}
            <section className="pine-panel rounded-2xl p-5 shadow-card">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-mint/15 border border-mint/35 text-sm font-bold text-mint-bright">
                    {getInitials(user?.name)}
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-sm font-bold text-pine-text truncate">{user?.name}</h2>
                    <p className="text-[11px] text-pine-muted truncate">{user?.email}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={openProfileEdit}
                  className="rounded-lg p-1.5 text-pine-muted hover:text-mint hover:bg-mint/10 transition"
                  title="Edit profile"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-mint/12 border border-mint/25 px-2.5 py-0.5 text-[10px] font-semibold text-mint-bright">
                  {user?.role === 'admin' ? 'Administrator · Lahore' : 'Student · Lahore'}
                </span>
                <span className="rounded-full border border-pine-border bg-pine-deep px-2.5 py-0.5 text-[10px] font-medium text-pine-muted tabular-nums">
                  {user?.saved_forecasts_count ?? 0} saved forecasts
                </span>
              </div>

              <div className="mt-4 pt-3.5 border-t border-pine-borderSoft flex items-center justify-between text-xs">
                <span className="text-pine-muted">Primary Station</span>
                <span className="font-semibold text-mint-bright">
                  {user?.primary_station_name || 'Not set'}
                </span>
              </div>
            </section>

            {/* Health Sensitivity Radio Card */}
            <section className="pine-panel rounded-2xl p-5 shadow-card">
              <h3 className="text-sm font-bold text-pine-text">Health Sensitivity</h3>
              <p className="text-[11px] text-pine-muted mt-0.5 mb-3.5">
                Adjusts AI outdoor activity windows and precaution intensity.
              </p>

              <div className="space-y-2.5">
                {SENSITIVITY_OPTIONS.map((opt) => {
                  const active = prefs.sensitivity_profile === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setPrefs((p) => ({ ...p, sensitivity_profile: opt.id }))}
                      className={`w-full flex items-center justify-between rounded-xl border px-3.5 py-3 text-left transition ${
                        active
                          ? 'border-mint/45 bg-mint/10'
                          : 'border-pine-borderSoft bg-pine-deep/60 hover:border-pine-border'
                      }`}
                    >
                      <div>
                        <div className="text-xs font-semibold text-pine-text">{opt.id}</div>
                        <div className={`text-[10px] mt-0.5 ${active ? 'text-mint/85' : 'text-pine-dim'}`}>
                          {opt.desc}
                        </div>
                      </div>
                      <span
                        className={`flex h-4 w-4 items-center justify-center rounded-full border ${
                          active ? 'border-mint bg-mint' : 'border-pine-dim'
                        }`}
                      >
                        {active && <Check className="w-2.5 h-2.5 text-[#08120B] stroke-[3]" />}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          </div>

          {/* Right Column: Deteriorating Air Quality Alerts + Saved Strip */}
          <div className="lg:col-span-8 space-y-5">
            {/* Alert Preferences Card */}
            <section className="pine-panel rounded-2xl p-5 sm:p-6 shadow-card">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-pine-text">Deteriorating Air Quality Alerts</h2>
                  <p className="text-[11px] text-pine-muted mt-0.5">
                    Notify me when forecasted AQI exceeds my threshold for Lahore.
                  </p>
                </div>
                <span className="rounded-full border border-mint/30 bg-mint/12 px-3 py-1 text-xs font-bold text-mint-bright tabular-nums">
                  {prefs.threshold_aqi} AQI
                </span>
              </div>

              <div className="mt-4">
                <div className="text-[11px] font-medium text-pine-muted mb-2">
                  Alert Threshold (AI Prediction &amp; Live AQI)
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {THRESHOLDS.map((val) => {
                    const active = Number(prefs.threshold_aqi) === val;
                    return (
                      <button
                        key={val}
                        type="button"
                        onClick={() => setPrefs((p) => ({ ...p, threshold_aqi: val }))}
                        className={`rounded-lg border px-3.5 py-1.5 text-xs font-semibold tabular-nums transition ${
                          active
                            ? 'border-mint bg-mint text-[#08120B]'
                            : 'border-pine-border bg-pine-deep text-pine-muted hover:text-pine-text'
                        }`}
                      >
                        {val} AQI
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="mt-5 divide-y divide-pine-borderSoft">
                <div className="flex items-center justify-between gap-4 py-3.5">
                  <div>
                    <div className="text-xs font-semibold text-pine-text">Rapid Smog Spike Warning</div>
                    <div className="text-[11px] text-pine-muted">
                      Alert when 24h XGBoost forecast predicts a +40 AQI jump
                    </div>
                  </div>
                  <Toggle
                    checked={prefs.spike_warning_enabled}
                    onChange={(val) => setPrefs((p) => ({ ...p, spike_warning_enabled: val }))}
                    label="Rapid Smog Spike Warning"
                  />
                </div>
                <div className="flex items-center justify-between gap-4 py-3.5">
                  <div>
                    <div className="text-xs font-semibold text-pine-text">
                      Morning Campus Commute Brief (07:00 PKT)
                    </div>
                    <div className="text-[11px] text-pine-muted">
                      Daily summary of safest outdoor window and mask advice
                    </div>
                  </div>
                  <Toggle
                    checked={prefs.commute_brief_enabled}
                    onChange={(val) => setPrefs((p) => ({ ...p, commute_brief_enabled: val }))}
                    label="Morning Campus Commute Brief"
                  />
                </div>
                <div className="flex items-center justify-between gap-4 py-3.5">
                  <div>
                    <div className="text-xs font-semibold text-pine-text">
                      Weekly Forecast Accuracy Digest
                    </div>
                    <div className="text-[11px] text-pine-muted">
                      Compare your saved AI predictions against actual EPA/Open-Meteo readings
                    </div>
                  </div>
                  <Toggle
                    checked={prefs.weekly_digest_enabled}
                    onChange={(val) => setPrefs((p) => ({ ...p, weekly_digest_enabled: val }))}
                    label="Weekly Forecast Accuracy Digest"
                  />
                </div>
              </div>

              <div className="mt-4 flex justify-end">
                <button
                  type="button"
                  onClick={handleSavePreferences}
                  disabled={savingPrefs}
                  className="inline-flex items-center gap-2 rounded-xl bg-mint px-5 py-2 text-xs font-semibold text-[#08120B] hover:bg-mint-bright disabled:opacity-60 transition shadow-glow"
                >
                  <Check className="w-3.5 h-3.5" />
                  {savingPrefs ? 'Saving...' : 'Save Preferences'}
                </button>
              </div>
            </section>

            {/* Saved Lahore Locations Mini Strip matching Figure 7 */}
            <section className="pine-panel rounded-2xl p-5 shadow-card">
              <div className="flex items-center justify-between mb-3.5">
                <h3 className="text-sm font-bold text-pine-text">Saved Lahore Locations</h3>
                <Link to="/locations" className="text-[11px] font-semibold text-mint hover:text-mint-bright">
                  Manage all stations
                </Link>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {savedLocations.slice(0, 3).map((loc) => (
                  <div
                    key={loc.saved_id}
                    className="rounded-xl border border-pine-borderSoft bg-pine-deep/75 p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-pine-text truncate">{loc.nickname}</span>
                      <span
                        className={`text-[10px] font-semibold ${
                          loc.is_primary ? 'text-mint-bright' : 'text-pine-dim'
                        }`}
                      >
                        {loc.is_primary ? 'Primary' : 'Saved'}
                      </span>
                    </div>
                    <div className="mt-1.5 text-sm font-bold text-pine-text tabular-nums">
                      {loc.aqi} AQI
                    </div>
                    <div className="mt-1 text-[10px] text-mint/80">Alerts active</div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>

        {/* Notifications & Custom Alert Rules CRUD Section (Core Feature 2) */}
        <section className="pine-panel rounded-2xl p-5 shadow-card space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-pine-text flex items-center gap-2">
                <Bell className="w-4 h-4 text-mint" />
                Personal Alerts &amp; Notifications
              </h2>
              <p className="text-[11px] text-pine-muted mt-0.5">
                Create custom reminders, filter by status or severity, mark read/unread, or delete alerts.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setAlertModal(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-mint px-3.5 py-2 text-xs font-semibold text-[#08120B] hover:bg-mint-bright transition"
            >
              <Plus className="w-3.5 h-3.5" />
              New Alert Rule
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 min-w-[180px] max-w-xs">
              <Search className="w-3.5 h-3.5 text-pine-dim absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={notifSearch}
                onChange={(e) => setNotifSearch(e.target.value)}
                placeholder="Search alerts..."
                className="pine-input w-full rounded-xl pl-9 pr-3 py-1.5 text-xs placeholder:text-pine-dim"
              />
            </div>
            <select
              value={notifStatus}
              onChange={(e) => setNotifStatus(e.target.value)}
              className="pine-input rounded-xl px-3 py-1.5 text-xs"
            >
              <option value="all">Status: All</option>
              <option value="unread">Unread</option>
              <option value="read">Read</option>
            </select>
            <select
              value={notifSeverity}
              onChange={(e) => setNotifSeverity(e.target.value)}
              className="pine-input rounded-xl px-3 py-1.5 text-xs"
            >
              <option value="all">Severity: All</option>
              <option value="Good">Good</option>
              <option value="Moderate">Moderate</option>
              <option value="Sensitive">Sensitive</option>
              <option value="Unhealthy">Unhealthy</option>
              <option value="Very Unhealthy">Very Unhealthy</option>
            </select>
          </div>

          {loading ? (
            <Skeleton className="h-32" />
          ) : notifications.length === 0 ? (
            <EmptyState
              icon={Bell}
              title="No matching notifications"
              description="Try clearing your search filters or create a new custom smog alert."
            />
          ) : (
            <div className="divide-y divide-pine-borderSoft rounded-xl border border-pine-borderSoft overflow-hidden">
              {notifications.map((n) => (
                <div
                  key={n.notif_id}
                  className={`flex flex-wrap items-start justify-between gap-3 px-4 py-3.5 transition ${
                    n.is_read ? 'bg-pine-deep/40 opacity-75' : 'bg-mint/[0.03]'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold text-pine-text">{n.title}</span>
                      <SeverityBadge severity={n.severity} showDot={false} className="text-[9px] px-1.5 py-0" />
                      {!n.is_read && (
                        <span className="text-[10px] font-semibold text-mint">• Unread</span>
                      )}
                    </div>
                    <p className="text-[11px] text-pine-muted mt-1">{n.message}</p>
                    <div className="text-[10px] text-pine-dim mt-1">
                      {n.station_name ? `${n.station_name} · ` : ''}
                      {formatShortPkt(n.created_at)} PKT
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => toggleRead(n)}
                      className="rounded-lg border border-pine-border bg-pine-card px-2.5 py-1 text-[11px] font-medium text-pine-text hover:border-mint/40 transition"
                    >
                      {n.is_read ? 'Mark unread' : 'Mark read'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(n)}
                      className="rounded-lg p-1.5 text-pine-muted hover:text-red-400 hover:bg-red-500/10 transition"
                      title="Delete alert"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>

      {/* Edit Profile Modal */}
      <Modal
        open={profileModal}
        onClose={() => setProfileModal(false)}
        title="Edit User Profile"
        subtitle="Update your name, email address, and default Lahore monitoring station."
      >
        <form onSubmit={handleSaveProfile} className="space-y-4">
          <div>
            <label className="block text-[11px] font-medium text-pine-muted mb-1.5">Full name</label>
            <input
              type="text"
              value={profileForm.name}
              onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
              className="pine-input w-full rounded-xl px-3.5 py-2.5 text-sm"
              required
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-pine-muted mb-1.5">Email</label>
            <input
              type="email"
              value={profileForm.email}
              onChange={(e) => setProfileForm({ ...profileForm, email: e.target.value })}
              className="pine-input w-full rounded-xl px-3.5 py-2.5 text-sm"
              required
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-pine-muted mb-1.5">Primary Station</label>
            <select
              value={profileForm.primaryLocationId}
              onChange={(e) => setProfileForm({ ...profileForm, primaryLocationId: e.target.value })}
              className="pine-input w-full rounded-xl px-3.5 py-2.5 text-sm"
            >
              {stations.map((s) => (
                <option key={s.location_id} value={s.location_id}>
                  {s.zone_name}
                </option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setProfileModal(false)}
              className="rounded-lg border border-pine-border bg-pine-surface px-4 py-2 text-xs font-medium text-pine-text"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingProfile}
              className="rounded-lg bg-mint px-4 py-2 text-xs font-semibold text-[#08120B] hover:bg-mint-bright"
            >
              {savingProfile ? 'Saving...' : 'Save Profile'}
            </button>
          </div>
        </form>
      </Modal>

      {/* New Custom Alert Modal */}
      <Modal
        open={alertModal}
        onClose={() => setAlertModal(false)}
        title="Create Custom Smog Alert"
        subtitle="Add a personal advisory or reminder linked to a Lahore station."
      >
        <form onSubmit={handleCreateAlert} className="space-y-4">
          <div>
            <label className="block text-[11px] font-medium text-pine-muted mb-1.5">Alert Title</label>
            <input
              type="text"
              value={alertForm.title}
              onChange={(e) => setAlertForm({ ...alertForm, title: e.target.value })}
              placeholder="e.g., Carry KN95 for evening lab"
              className="pine-input w-full rounded-xl px-3.5 py-2.5 text-sm"
              required
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-pine-muted mb-1.5">Station</label>
              <select
                value={alertForm.locationId}
                onChange={(e) => setAlertForm({ ...alertForm, locationId: e.target.value })}
                className="pine-input w-full rounded-xl px-3 py-2.5 text-sm"
              >
                <option value="">General Lahore</option>
                {stations.map((s) => (
                  <option key={s.location_id} value={s.location_id}>
                    {s.zone_name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-pine-muted mb-1.5">Severity</label>
              <select
                value={alertForm.severity}
                onChange={(e) => setAlertForm({ ...alertForm, severity: e.target.value })}
                className="pine-input w-full rounded-xl px-3 py-2.5 text-sm"
              >
                <option value="Good">Good</option>
                <option value="Moderate">Moderate</option>
                <option value="Sensitive">Sensitive</option>
                <option value="Unhealthy">Unhealthy</option>
                <option value="Very Unhealthy">Very Unhealthy</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-[11px] font-medium text-pine-muted mb-1.5">Message</label>
            <textarea
              rows={3}
              value={alertForm.message}
              onChange={(e) => setAlertForm({ ...alertForm, message: e.target.value })}
              placeholder="Details for your alert notification..."
              className="pine-input w-full rounded-xl px-3.5 py-2.5 text-sm resize-none"
              required
            />
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setAlertModal(false)}
              className="rounded-lg border border-pine-border bg-pine-surface px-4 py-2 text-xs font-medium text-pine-text"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingAlert}
              className="rounded-lg bg-mint px-4 py-2 text-xs font-semibold text-[#08120B] hover:bg-mint-bright"
            >
              {savingAlert ? 'Creating...' : 'Create Alert'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDeleteNotif}
        loading={deleting}
        title="Delete Notification?"
        message={`Are you sure you want to delete "${deleteTarget?.title}"?`}
      />
    </div>
  );
}
