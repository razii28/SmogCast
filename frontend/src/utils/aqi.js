export function getSeverity(aqi) {
  const v = Number(aqi) || 0;
  if (v <= 50) return 'Good';
  if (v <= 100) return 'Moderate';
  if (v <= 200) return 'Sensitive';
  if (v <= 300) return 'Unhealthy';
  return 'Very Unhealthy';
}

export function getSeverityMeta(severityOrAqi) {
  const sev = typeof severityOrAqi === 'number' ? getSeverity(severityOrAqi) : severityOrAqi;
  switch (sev) {
    case 'Good':
      return {
        label: 'Good',
        text: 'text-[#4ADE80]',
        bg: 'bg-[#4ADE80]/15',
        border: 'border-[#4ADE80]/30',
        dot: 'bg-[#4ADE80]',
        hex: '#4ADE80',
      };
    case 'Moderate':
      return {
        label: 'Moderate',
        text: 'text-[#FACC15]',
        bg: 'bg-[#FACC15]/15',
        border: 'border-[#FACC15]/30',
        dot: 'bg-[#FACC15]',
        hex: '#FACC15',
      };
    case 'Sensitive':
      return {
        label: 'Sensitive',
        text: 'text-[#FB923C]',
        bg: 'bg-[#FB923C]/15',
        border: 'border-[#FB923C]/30',
        dot: 'bg-[#FB923C]',
        hex: '#FB923C',
      };
    case 'Unhealthy':
      return {
        label: 'Unhealthy',
        text: 'text-[#F87171]',
        bg: 'bg-[#EF4444]/15',
        border: 'border-[#EF4444]/35',
        dot: 'bg-[#EF4444]',
        hex: '#EF4444',
      };
    case 'Very Unhealthy':
    default:
      return {
        label: 'Very Unhealthy',
        text: 'text-[#F87171]',
        bg: 'bg-[#DC2626]/20',
        border: 'border-[#DC2626]/45',
        dot: 'bg-[#DC2626]',
        hex: '#DC2626',
      };
  }
}

export function formatShortPkt(iso) {
  if (!iso) return '—';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '—';
  const datePart = dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  const hh = String(dt.getHours()).padStart(2, '0');
  const mm = String(dt.getMinutes()).padStart(2, '0');
  return `${datePart} · ${hh}:${mm}`;
}

export function getInitials(name = '') {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'SC';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}
