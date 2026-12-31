import { Link } from 'react-router-dom';
import { Activity, ArrowLeft, Cpu, Database, Users } from 'lucide-react';
import BrandLogo from '../ui/BrandLogo';

const TABS = [
  { id: 'pipeline', label: 'Pipeline & OS', icon: Activity },
  { id: 'models', label: 'ML Models', icon: Cpu },
  { id: 'stations', label: 'Stations', icon: Database },
  { id: 'users', label: 'Users', icon: Users },
];

export default function AdminNavbar({ activeTab, onTabChange }) {
  return (
    <header className="sticky top-0 z-50 border-b border-pine-borderSoft bg-[#101712]/92 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        <BrandLogo to="/admin" title="SmogCast Admin" subtitle="ML Pipeline & OS Telemetry" />

        <nav className="hidden md:flex items-center gap-1 rounded-xl border border-pine-borderSoft bg-pine-deep/70 p-1">
          {TABS.map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onTabChange(id)}
                className={`flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-medium transition-all ${
                  active
                    ? 'bg-mint/15 text-mint-bright border border-mint/25'
                    : 'text-pine-muted hover:text-pine-text border border-transparent'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {label}
              </button>
            );
          })}
        </nav>

        <Link
          to="/dashboard"
          className="inline-flex items-center gap-1.5 rounded-lg border border-pine-border bg-pine-card px-3 py-1.5 text-xs font-medium text-pine-text hover:border-mint/40 hover:text-mint-bright transition"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to App
        </Link>
      </div>
      <div className="md:hidden flex items-center justify-around border-t border-pine-borderSoft px-2 py-1.5">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => onTabChange(id)}
            className={`flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium ${
              activeTab === id ? 'bg-mint/15 text-mint-bright' : 'text-pine-muted'
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            {label}
          </button>
        ))}
      </div>
    </header>
  );
}
