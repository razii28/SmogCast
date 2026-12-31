import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, Eye, EyeOff, Loader2 } from 'lucide-react';
import BrandLogo from '../components/ui/BrandLogo';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export default function LoginPage() {
  const { login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = location.state?.from || '/dashboard';

  const [email, setEmail] = useState('ayesha.student@lums.edu.pk');
  const [password, setPassword] = useState('Password123!');
  const [showPwd, setShowPwd] = useState(false);
  const [remember, setRemember] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!email.trim() || !password) {
      return setError('Please enter both your email address and password.');
    }

    setSubmitting(true);
    try {
      const user = await login(email.trim(), password, remember);
      toast.success(`Welcome back, ${user.name}!`);
      if (user.role === 'admin' && redirectTo === '/admin') {
        navigate('/admin');
      } else {
        navigate(redirectTo === '/login' ? '/dashboard' : redirectTo);
      }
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
          <h1 className="text-2xl font-bold tracking-tight text-pine-text">Welcome back</h1>
          <p className="mt-1 text-xs text-pine-muted leading-relaxed">
            Sign in to view your saved Lahore stations, 48h AI forecasts, and smog alerts.
          </p>

          {error && (
            <div className="mt-4 rounded-xl border border-red-500/35 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-200">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label className="block text-[11px] font-medium text-pine-muted mb-1.5">Email address</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ayesha.student@lums.edu.pk"
                className="pine-input w-full rounded-xl px-3.5 py-2.5 text-sm placeholder:text-pine-dim"
                required
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-[11px] font-medium text-pine-muted">Password</label>
                <button
                  type="button"
                  onClick={() => toast.info('Demo accounts: User (Password123!) · Admin (Admin123!)')}
                  className="text-[11px] font-medium text-mint hover:text-mint-bright"
                >
                  Forgot password?
                </button>
              </div>
              <div className="relative">
                <input
                  type={showPwd ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="pine-input w-full rounded-xl px-3.5 py-2.5 pr-10 text-sm"
                  required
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

            <div className="flex items-center justify-between pt-0.5">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(e) => setRemember(e.target.checked)}
                  className="h-4 w-4 rounded accent-[#4ADE80]"
                />
                <span className="text-xs text-pine-muted">Keep me signed in</span>
              </label>
              <span className="text-[11px] text-pine-dim">Student / Resident</span>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-mint px-4 py-2.5 text-sm font-semibold text-[#08120B] hover:bg-mint-bright disabled:opacity-60 transition shadow-glow"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              Sign in to Dashboard
            </button>
          </form>

          {/* Helpful quick-switch buttons for OS Lab demo evaluation */}
          <div className="mt-5 rounded-xl border border-pine-borderSoft bg-pine-deep/60 p-3">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-pine-dim mb-2">
              Quick Demo Credentials
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setEmail('ayesha.student@lums.edu.pk');
                  setPassword('Password123!');
                }}
                className="rounded-lg border border-pine-border bg-pine-card px-2.5 py-1.5 text-[11px] font-medium text-pine-text hover:border-mint/40 transition"
              >
                Student User
              </button>
              <button
                type="button"
                onClick={() => {
                  setEmail('admin@smogcast.pk');
                  setPassword('Admin123!');
                }}
                className="rounded-lg border border-pine-border bg-pine-card px-2.5 py-1.5 text-[11px] font-medium text-mint-bright hover:border-mint/40 transition"
              >
                Admin Account
              </button>
            </div>
          </div>

          <p className="mt-5 text-center text-xs text-pine-muted">
            New to SmogCast?{' '}
            <Link to="/signup" className="font-semibold text-mint hover:text-mint-bright">
              Create free account
            </Link>
          </p>
        </motion.div>
      </main>

      <footer className="py-5 text-center text-[11px] text-pine-dim">
        Forecasts are XGBoost AI predictions, separate from official EPA readings.
      </footer>
    </div>
  );
}
