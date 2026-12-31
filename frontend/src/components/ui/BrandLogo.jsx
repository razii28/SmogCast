import { Link } from 'react-router-dom';

export default function BrandLogo({
  to = '/',
  title = 'SmogCast',
  subtitle = 'Lahore Air Planner',
  compact = false,
}) {
  return (
    <Link to={to} className="flex items-center gap-2.5 group shrink-0">
      <div
        className={`flex items-center justify-center rounded-lg bg-mint text-[#08120B] shadow-glow transition-transform duration-200 group-hover:scale-105 ${
          compact ? 'w-7 h-7' : 'w-8 h-8'
        }`}
      >
        <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
          <path d="M12 2C7.5 6.2 5 10.1 5 13.7A7 7 0 0 0 12 21a7 7 0 0 0 7-7.3c0-1.6-.6-3.3-1.7-5-1.1 1.6-2.4 2.4-3.7 2.4 1.3-2.5.7-6.1-1.6-9.1Z" />
        </svg>
      </div>
      <div className="leading-tight">
        <div className="text-sm font-bold tracking-tight text-pine-text">{title}</div>
        {subtitle && <div className="text-[11px] text-pine-muted leading-none mt-0.5">{subtitle}</div>}
      </div>
    </Link>
  );
}
