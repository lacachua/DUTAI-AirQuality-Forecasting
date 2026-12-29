export function computeNiceUpperBound(maxValue, targetTicks = 4) {
  const safeMax = Number.isFinite(maxValue) && maxValue > 0 ? maxValue : 1;
  const rawStep = safeMax / Math.max(1, targetTicks);
  const exponent = Math.floor(Math.log10(rawStep));
  const fraction = rawStep / 10 ** exponent;

  let niceFraction;
  if (fraction <= 1) niceFraction = 1;
  else if (fraction <= 2) niceFraction = 2;
  else if (fraction <= 2.5) niceFraction = 2.5;
  else if (fraction <= 5) niceFraction = 5;
  else niceFraction = 10;

  const step = niceFraction * 10 ** exponent;
  const upper = Math.ceil(safeMax / step) * step;
  const ticks = [];
  for (let v = 0; v <= upper + step * 1e-6; v += step) {
    ticks.push(Number(v.toFixed(6)));
  }
  return { upper, step, ticks };
}

export function computeNiceBounds(minValue, maxValue, targetTicks = 4) {
  const lo = Number.isFinite(minValue) ? minValue : 0;
  const hi = Number.isFinite(maxValue) ? maxValue : 1;
  if (lo >= 0) {
    const { upper, step, ticks } = computeNiceUpperBound(hi || 1, targetTicks);
    return { lower: 0, upper, step, ticks };
  }
  const span = Math.max(1, hi - lo);
  const rawStep = span / Math.max(1, targetTicks);
  const exponent = Math.floor(Math.log10(rawStep));
  const fraction = rawStep / 10 ** exponent;
  let niceFraction = 10;
  if (fraction <= 1) niceFraction = 1;
  else if (fraction <= 2) niceFraction = 2;
  else if (fraction <= 2.5) niceFraction = 2.5;
  else if (fraction <= 5) niceFraction = 5;
  const step = niceFraction * 10 ** exponent;
  const lower = Math.floor(lo / step) * step;
  const upper = Math.ceil(hi / step) * step;
  const ticks = [];
  for (let v = lower; v <= upper + step * 1e-6; v += step) {
    ticks.push(Number(v.toFixed(6)));
  }
  return { lower, upper, step, ticks };
}

export function interpolateHexColor(hexA, hexB, t) {
  const clamped = Math.max(0, Math.min(1, t));
  const parse = (h) => {
    const clean = h.replace("#", "");
    return [
      parseInt(clean.slice(0, 2), 16),
      parseInt(clean.slice(2, 4), 16),
      parseInt(clean.slice(4, 6), 16),
    ];
  };
  const [r1, g1, b1] = parse(hexA);
  const [r2, g2, b2] = parse(hexB);
  const r = Math.round(r1 + (r2 - r1) * clamped);
  const g = Math.round(g1 + (g2 - g1) * clamped);
  const b = Math.round(b1 + (b2 - b1) * clamped);
  return `rgb(${r}, ${g}, ${b})`;
}
