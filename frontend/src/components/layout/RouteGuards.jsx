import { Navigate, useLocation } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { PageSkeleton } from '../ui/Skeleton';

export function ProtectedRoute({ children }) {
  const { isAuthenticated, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen bg-pine-bg pt-16">
        <PageSkeleton />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  return children;
}

export function AdminRoute({ children }) {
  const { isAuthenticated, isAdmin, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen bg-pine-bg pt-16">
        <PageSkeleton />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-pine-bg flex items-center justify-center p-6">
        <div className="pine-panel max-w-md w-full rounded-2xl p-8 text-center shadow-card">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl border border-red-500/35 bg-red-500/15 text-red-400">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <span className="inline-block rounded-full border border-red-500/30 bg-red-500/10 px-3 py-0.5 text-xs font-semibold text-red-300 mb-3">
            403 Forbidden
          </span>
          <h2 className="text-xl font-bold text-pine-text">Administrator Access Required</h2>
          <p className="mt-2 text-sm text-pine-muted leading-relaxed">
            The Admin &amp; ML Pipeline telemetry console is restricted to administrator accounts.
            Your current role is <span className="text-pine-text font-medium">Student / Resident</span>.
          </p>
          <div className="mt-6 flex items-center justify-center gap-3">
            <Link
              to="/dashboard"
              className="rounded-lg bg-mint px-4 py-2 text-sm font-semibold text-[#08120B] hover:bg-mint-bright transition"
            >
              Return to Dashboard
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return children;
}
