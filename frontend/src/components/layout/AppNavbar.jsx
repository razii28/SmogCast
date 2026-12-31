import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Bell,
  CheckCheck,
  ChevronDown,
  History,
  LayoutGrid,
  MapPin,
  Shield,
  User,
} from 'lucide-react';
import BrandLogo from '../ui/BrandLogo';
import { useAuth } from '../../context/AuthContext';
import { useStations } from '../../context/StationContext';
import { useToast } from '../../context/ToastContext';
import { api } from '../../api/client';
import { SeverityBadge } from '../ui/SeverityBadge';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutGrid },
  { to: '/locations', label: 'Locations', icon: MapPin },
  { to: '/history', label: 'History', icon: History },
  { to: '/profile', label: 'Profile', icon: User },
];

export default function AppNavbar() {
  const { isAdmin } = useAuth();
  const {
    stations,
    activeLocationId,
    setActiveLocationId,
    unreadCount,
    setUnreadCount,
  } = useStations();
  const toast = useToast();
  const navigate = useNavigate();

  const [stationOpen, setStationOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const [notifs, setNotifs] = useState([]);
  const [notifLoading, setNotifLoading] = useState(false);
  const stationRef = useRef(null);
  const bellRef = useRef(null);

  const activeStation = stations.find((s) => s.location_id === activeLocationId) || stations[0];

  useEffect(() => {
    const onDocClick = (e) => {
      if (stationRef.current && !stationRef.current.contains(e.target)) setStationOpen(false);
      if (bellRef.current && !bellRef.current.contains(e.target)) setBellOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const toggleBell = async () => {
    const next = !bellOpen;
    setBellOpen(next);
    if (next) {
      setNotifLoading(true);
      try {
        const data = await api.get('/notifications');
        const list = data.notifications || [];
        setNotifs(list.slice(0, 5));
        setUnreadCount(list.filter((n) => !n.is_read).length);
      } catch {
        toast.error('Failed to load notifications.');
      } finally {
        setNotifLoading(false);
      }
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await api.put('/notifications/read-all');
      setNotifs((prev) => prev.map((n) => ({ ...n, is_read: true })));
      setUnreadCount(0);
      toast.success('All alerts marked as read.');
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <header className="sticky top-0 z-50 border-b border-pine-borderSoft bg-[#101712]/90 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        <BrandLogo to="/dashboard" />

        {/* Center Navigation Pills */}
        <nav className="hidden md:flex items-center gap-1 rounded-xl border border-pine-borderSoft bg-pine-deep/70 p-1">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-medium transition-all ${
                  isActive
                    ? 'bg-mint/15 text-mint-bright border border-mint/25 shadow-sm'
                    : 'text-pine-muted hover:text-pine-text border border-transparent'
                }`
              }
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
            </NavLink>
          ))}
          {isAdmin && (
            <NavLink
              to="/admin"
              className={({ isActive }) =>
                `flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-medium transition-all ${
                  isActive
                    ? 'bg-mint/15 text-mint-bright border border-mint/25'
                    : 'text-pine-muted hover:text-pine-text border border-transparent'
                }`
              }
            >
              <Shield className="w-3.5 h-3.5" />
              Admin
            </NavLink>
          )}
        </nav>

        {/* Right Controls: Station Switcher & Notification Bell */}
        <div className="flex items-center gap-2.5">
          {/* Station Dropdown */}
          <div className="relative" ref={stationRef}>
            <button
              type="button"
              onClick={() => setStationOpen((v) => !v)}
              className="flex items-center gap-2 rounded-full border border-pine-border bg-pine-card px-3 py-1.5 text-xs font-medium text-pine-text hover:border-mint/40 transition"
            >
              <MapPin className="w-3.5 h-3.5 text-mint" />
              <span className="max-w-[110px] truncate">{activeStation?.zone_name || 'Gulberg III'}</span>
              <ChevronDown className="w-3.5 h-3.5 text-pine-muted" />
            </button>
            <AnimatePresence>
              {stationOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 6, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 4, scale: 0.97 }}
                  transition={{ duration: 0.15 }}
                  className="absolute right-0 mt-2 w-64 max-h-80 overflow-y-auto rounded-xl border border-pine-border bg-[#141D17] p-1.5 shadow-2xl"
                >
                  <div className="px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-pine-dim">
                    Lahore Monitoring Stations
                  </div>
                  {stations.map((s) => (
                    <button
                      key={s.location_id}
                      type="button"
                      onClick={() => {
                        setActiveLocationId(s.location_id);
                        setStationOpen(false);
                        navigate('/dashboard');
                      }}
                      className={`w-full flex items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs transition ${
                        s.location_id === activeLocationId
                          ? 'bg-mint/15 text-mint-bright'
                          : 'text-pine-text hover:bg-pine-elevated'
                      }`}
                    >
                      <span className="truncate font-medium">{s.zone_name}</span>
                      <span className="tabular-nums text-[11px] text-pine-muted ml-2">{s.aqi} AQI</span>
                    </button>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Notification Bell */}
          <div className="relative" ref={bellRef}>
            <button
              type="button"
              onClick={toggleBell}
              className="relative flex h-8 w-8 items-center justify-center rounded-full border border-pine-border bg-pine-card text-pine-text hover:border-mint/40 transition"
              aria-label="Notifications"
            >
              <Bell className="w-3.5 h-3.5" />
              {unreadCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-500 px-1 text-[9px] font-bold text-white tabular-nums">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>
            <AnimatePresence>
              {bellOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 6, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 4, scale: 0.97 }}
                  transition={{ duration: 0.15 }}
                  className="absolute right-0 mt-2 w-80 rounded-2xl border border-pine-border bg-[#141D17] shadow-2xl overflow-hidden"
                >
                  <div className="flex items-center justify-between border-b border-pine-borderSoft px-4 py-3">
                    <span className="text-xs font-semibold text-pine-text">Recent Smog Alerts</span>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={handleMarkAllRead}
                        className="flex items-center gap-1 text-[11px] font-medium text-mint hover:text-mint-bright"
                      >
                        <CheckCheck className="w-3.5 h-3.5" />
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-pine-borderSoft">
                    {notifLoading ? (
                      <div className="p-4 text-center text-xs text-pine-muted">Loading alerts...</div>
                    ) : notifs.length === 0 ? (
                      <div className="p-5 text-center text-xs text-pine-muted">No alerts yet.</div>
                    ) : (
                      notifs.map((n) => (
                        <div
                          key={n.notif_id}
                          className={`px-4 py-3 transition ${n.is_read ? 'opacity-70' : 'bg-mint/[0.03]'}`}
                        >
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <span className="text-xs font-semibold text-pine-text truncate">{n.title}</span>
                            <SeverityBadge severity={n.severity} showDot={false} className="text-[9px] px-1.5 py-0" />
                          </div>
                          <p className="text-[11px] text-pine-muted line-clamp-2">{n.message}</p>
                        </div>
                      ))
                    )}
                  </div>
                  <div className="border-t border-pine-borderSoft px-4 py-2.5 text-center bg-pine-deep/50">
                    <Link
                      to="/profile"
                      onClick={() => setBellOpen(false)}
                      className="text-xs font-medium text-mint hover:text-mint-bright"
                    >
                      Manage alerts &amp; notifications →
                    </Link>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>

      {/* Mobile Bottom Nav Strip */}
      <div className="md:hidden flex items-center justify-around border-t border-pine-borderSoft bg-[#0E1410] px-2 py-1.5">
        {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-medium ${
                isActive ? 'bg-mint/15 text-mint-bright' : 'text-pine-muted'
              }`
            }
          >
            <Icon className="w-3.5 h-3.5" />
            {label}
          </NavLink>
        ))}
        {isAdmin && (
          <NavLink
            to="/admin"
            className={({ isActive }) =>
              `flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-medium ${
                isActive ? 'bg-mint/15 text-mint-bright' : 'text-pine-muted'
              }`
            }
          >
            <Shield className="w-3.5 h-3.5" />
            Admin
          </NavLink>
        )}
      </div>
    </header>
  );
}
