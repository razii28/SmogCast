export function getSeverity(aqi) {
  const value = Number(aqi) || 0;
  if (value <= 50) return 'Good';
  if (value <= 100) return 'Moderate';
  if (value <= 200) return 'Sensitive';
  if (value <= 300) return 'Unhealthy';
  return 'Very Unhealthy';
}

export function getWeatherHint(temp, humidity) {
  return {
    pm25Note: (pm25) => `${(Number(pm25) / 15).toFixed(1)}× WHO limit`,
    tempNote: Number(temp) <= 16 ? 'Cool inversion' : Number(temp) <= 26 ? 'Mild mixing' : 'Warm thermal',
    humidityNote: Number(humidity) >= 70 ? 'Low dispersion' : Number(humidity) >= 45 ? 'Moderate moisture' : 'Dry air',
  };
}

export function computeOutdoorWindow(aqi) {
  const val = Number(aqi) || 200;
  if (val <= 100) return '08:00–17:00 PKT';
  if (val <= 160) return '12:00–16:00 PKT';
  if (val <= 220) return '12:00–16:00 PKT';
  if (val <= 260) return '13:00–16:00 PKT';
  if (val <= 300) return '14:00–16:00 PKT';
  return '14:00–15:30 PKT';
}

export function computePredictedLowPeak(currentAqi) {
  const base = Number(currentAqi) || 200;
  const low = Math.max(48, Math.round(base * 0.57));
  const peak = Math.min(485, Math.round(base * 1.26));
  return { low, peak };
}

export function buildHealthPrecautions(aqi, sensitivityProfile = 'Sensitive / Asthma') {
  const severity = getSeverity(aqi);
  const window = computeOutdoorWindow(aqi);
  const isSensitive = sensitivityProfile !== 'Standard Adult';

  const outdoorTip =
    severity === 'Good' || severity === 'Moderate'
      ? `Air quality is favorable. Best outdoor activity window is ${window}.`
      : `Schedule outdoor errands or brisk walks between ${window} when dispersion peaks.`;

  const maskTip =
    aqi >= 200
      ? 'Wear a fitted N95/KN95 mask during morning and evening commutes.'
      : isSensitive
        ? 'Consider a KN95 mask if commuting past high-traffic zones like Canal Road or Mall Road.'
        : 'Light outdoor exposure is acceptable; monitor evening inversion spikes.';

  const indoorPrecautions = [
    'Keep windows and balcony doors sealed between 19:00 and 09:00 PKT during peak smog inversion.',
    'Run a HEPA air purifier in bedrooms or study rooms if available (target indoor PM2.5 < 15 µg/m³).',
    isSensitive
      ? `Because your profile is "${sensitivityProfile}", keep rescue inhalers/medication handy and avoid strenuous cardio outdoors.`
      : 'Stay hydrated and take indoor breaks when stepping in from heavy traffic corridors.',
    'Damp-mop floors instead of dry sweeping to avoid resuspending settled PM10 coarse dust.',
  ];

  return {
    severity,
    window,
    outdoorTip,
    maskTip,
    indoorPrecautions,
    spikeExpected: aqi >= 220,
    spikeMessage:
      aqi >= 220
        ? `AI forecast shows AQI rising above ${aqi >= 260 ? 320 : 300} (Very Unhealthy) tonight due to low wind speed.`
        : `Moderate overnight rise expected; keep evening alerts enabled if AQI approaches ${Math.min(290, aqi + 55)}.`,
  };
}

export function buildForecastSeries(currentAqi, horizonHours = 24) {
  const { low, peak } = computePredictedLowPeak(currentAqi);
  const now = new Date();
  const points = [];
  const steps = horizonHours === 48 ? 13 : 9;
  const intervalHours = horizonHours === 48 ? 4 : 3;

  for (let i = 0; i < steps; i++) {
    const dt = new Date(now.getTime() + i * intervalHours * 3600 * 1000);
    const label =
      horizonHours === 48
        ? `${dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} ${String(dt.getHours()).padStart(2, '0')}:00`
        : `${String(9 + i * 2.5 > 23 ? (9 + i * 2.5) % 24 : 9 + i * 2.5).padStart(2, '0').slice(0, 2)}:00`;

    // Deterministic diurnal smog wave: starts at current, dips mid-afternoon (~14:00), spikes overnight
    const phase = (i / (steps - 1)) * Math.PI * (horizonHours === 48 ? 3.2 : 1.75);
    const wave = -Math.sin(phase);
    let value;
    if (i === 0) {
      value = Math.round(currentAqi);
    } else if (wave < 0) {
      value = Math.round(currentAqi + wave * (currentAqi - low));
    } else {
      value = Math.round(currentAqi + wave * (peak - currentAqi));
    }
    value = Math.max(40, Math.min(490, value));

    const fixedLabels24 = ['09:00', '11:00', '13:00', '15:00', '17:00', '19:00', '21:00', '01:00', '05:00'];
    points.push({
      time: horizonHours === 24 ? fixedLabels24[i] || label : label,
      predictedAqi: value,
      isLow: false,
      isPeak: false,
      severity: getSeverity(value),
    });
  }

  let minIdx = 0;
  let maxIdx = 0;
  points.forEach((p, idx) => {
    if (p.predictedAqi < points[minIdx].predictedAqi) minIdx = idx;
    if (p.predictedAqi > points[maxIdx].predictedAqi) maxIdx = idx;
  });
  if (points[minIdx]) points[minIdx].isLow = true;
  if (points[maxIdx]) points[maxIdx].isPeak = true;

  return {
    points,
    predictedLow: points[minIdx]?.predictedAqi ?? low,
    predictedPeak: points[maxIdx]?.predictedAqi ?? peak,
    lowTime: points[minIdx]?.time ?? '13:00',
    peakTime: points[maxIdx]?.time ?? '01:00',
  };
}

export function computeMatchPercent(predicted, actual) {
  if (actual === null || actual === undefined || Number(actual) <= 0) return null;
  const err = Math.abs(Number(predicted) - Number(actual)) / Math.max(Number(actual), Number(predicted), 1);
  return Number(Math.max(50, Math.min(99.9, (1 - err) * 100)).toFixed(1));
}

export function formatRelativeSync(isoString) {
  if (!isoString) return 'just now';
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(isoString).getTime()) / 1000));
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return `${Math.floor(diffHr / 24)}d ago`;
}
