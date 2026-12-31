import { motion } from 'framer-motion';

export default function SeverityBar({ aqi = 0 }) {
  const clamped = Math.max(0, Math.min(500, Number(aqi) || 0));
  const pct = (clamped / 500) * 100;

  return (
    <div className="mt-4">
      <div className="relative h-2 w-full rounded-full bg-gradient-to-r from-[#4ADE80] via-[#FACC15] via-45% via-[#FB923C] via-60% to-[#EF4444]">
        <motion.div
          initial={{ left: '0%' }}
          animate={{ left: `${pct}%` }}
          transition={{ duration: 0.85, ease: 'easeOut' }}
          className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3.5 h-3.5 rounded-full bg-white border-2 border-[#0E1410] shadow-md"
        />
      </div>
      <div className="mt-1.5 flex items-center justify-between text-[10px] text-pine-muted tabular-nums">
        <span>0 Good</span>
        <span>201–300</span>
        <span>500</span>
      </div>
    </div>
  );
}
