import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

function CustomTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-pine-border bg-[#121A14]/95 px-3.5 py-2.5 shadow-xl">
      <div className="text-[11px] font-medium text-pine-muted mb-1.5">{label}</div>
      <div className="space-y-1">
        {payload.map((entry) => (
          <div key={entry.dataKey} className="flex items-center justify-between gap-4 text-xs">
            <span className="flex items-center gap-1.5 text-pine-text">
              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: entry.color }} />
              {entry.name}
            </span>
            <span className="font-semibold tabular-nums" style={{ color: entry.color }}>
              {entry.value} AQI
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function MultiStationComparisonChart({ data = [] }) {
  return (
    <div style={{ width: '100%', height: 225 }}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 10, right: 12, left: -18, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#1E2C22" vertical={false} />
          <XAxis
            dataKey="date"
            axisLine={false}
            tickLine={false}
            tick={{ fill: '#6F8575', fontSize: 11 }}
          />
          <YAxis
            domain={[50, 360]}
            axisLine={false}
            tickLine={false}
            tick={{ fill: '#6F8575', fontSize: 11 }}
          />
          <Tooltip content={<CustomTooltip />} />
          <Line
            type="monotone"
            dataKey="Gulberg III"
            stroke="#4ADE80"
            strokeWidth={2.2}
            dot={false}
            activeDot={{ r: 4 }}
            animationDuration={800}
          />
          <Line
            type="monotone"
            dataKey="Johar Town"
            stroke="#EF4444"
            strokeWidth={2.2}
            dot={false}
            activeDot={{ r: 4 }}
            animationDuration={900}
          />
          <Line
            type="monotone"
            dataKey="DHA Phase 5"
            stroke="#F59E0B"
            strokeWidth={2.2}
            dot={false}
            activeDot={{ r: 4 }}
            animationDuration={1000}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
