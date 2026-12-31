import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, Eye, EyeOff, Loader2 } from 'lucide-react';
import BrandLogo from '../components/ui/BrandLogo';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api } from '../api/client';

export default function SignupPage() {
  const { register } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [stations, setStations] = useState([]);
  const [form, setForm] = useState({
    name: '',
    email: '',
    primaryLocationId: '',
    password: '',
    optInAlerts: true,
  });
  const [showPwd, setShowPwd] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/locations')
      .then((res) => {
        const list = res.locations || [];
        setStations(list);
        const gulberg = list.find((s) => s.zone_name === 'Gulberg III') || list[0];
        if (gulberg) setForm((prev) => ({ ...prev, primaryLocationId: String(gulberg.location_id) }));
      })
      .catch(() => {});
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!form.name.trim()) return setError('Full name is required.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      return setError('Please enter a valid email address.');
    }
    if (form.password.length < 8) {
      return setError('Password must be at least 8 characters long.');
    }

    setSubmitting(true);
    try {
      await register({
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
        primaryLocationId: Number(form.primaryLocationId) || null,
        optInAlerts: form.optInAlerts,
      });
      toast.success('Account created! Welcome to SmogCast Lahore.');
      navigate('/dashboard');
    } catch (err) {
      setError(err.message);
      toast.error(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-pine-bg flex flex-col">
      <header className="max-w-3xl w-full mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
        <BrandLogo to="/" />
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-pine-muted hover:text-pine-text transition"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to home
        </Link>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-8">
        <motion.div
          initial={{ opacity: 0, y: 14, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.3 }}
          className="pine-panel w-full max-w-md rounded-2xl p-7 shadow-card"
        >
          <h1 className="text-2xl font-bold tracking-tight text-pine-text">Create your account</h1>
          <p className="mt-1 text-xs text-pine-muted leading-relaxed">
            Register as a Lahore student or resident to save stations and get early smog warnings.
          </p>

          {error && (
            <div className="mt-4 rounded-xl border border-red-500/35 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-200">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label className="block text-[11px] font-medium text-pine-muted mb-1.5">Full name</label>
              <input
                type="text"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Ayesha Tariq"
                className="pine-input w-full rounded-xl px-3.5 py-2.5 text-sm placeholder:text-pine-dim"
                required
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-pine-muted mb-1.5">Email address</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="ayesha.student@lums.edu.pk"
                className="pine-input w-full rounded-xl px-3.5 py-2.5 text-sm placeholder:text-pine-dim"
                required
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-pine-muted mb-1.5">
                Primary Lahore station
              </label>
              <select
                value={form.primaryLocationId}
                onChange={(e) => setForm({ ...form, primaryLocationId: e.target.value })}
                className="pine-input w-full rounded-xl px-3.5 py-2.5 text-sm"
              >
                {stations.map((s) => (
                  <option key={s.location_id} value={s.location_id}>
                    {s.zone_name}, {s.city}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-pine-muted mb-1.5">Password</label>
              <div className="relative">
                <input
                  type={showPwd ? 'text' : 'password'}
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  placeholder="At least 8 characters"
                  className="pine-input w-full rounded-xl px-3.5 py-2.5 pr-10 text-sm placeholder:text-pine-dim"
                  required
                  minLength={8}
                />
                <button
                  type="button"
                  onClick={() => setShowPwd((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-pine-muted hover:text-pine-text"
                  aria-label="Toggle password visibility"
                >
                  {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <label className="flex items-start gap-2.5 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={form.optInAlerts}
                onChange={(e) => setForm({ ...form, optInAlerts: e.target.checked })}
                className="mt-0.5 h-4 w-4 rounded accent-[#4ADE80]"
              />
              <span className="text-[11px] text-pine-muted leading-snug">
                Notify me when AI forecasts predict AQI rising above 200 (Unhealthy) in my saved areas.
              </span>
            </label>

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-mint px-4 py-2.5 text-sm font-semibold text-[#08120B] hover:bg-mint-bright disabled:opacity-60 transition shadow-glow"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              Create SmogCast Account
            </button>
          </form>

          <p className="mt-5 text-center text-xs text-pine-muted">
            Already registered?{' '}
            <Link to="/login" className="font-semibold text-mint hover:text-mint-bright">
              Sign in
            </Link>
          </p>
        </motion.div>
      </main>

      <footer className="py-5 text-center text-[11px] text-pine-dim">
        Free environmental health planning powered by Open-Meteo &amp; XGBoost.
      </footer>
    </div>
  );
}
