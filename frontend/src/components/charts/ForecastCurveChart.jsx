import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

function CustomTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  const pt = payload[0].payload;
  return (
    <div className="rounded-xl border border-pine-border bg-[#121A14]/95 px-3.5 py-2.5 shadow-xl backdrop-blur-md">
      <div className="text-[11px] font-medium text-pine-muted mb-1">{label} PKT</div>
      <div className="flex items-baseline gap-1.5">
        <span className="text-lg font-bold text-mint-bright tabular-nums">{pt.predictedAqi}</span>
        <span className="text-[11px] text-pine-muted">US AQI</span>
      </div>
      <div className="mt-1 text-[10px] font-semibold uppercase tracking-wider text-mint/80">
        AI Prediction · {pt.severity}
      </div>
    </div>
  );
}

function CustomDot(props) {
  const { cx, cy, payload } = props;
  if (!cx || !cy || (!payload?.isLow && !payload?.isPeak)) return null;
  const isPeak = payload.isPeak;
  const stroke = isPeak ? '#F87171' : '#4ADE80';
  return (
    <g>
      <circle cx={cx} cy={cy} r={8} fill={stroke} fillOpacity={0.18} />
      <circle cx={cx} cy={cy} r={4} fill="#0E1410" stroke={stroke} strokeWidth={2} />
      <text
        x={cx}
        y={isPeak ? cy - 12 : cy - 12}
        textAnchor="middle"
        fill={isPeak ? '#FCA5A5' : '#6EE792'}
        fontSize={12}
        fontWeight={700}
      >
        {payload.predictedAqi}
      </text>
    </g>
  );
}

export default function ForecastCurveChart({ data = [], height = 230, compact = false }) {
  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 24, right: 16, left: compact ? -24 : -18, bottom: 4 }}>
          <defs>
            <linearGradient id="smogcastLineGrad" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#6EE792" />
              <stop offset="48%" stopColor="#4ADE80" />
              <stop offset="76%" stopColor="#F59E0B" />
              <stop offset="100%" stopColor="#EF4444" />
            </linearGradient>
            <linearGradient id="smogcastFillGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#4ADE80" stopOpacity={0.22} />
              <stop offset="100%" stopColor="#4ADE80" stopOpacity={0} />
            </linearGradient>
          </defs>
          {!compact && (
            <CartesianGrid strokeDasharray="3 3" stroke="#1E2C22" vertical={false} />
          )}
          <XAxis
            dataKey="time"
            axisLine={false}
            tickLine={false}
            tick={{ fill: '#6F8575', fontSize: 11 }}
            hide={compact}
          />
          <YAxis
            domain={['dataMin - 25', 'dataMax + 35']}
            axisLine={false}
            tickLine={false}
            tick={{ fill: '#6F8575', fontSize: 11 }}
            hide={compact}
          />
          <Tooltip content={<CustomTooltip />} cursor={{ stroke: '#2A3B2F', strokeDasharray: '4 4' }} />
          <Area
            type="monotone"
            dataKey="predictedAqi"
            stroke="url(#smogcastLineGrad)"
            strokeWidth={2.6}
            fill="url(#smogcastFillGrad)"
            dot={<CustomDot />}
            activeDot={{ r: 5, fill: '#4ADE80', stroke: '#0E1410', strokeWidth: 2 }}
            isAnimationActive={true}
            animationDuration={900}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
