import { getSeverityMeta } from '../../utils/aqi';

export function SeverityBadge({ severity, aqi, showDot = true, className = '' }) {
  const meta = getSeverityMeta(aqi !== undefined ? aqi : severity);
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-wide ${meta.bg} ${meta.border} ${meta.text} ${className}`}
    >
      {showDot && <span className={`w-1.5 h-1.5 rounded-full ${meta.dot}`} />}
      {meta.label}
    </span>
  );
}

export function AiPredictionBadge({ label = 'AI Prediction', className = '' }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border border-mint/35 bg-mint/12 px-2.5 py-0.5 text-[11px] font-semibold text-mint-bright ${className}`}
    >
      <span className="w-1.5 h-1.5 rounded-full bg-mint" />
      {label}
    </span>
  );
}
